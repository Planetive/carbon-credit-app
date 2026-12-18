# PGT.4A.3 — Financing register API and PGT integration

**Status:** Backend API complete. Not applied to shared databases. No frontend, PCAF formulas, PGT methodology, dashboard, GHG, Noventra, or management-preview changes beyond financing-register access wiring and the widened ownership check.

Canonical code: `carbon-credit-backend`.

## Modified and added files

### Added
| Path | Role |
|---|---|
| `fastapi_app/financing_register/__init__.py` | Module constants and instrument vocabulary |
| `fastapi_app/financing_register/models.py` | SQLAlchemy models for 0035/0036 tables |
| `fastapi_app/financing_register/service.py` | Create/update, snapshots, corrections, allocations, links, history, PGT options |
| `fastapi_app/financing_register/router.py` | `/api/v1/financing-facilities` routes |
| `db/migrations/0036_financing_register_idempotency.sql` | `idempotency_key` on facilities |
| `db/migrations/0036_financing_register_idempotency_rollback.sql` | Rollback for 0036 |
| `tests/test_financing_register_api.py` | In-memory API and ownership tests |
| `tests/test_financing_register_postgres.py` | Disposable PG: 0035/0036 + concurrent allocations |
| `docs/pgt/PGT_4A3_FINANCING_REGISTER_API.md` | This note (SPA docs tree) |

SPA pointer: `carbon-credit-app-main/db/migrations/0036_financing_register_idempotency.sql`.

### Updated
| Path | Change |
|---|---|
| `fastapi_app/main.py` | Mount financing register router |
| `fastapi_app/platform/access/authorization.py` | Feature flag, write grant, read via register/PGT/PCAF |
| `fastapi_app/platform/access/capabilities.py` | `financing_register` entitled projection |
| `fastapi_app/pgt/service.py` | `financing_instance_is_owned` delegates to register ownership |
| `fastapi_app/pgt/router.py` | `GET /pgt-taxonomy/financing-options` |

## API contracts

Base: `/api/v1/financing-facilities`  
Auth: JWT organisation context.  
Flag: `FINANCING_REGISTER_ENABLED=1`.

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/` | view | Paginated list; filters `counterparty_id`, `status`, `reporting_year`, `q` |
| POST | `/` | edit | Create facility; optional `initial_snapshot`; `Idempotency-Key` |
| GET | `/{id}` | view | Facility + latest effective snapshot |
| PATCH | `/{id}` | edit | Metadata only; identity/currency immutable |
| GET | `/{id}/snapshots` | view | Full history including superseded |
| POST | `/{id}/snapshots` | edit | Append position |
| POST | `/{id}/snapshots/{snapshot_id}/correct` | edit | Explicit correction with reason |
| GET | `/{id}/allocations` | view | Optional `snapshot_id`, `amount_kind` |
| PUT | `/{id}/allocations` | edit | Atomic replace for one effective snapshot + basis |
| GET | `/{id}/links` | view | PCAF/PGT refs filtered by module entitlement |
| GET | `/{id}/history` | view | Audit events |

PGT picker: `GET /api/v1/pgt-taxonomy/financing-options?counterparty_id=`

No hard-delete routes.

### Create body (summary)

```json
{
  "counterparty_id": "uuid",
  "facility_reference": "FAC-001",
  "instrument_type": "term_loan",
  "instrument_other_description": null,
  "purpose": null,
  "currency": "PKR",
  "status": "active",
  "reuse_financing_instance_id": null,
  "initial_snapshot": {
    "reporting_year": 2026,
    "period_start": "2026-01-01",
    "period_end": "2026-12-31",
    "as_of_date": "2026-12-31",
    "committed_amount": "1000.00",
    "disbursed_amount": "800.00",
    "outstanding_amount": "750.00",
    "taxonomy_assessment_amount": null
  }
}
```

Amounts use exact decimals. Null and zero are distinct. Responses may include `warnings` when present amounts look inconsistent; values are never rewritten.

## Security decisions

- Module remains `planned` and non-reportable. `module_is_granted` stays false for planned modules.
- `FINANCING_REGISTER_ENABLED` must be exactly `1`.
- Organisation access mode must be `enforced` for the financing_register grant.
- **Write:** explicit `financing_register` grant + edit membership permission.
- **Read:** financing_register grant, or entitled `pgt_taxonomy`, or entitled `pcaf_financed` (flag still required).
- Links: PCAF rows only if `pcaf_financed` granted; PGT drafts only if PGT explicitly entitled. No result payloads.
- Actor for audit and corrections comes from the authenticated session, never the request body.
- Mutations and audit inserts share one DB transaction; failure rolls back both.

## Identity and ownership

1. New facilities mint `instance_key` server-side (`uuid4` string).
2. `reuse_financing_instance_id` accepted only when a non-aggregate PCAF key is unique to that organisation + counterparty and no other facility owns it.
3. Ambiguous multi-counterparty PCAF keys are rejected for create and for PGT drafts.
4. If a facility already owns a key for counterparty A, PCAF rows for counterparty B with the same key cannot open a B draft (`financing_instance_is_owned` returns false).
5. Historical PCAF/PGT rows are not rewritten.

## Effective snapshots and later assessment binding

This phase does **not** auto-bind a snapshot to a PGT assessment. Assessments still store `financing_instance_id`, reporting year, period, currency, and amount basis only.

**Later phases should:**

1. Require an explicit `snapshot_id` (effective only) when opening or updating an assessment amount context.
2. Validate that the snapshot belongs to the same organisation, facility/instance key, and reporting year as the assessment.
3. Refuse superseded snapshots.
4. Never choose “latest by `created_at`” or invent amounts from exposures.

## Audit actions

| Action | When |
|---|---|
| `facility.created` | Facility create |
| `facility.updated` | Metadata patch |
| `snapshot.created` | New position |
| `snapshot.corrected` | Correction |
| `allocations.replaced` | Allocation PUT |

## Test results

```text
pytest tests/test_financing_register_api.py tests/test_pgt_taxonomy.py
→ 22 passed

pytest tests/test_financing_register_postgres.py
→ 1 passed (disposable PG; applies 0035 + 0036)
```

Covered: facility without PCAF; PGT draft from facility; legacy PCAF identity; ambiguous key rejection; ownership conflict; cross-org denial; missing grants / read-only; link visibility; corrections; null vs zero; warnings; idempotent create; audit actor; audit failure rollback; concurrent allocation share cap; unchanged PGT regression suite.

Migrations were not applied to shared development or production.

## Remaining risks

| Risk | Notes |
|---|---|
| 0035/0036 not on shared DB | API needs those tables before enabling the flag in an environment |
| Memory vs trigger supersession | In-memory tests emulate supersession; real PG uses 0035 triggers |
| Allocation replace race | DB `FOR UPDATE` protects inserts; API replace deletes then inserts in one transaction |
| UoP/SSP holdings | Still not modelled as facilities |
| Snapshot binding to PGT | Deferred; frontend must not invent a binding |

## Readiness for frontend (PGT.4A.4)

Ready when the target environment has 0035+0036 prepared/applied under an explicit decision, `FINANCING_REGISTER_ENABLED=1`, enforced mode, and a `financing_register` grant for writers.

Frontend can:

1. Add a Sustainable Finance register screen calling these routes.
2. Use `GET /pgt-taxonomy/financing-options` for the assessment picker.
3. Display instrument labels, facility references, and effective/superseded snapshot state.
4. Keep banking dashboard, PCAF calculators, and methodology untouched.

Still out of scope until 4A.4+: SPA screens, management preview, automatic snapshot selection on assessments, and historical PCAF backfill.
