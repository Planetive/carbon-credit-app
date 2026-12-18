# PGT.8 — Deployment runbook (preparation only)

**Do not apply to shared or production databases until blockers in `PGT_8_RELEASE_BLOCKERS.json` are cleared and management confirms.** This runbook documents the intended sequence for a future controlled release. Isolated local remains the only validated environment.

## Prerequisites

1. Dual-control change ticket and signed methodology/management confirmation.
2. Fresh encrypted Postgres backup (base backup + WAL) and restore drill on a disposable clone.
3. Evidence storage ready: **either** private local volume **or** private encrypted S3-compatible bucket (not both).
4. Real ClamAV `clamd` with current signatures; `StreamMaxLength` and decompression limits ≥ `PGT_EVIDENCE_MAX_FILE_BYTES`.
5. Application role `rethink_app` with **NOSUPERUSER NOBYPASSRLS**.
6. Feature flags default **off** until smoke checks pass.

## Environment variables

### Core

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | App DB (never point at `pgt_local` from production) |
| `PGT_TAXONOMY_ENABLED` | `0` until cutover |
| `FINANCING_REGISTER_ENABLED` | `0` until cutover |
| `PGT_CLASSIFICATION_ENABLED` | `0` unless local-pilot classification is explicitly approved |

### Evidence — local XOR S3

| Variable | Purpose |
|----------|---------|
| `PGT_EVIDENCE_LOCAL_ROOT` | Absolute private directory (single-host only) |
| `PGT_EVIDENCE_S3_BUCKET` | Private bucket name (requires `boto3`) |
| `PGT_EVIDENCE_S3_REGION` | Region |
| `PGT_EVIDENCE_S3_PREFIX` | Object key prefix (default `pgt-evidence`) |
| `PGT_EVIDENCE_S3_SSE` | `AES256` or `aws:kms` |
| `PGT_EVIDENCE_S3_KMS_KEY_ID` | Required when SSE is `aws:kms` |
| `PGT_EVIDENCE_S3_ENDPOINT_URL` | Optional MinIO / private endpoint |
| `PGT_EVIDENCE_MAX_FILE_BYTES` | Default 10485760 |
| `PGT_EVIDENCE_MAX_ORG_BYTES` | Default 524288000 |
| `PGT_EVIDENCE_CLAMD_SOCKET` **xor** `PGT_EVIDENCE_CLAMD_PORT` | Real clamd |
| `PGT_EVIDENCE_CLAMD_TIMEOUT_SECONDS` | Default 10, max 120 |

Never set both local root and S3 bucket.

## Migration sequence

Apply **only** after backup + restore rehearsal:

1. `0034_pgt_taxonomy.sql`
2. `0035_financing_register.sql`
3. `0036_financing_register_idempotency.sql`
4. `0037_pgt_financing_snapshot_binding.sql`
5. `0038_pgt_evidence_documents.sql`
6. `0039_pgt_classification_local_pilot.sql`
7. `0040_pgt_activity_eligibility_measurement.sql`

Verify after apply:

- `relrowsecurity` and `relforcerowsecurity` true for all PGT/FR tenant tables.
- Assessment / facility / document row counts unchanged on upgrade paths.
- Classification CHECKs reject `reportable=true` / `official=true`.

### Safe rollback order (empty or reverse when allowed)

Use matching `*_rollback.sql` files in reverse order (**0040 → 0034**).  
Rollbacks that drop tables are destructive — prefer restore-from-backup for production incidents.

Isolated helpers:

- `python scripts/verify_pgt_0034.py` — disposable 0034 + rollback drill  
- `python scripts/verify_financing_register_0035.py` — disposable 0035 + rollback drill  
- `python scripts/pgt_8_migration_inventory.py` — live FORCE RLS / counts on `pgt_local`

## Cutover smoke checklist

1. `/health` → DB connected.
2. Unauthenticated PGT/FR/evidence calls → 401/403.
3. Upload with clamd down → document stays `unscanned`; download denied.
4. Upload with clean scan → download succeeds; headers no-store/nosniff.
5. Portfolio overview `reportable=false`, label Local Pilot — Not Reportable.
6. Historical PCAF discovery entitled; link without confirm → 422.
7. Export XLSX contains Local Pilot banner; evidence sheet metadata-only.
8. Confirm **no** synthetic seed scripts ran against the target DB.

## Backup and recovery

| Asset | Method |
|-------|--------|
| Postgres | PITR-capable backups; restore drill before every migration window |
| Local evidence | Filesystem snapshot of `PGT_EVIDENCE_LOCAL_ROOT` consistent with DB dump timestamp |
| S3 evidence | Bucket versioning + SSE; replicate to second region if RPO requires |

Orphan check (local only): `python scripts/pgt_8_orphan_evidence_reconcile.py` (add `--apply` only after review).

## Synthetic / test data control

- Purpose tag `[synthetic-test-fixture]` and reference prefixes `SYNTHETIC-TEST-` / `TEST-EXTREME-` / `SMOKE-PRECISION-` are portfolio filters — **not** production guards.
- Block seed/demo scripts (`pgt_61_demo_financing.py`, walkthrough seeds, smoke facilities) in production CI/CD and runtime images.
- Never copy `pgt_local` data directories into shared environments.

## Post-incident recovery

1. Disable feature flags.
2. Restore DB to pre-incident backup.
3. Restore evidence objects to matching timestamp.
4. Re-run smoke checklist before re-enabling flags.
5. Do **not** enable official/reportable classification as a workaround.
