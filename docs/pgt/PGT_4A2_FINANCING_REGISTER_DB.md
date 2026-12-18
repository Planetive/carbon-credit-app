# PGT.4A.2 — Financing register database implementation

**Status:** Database schema, RLS, registry entry, and disposable verification complete. Not applied to shared development or production. No API, frontend, PCAF, PGT methodology, dashboard, GHG, Noventra, or management-preview changes beyond the planned module registry row.

Canonical work lives in `carbon-credit-backend`. The SPA `db/migrations/0035_financing_register.sql` is a pointer only.

## Migration files

| File | Role |
|---|---|
| `carbon-credit-backend/db/migrations/0035_financing_register.sql` | Forward migration |
| `carbon-credit-backend/db/migrations/0035_financing_register_rollback.sql` | Empty-table rollback; refuses when rows exist |
| `carbon-credit-backend/db/sql/0035_pcaf_instance_key_collision_diagnostic.sql` | Read-only PCAF collision diagnostic |
| `carbon-credit-backend/scripts/verify_financing_register_0035.py` | Disposable PostgreSQL verifier (port 55435) |
| `carbon-credit-app-main/db/migrations/0035_financing_register.sql` | Pointer to the backend file |

Sequence: next available after `0034_pgt_taxonomy.sql`.

### Dependencies

| Dependency | How 0035 treats it |
|---|---|
| `0017` year-aware financed_emissions | Not required for register tables. Identity remains text `instance_key` / `financing_instance_id`. |
| `0034` PGT taxonomy | Preferred for `pgt_counterparties_id_org_key`. 0035 creates that unique index with `IF NOT EXISTS` if 0034 is absent on an isolated cluster. Does not alter PGT assessment tables. |
| `organizations`, `counterparties`, session helpers | Required. Reuses `app.current_organization_id()`, `app.current_user_id()`, `app.is_active_member()`, `app.membership_can_edit()`. |

## Schema decisions

### Tables

1. **`financing_facility`** — organisation-owned facility master. UUID `id`, composite counterparty FK, unique `(organization_id, instance_key)`, unique `(organization_id, facility_reference)`.
2. **`financing_position_snapshot`** — append-only positions with four separate amount columns and explicit supersession.
3. **`financing_activity_allocation`** — economic split tied to one snapshot and one `amount_kind`. Not PGT activity lines and not PCAF results.
4. **`financing_audit_event`** — append-only audit foundation (`SELECT`/`INSERT` only for `rethink_app`).

### Facility identity

- Shared external identity is `instance_key` (same string as `financing_instance_id`).
- New keys are not generated in this phase; the API phase must mint them server-side.
- Trusted PCAF keys may be reused when linking; historical PCAF rows are never rewritten or backfilled.
- `exposures.id` and `formula_id` are never facility identity.
- Trigger rejects reassignment of `organization_id`, `counterparty_id`, or `instance_key`.

### Instrument vocabulary

Controlled product categories (not PCAF asset classes, not taxonomy classifications):

`term_loan`, `revolving_credit`, `working_capital`, `project_finance`, `mortgage`, `vehicle_finance`, `bond`, `equity_investment`, `other_debt`, `other`.

`instrument_other_description` is required when `other` is selected and must be null otherwise.

### Amounts and snapshots

- Columns: `committed_amount`, `disbursed_amount`, `outstanding_amount`, `taxonomy_assessment_amount` as `numeric(20, 2)`.
- Null means unknown; explicit zero is stored as zero. No silent substitution across bases. No derivation from `exposures.amount_pkr`.
- Negatives rejected by check constraints. NaN rejected in the before-insert trigger (IEEE infinities are invalid for PostgreSQL `numeric`).
- Snapshot currency must match facility currency.
- Reporting year 1990–2200; `period_end >= period_start`.
- Corrections: insert a new row with `supersedes_snapshot_id`, `correction_reason`, and `corrected_by` (= signed-in user). Prior row is marked `is_effective = false` and linked via `superseded_by_id`. Unique effective index on `(facility_id, reporting_year, as_of_date)` prevents two live versions of the same position. As-of date can change on the correcting row without deleting history.
- No clamp of outstanding ≤ disbursed ≤ committed.

### Allocations

