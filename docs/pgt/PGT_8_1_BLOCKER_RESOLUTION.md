# PGT.8.1 — Production blocker resolution

Isolated local work only. No shared migrations, official classification enablement, commits, pushes, deployments, paid infrastructure, or production credentials.

Companion artefacts:

- `PGT_8_1_PERF_RESULTS.json`
- `PGT_8_RELEASE_BLOCKERS.json` (duplicate `severity` keys corrected; `description` + `severity` + `status`)

---

## 1. E1 regression (`not_eligible` vs `green_aligned`)

### Root cause

**Fixture drift**, not an eligibility-engine or methodology regression.

`derive_eligibility_context` requires substantive fields (narratives, evidence document IDs, `reviewer_confirmed`) before boolean confirmation flags count. Integration fixtures had been supplying `True` flags alone, so the engine correctly returned `not_eligible`.

Eligibility, evidence, and reviewer controls were **not** weakened.

### Resolution

- Updated `_elig()` in `tests/test_pgt_5c_classification_integration.py` to supply substantive narratives, evidence IDs, and reviewer confirmation when a positive path is intended.
- Added negative coverage: boolean-only eligibility stays `not_eligible`.
- Added direct `derive_eligibility_context` positive/negative assertions.

### Verification

`tests/test_pgt_5c_classification_integration.py` — success path asserts `green_aligned`; weak fixture asserts `not_eligible`.

---

## 2. PostgreSQL performance

### Environment

- Disposable embedded PostgreSQL 16 on `127.0.0.1:55436`
- Script: `carbon-credit-backend/scripts/pgt_81_disposable_perf_migrate.py`
- Benchmark facilities use `PERF-BENCH-*` references and non-synthetic purpose text so they are **included** in aggregation filters

### Application fix

`fastapi_app/pgt/portfolio.py` `_effective_snapshots` loads facilities and effective snapshots in **two bulk queries** (no per-facility N+1). Evidence support is preloaded in batch.

### Indexes (migration `0041_pgt_portfolio_performance_indexes.sql`)

| Index | Purpose |
|-------|---------|
| `financing_snapshot_effective_lookup_idx` | Org/year/currency effective snapshot filter |
| `financing_snapshot_facility_effective_idx` | Per-facility effective snapshot lookup |
| `financing_facility_org_instance_idx` | Instance-key join / register lookup |
| `pgt_assessment_portfolio_filter_idx` | Assessment register filters |
| `pgt_assessment_instance_year_idx` | Portfolio facility↔assessment join |
| `pgt_classification_proposal_latest_idx` | Latest proposal per activity (local-pilot) |

Rollback: `0041_pgt_portfolio_performance_indexes_rollback.sql`.

### Before / after at 10,000 facilities

From `PGT_8_1_PERF_RESULTS.json` (Windows workstation, loopback):

| Metric | Before 0041 | After 0041 |
|--------|-------------|------------|
| Effective join count | 10,000 (included) | 10,000 (included) |
| Effective join wall ms | 87 | 65 |
| EXPLAIN execution ms | 45.0 (Nested Loop) | 15.3 (Hash Join) |
| Register page 50 ms | 156 | 49 |
| Assessment page 50 ms | 166 | 49 |
| Historical PCAF discovery ms | 142 | 142 |
| Portfolio aggregate proxy ms | **16,525** | **84** |
| Under 2s portfolio proxy target | no | **yes** |

Outstanding sum at 10k: `1050005000.00` (Decimal-preserving numeric path). Seed also created allocations (10k) and classification history (5k proposals) without synthetic exclusion.

### Query plans

`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` on the effective facility↔snapshot join: after 0041 the planner selected **Hash Join** instead of Nested Loop; planning ~16ms, execution ~15ms at 10k.

### PDF / Excel exports

Not timed on FastAPI against the disposable 10k dataset in this pass (SQL proxies only). Prior PGT.7/8 export unit coverage remains green in backend regression.

### Precision / RLS / classification

- FORCE RLS on `financing_facility` verified `true` on disposable DB and after restore
- Local-pilot `reportable=false` / `official=false` constraints unchanged
- No weakening of classification restrictions

---

## 3. Migration and recovery rehearsal

### Clean disposable sequence

Applied successfully on empty `pgt_perf`:

`0034` → `0035` → `0036` → `0037` → `0038` → `0039` → `0040` → `0041`

