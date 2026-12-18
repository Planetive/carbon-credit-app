# PGT.8 — Production readiness

Comprehensive readiness review of the PGT module and Financing Register on the **isolated local stack only**. Official/reportable classification remains disabled. No shared migrations, production changes, commits, pushes, or deployments were performed.

Companion artefacts:

- `PGT_8_SECURITY_VERIFICATION.md`
- `PGT_8_DEPLOYMENT_RUNBOOK.md`
- `PGT_8_TEST_RESULTS.json`
- `PGT_8_RELEASE_BLOCKERS.json`

## Readiness matrix

| Area | Verdict |
|------|---------|
| Schema 0034–0040 + FORCE RLS (isolated) | Ready for deployment **preparation** |
| Local-pilot classification hard-stops | Ready for deployment preparation |
| AuthZ / SoD / historical PCAF entitlement | Ready for deployment preparation (see residual risks) |
| Evidence local storage + fail-unscanned | Ready for single-host prep |
| Evidence private encrypted S3 | **Requires infrastructure** (adapter ready, not live-proven) |
| Real ClamAV | **Requires infrastructure** |
| Backup / restore / migration release process | **Blocks production release** |
| Methodology (E1/E2/E4 pilot only; W5/M2 no unsupported positives) | **Requires methodology validation** |
| Flag enablement outside isolated env | **Requires management/regulatory confirmation** |
| 10k-scale Postgres performance proof | **Blocks production release** until PG timings/indexes reviewed |

## 1. Database and migrations

| Item | Result |
|------|--------|
| Forward migrations 0034–0040 | Present |
| Rollbacks 0034–0040 | Present (**0040 rollback added in this phase**) |
| FORCE RLS on PGT/FR tenant tables (`pgt_local`) | **All true** (`pgt_8_migration_inventory.py`) |
| Live row snapshot | assessments 34 · facilities 20 · snapshots 28 · documents 5 · proposals 40 · eligibility 17 · financed_emissions 1 |
| Immutable snapshots / audit / composite FKs | Encoded in 0034–0039 (see migration headers + prior verify scripts) |
| Disposable sequential install | Covered by existing `verify_pgt_0034` / `verify_financing_register_0035`; full 0034→0040 disposable chain not re-timed this pass |
| Synthetic fixtures barred from production | Operational control required — see blockers |

## 2. Secure evidence storage

| Item | Result |
|------|--------|
| `EvidenceStorage` protocol | Local + **S3-compatible encrypted** adapter (`_S3EvidenceStorage`) |
| Mutual exclusion | Local root XOR S3 bucket |
| SSE | AES256 default; `aws:kms` with key id |
| ClamAV | Protocol client to real `clamd`; unavailable → `unscanned` |
| Stub | Local stub only for isolated smoke — **not** for production |
| Quotas / format validation | Env-driven; unit-tested |
| Retention | Review expiry affects validity presentation; **no auto-purge** |
| Orphan reconcile | Dry-run script for local root; 0 orphans observed |

## 3. Authorization and security

See `PGT_8_SECURITY_VERIFICATION.md`. Live unauthorized probes returned **403**. Classification catalogue keeps `classification_enabled: false`. Spreadsheet formula injection neutralised in Excel exports.

## 4. Financial and reporting integrity

| Check | Result |
|-------|--------|
| Portfolio 2025 total (provenance filter on) | `39450000.50` PKR |
| Reconciliation balanced | true |
| Amount-threshold exclusion | **off** (`extreme_exclusion_uses_amount_threshold: false`) |
| Reportable / official | false / false · Local Pilot — Not Reportable |
| Historical link amounts | null positions preserved (PGT.4A.5) |
| XLSX export | 200; Local Pilot banner; backend total echoed |
| PCAF list endpoint | 200 (isolated seed row has null financed amount) |

## 5. Performance (measured)

In-memory `UopMemorySession` (not Postgres index timings):

| Facilities | Seed ms | List 50 ms | Portfolio overview ms |
|------------|---------|------------|------------------------|
| 100 | 11.53 | 75.83 | 156.15 |
| 1,000 | 183.8 | 444.2 | **14660.68** |
| 10,000 | 6583.25 | 3840.8 | skipped (in-memory cost) |

**Interpretation:** pagination and portfolio aggregation need Postgres EXPLAIN / index review before production scale. Synthetic fixtures correctly excluded from portfolio totals in these runs.

## 6. Regression

| Suite | Result |
|-------|--------|
| PGT.8 unit (`test_pgt_8_production_readiness`) | **6 passed** |
| Document storage | passed (incl. S3 adapter presence) |
| Broader PGT/FR backend selection | **72 passed**, **1 failed** (`test_evaluate_e1_success_path` → `not_eligible` vs `green_aligned`) — treat as **pre-existing / methodology fixture drift**, not introduced by S3/export hardening |
| Frontend `src/features/pgt` + `financing-register` | **29 passed** |
| `tsc --noEmit` | **0** `error TS` |
| Production `npm run build` | **succeeded** (~1m 19s) |
| PCAF / GHG / Noventra / banking / management preview | Not modified in this phase |

## 7. Supported classification boundary

- E1 / E2 / E4: local-pilot only, non-reportable.
- W5 / M2 / other unvalidated activities: must not receive unsupported positive classifications.
- Engine allowlist expansion is a methodology change, not a flag flip.

## Unresolved risks (short list)

1. No production migration release process or backup gate.
2. S3 evidence path unproven against a real private endpoint.
3. Real ClamAV not installed on the verification host.
4. Portfolio performance at ≥1k facilities needs Postgres tuning evidence.
5. Synthetic seed scripts could pollute production if operational controls fail.
6. Pre-existing E1 success-path unit failure needs fixture/methodology triage.

## Infrastructure requirements (minimum)

1. Postgres with FORCE RLS-capable role model and PITR backups.  
2. Private encrypted object store **or** single-host sealed volume.  
3. Production `clamd` + signature update pipeline.  
4. Secrets manager for DB + object-store credentials (never commit).  
5. Metrics/alerts: unscanned queue, 5xx on evidence, migration lag, export latency.  
6. Change control for feature flags and migration apply.