- `snapshot_id` and `amount_kind` are required (`committed` | `disbursed` | `outstanding` | `taxonomy_assessment`).
- Facility must match the snapshot facility and organisation.
- Share in `[0, 1]` when present; present shares for the same snapshot and basis cannot sum above 1.
- Present amounts cannot exceed a **known** (non-null) snapshot amount for that basis. Null snapshot amounts do not become zero for this check.
- `FOR UPDATE` on the snapshot serialises concurrent writers.
- Superseded snapshots reject new allocations.

### Access control and audit

- Composite tenant FKs, `ON DELETE RESTRICT`, `ENABLE` + `FORCE ROW LEVEL SECURITY`.
- Policies use organisation context and membership helpers; facility delete allowed for editors; snapshot delete is granted so the immutability trigger can reject with a clear message.
- Module registry: `financing_register`, status `planned`, no methods, not reportable. `module_is_granted` remains false for planned modules, so existing entitlement behaviour is unchanged.
- Audit table comment: the next API phase must set `actor_id` from the authenticated session user before insert. Correction trigger already requires `corrected_by = app.current_user_id()`.

## PCAF instance-key collisions

Diagnostic: `db/sql/0035_pcaf_instance_key_collision_diagnostic.sql`.

Because `financing_facility` is unique on `(organization_id, instance_key)`, one facility can own a key. If the same trimmed key appears on more than one counterparty inside one organisation in `app.financed_emissions`, linking is ambiguous.

**Verifier finding:** a synthetic collision (`shared-collision-key` on two Org A counterparties) is detected by the diagnostic shape. Creating a facility with that key for one counterparty succeeds; the API must refuse to treat that key as a trusted link for the other counterparty and must not silently reassign ownership.

This phase does not rewrite historical PCAF rows. Live environments should run the diagnostic on an isolated copy before any optional link job (4A.5).

## Verification results

Command (from `carbon-credit-backend`, disposable cluster only):

```text
python scripts/verify_financing_register_0035.py
```

**Result:** `PASS: financing register 0035 verified on disposable PostgreSQL`

Covered:

- Migration apply, occupied-table rollback refuse, empty rollback, re-apply
- Cross-organisation insert denied by RLS
- Counterparty composite FK (foreign borrower denied)
- Duplicate `instance_key` and `facility_reference`
- Multiple facilities per borrower
- Identity / counterparty reassignment denied
- Historical snapshots, correction of as-of date, single effective version
- Null versus explicit zero
- Currency mismatch and negative amounts
- Allocation share and amount caps; wrong-facility allocation; superseded snapshot write denied
- Concurrent allocation race rejected (`allocation shares exceed one`)
- Audit immutability (app role: permission denied; owner: trigger message)
- Existing PGT and PCAF seed rows unchanged

Not applied to shared development or production databases.

## Remaining risks

| Risk | Notes |
|---|---|
| Ambiguous PCAF keys | Org-level unique facility key vs multi-counterparty historical keys. API must gate linking. |
| No DB FK to PGT/PCAF yet | Logical match on text key only until an explicit link phase. |
| Amount inequality | Revolving facilities can legitimately break outstanding ≤ disbursed ≤ committed; API may warn only. |
| UoP / SSP holdings | Still unresolved whether each holding is one facility. |
| Entitlement API surface | Registry row exists; routes and `require_module_access` for `financing_register` are 4A.3 work. |
| Audit completeness | Table is foundation only; API must write events for create, change, snapshot, correction, and allocation. |
| `corrected_by` vs session | Correction insert fails if body actor differs from `app.current_user_id()`. |

## Readiness for PGT.4A.3

Ready to start the register API phase when:

1. Routes under `/api/v1/financing-facilities` with JWT organisation context.
2. Server-generated `instance_key` for new facilities; optional reuse of a trusted PCAF key for the **same** organisation and counterparty only, with collision refusal.
3. Second branch in `financing_instance_is_owned`: accept a facility `instance_key` for the same org and counterparty (keep existing PCAF check).
4. Persist audit events with `actor_id` from the authenticated user on facility create/update, snapshot create, corrections, and allocation writes.
5. Enforce `financing_register` entitlement (planned / non-reportable) without changing other modules’ grant behaviour.

Still out of scope for 4A.3: frontend screens, historical PCAF backfill, banking dashboard, methodology/classification changes, management preview, and applying 0035 to shared databases until an explicit apply decision.