Pre-PGT product tables + 50 `app.financed_emissions` rows were loaded **before** 0034; counts retained after migrations (`pre_pgt_financed_emissions_retained: 50`).

### Backup / restore

Embedded postgres jar ships **without** `pg_dump` / `pg_restore`. Rehearsal used:

`CREATE DATABASE pgt_perf_restore TEMPLATE pgt_perf`

| Check | Result |
|-------|--------|
| Row counts match | yes (facilities/snapshots/allocations/assessments/activities/proposals/emissions) |
| FORCE RLS after restore | true |
| Pre-PGT emissions restored | 50 |
| Destructive rollback on shared DB | **not performed** |

Evidence object-store backup was **not** rehearsed (no disposable S3/ClamAV containers — see §4).

---

## 4. Evidence infrastructure

| Component | Result |
|-----------|--------|
| Docker / Podman | **Not installed** on verification host |
| Real ClamAV with current signatures | **Not verified** — deferred |
| Private S3-compatible (MinIO etc.) | **Not verified** — deferred |
| Scanner stub | Not substituted as “real” verification |
| Code ready | S3 adapter (`boto3`), fail→`unscanned`, S3 orphan reconciler, `/health/pgt-evidence` |

**Distinction:** any future MinIO/local S3-compatible test is **not** verification against the eventual production object-store provider.

Paid infra and production credentials were not requested or used.

---

## 5. Production safeguards

| Control | Implementation |
|---------|----------------|
| Synthetic seed fail-closed | `require_synthetic_seed_allowed` requires `PGT_ALLOW_SYNTHETIC_SEEDS=1` **and** `PGT_ISOLATED_ENVIRONMENT=1` **and** non-production `APP_ENV` |
| Wired into | `pgt_61_demo_financing.py`, `pgt_5c1_local_walkthrough.py`, `_pgt_5c_walkthrough_seed.py`, `_pgt_4a5_tag_synthetic_fixtures.py` |
| Classification pilot | `classification_pilot_allowed()` blocks prod-like env unless isolated marker set |
| Health | `GET /health/pgt-evidence` — storage + ClamAV probe (degraded if scanner missing) |
| Orphan reconcile | Local + S3-compatible modes in `scripts/pgt_8_orphan_evidence_reconcile.py` |

Unit tests: `tests/test_pgt_81_isolated_guards.py`.

---

## 6. Documentation integrity

`PGT_8_RELEASE_BLOCKERS.json`:

- Removed duplicate `"severity"` keys that overwrote descriptions
- Each blocker now has separate `description`, `severity`, and `status`
- Statuses updated only where this phase produced verification evidence

---

## 7. Regression

| Suite | Result |
|-------|--------|
| Backend `pgt` / `financing_register` / `portfolio` pytest | **242 passed**, 1 skipped |
| `test_pgt_5c_classification_integration` + guards + readiness | **22 passed** |
| Frontend `src/features/pgt` + `financing-register` vitest | **29 passed** |
| Full frontend vitest | 5 unrelated emission-calculator timeouts outside PGT scope |

---

## Remaining external infrastructure requirements

1. Private encrypted production (or staging) S3-compatible bucket + IAM; live put/get/deny/orphan proof  
2. Production ClamAV `clamd` with current signatures and sized `StreamMaxLength`  
3. Signed migration release process for applying 0034–0041 outside isolated DBs  
4. Operational backup of Postgres **and** evidence objects (prefer `pg_dump` where client tools exist)  
5. Monitoring wired to `/health/pgt-evidence` and unscanned-queue depth  
6. Management/regulatory confirmation before enabling taxonomy/register/classification flags outside isolation  
7. Optional: disposable Docker/Podman on the build host for ClamAV + MinIO local proofs (still distinct from production provider verification)

---

## Blocker status summary (after PGT.8.1)

| ID | Status |
|----|--------|
| BLK-EVIDENCE-S3-LIVE | open |
| BLK-CLAMAV-REAL | open |
| BLK-MIGRATION-RELEASE-PROCESS | open |
| BLK-PERF-PG-INDEX | mitigated_partial (local 10k under 2s; FastAPI export/evidence hydration not 10k-timed) |
| BLK-ORPHAN-RETENTION | mitigated_partial |
| BLK-SYNTHETIC-SEED-GUARD | mitigated_partial |
| BLK-OFFICIAL-CLASSIFICATION | open |
