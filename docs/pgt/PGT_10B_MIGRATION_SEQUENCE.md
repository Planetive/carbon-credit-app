# PGT.10B — Migration Sequence & Deployment Instructions

**Label:** Local Pilot rehearsal — Not Reportable
**Package:** `pgt-evaluation-package-2025.2a.5`
**Source backup:** `rethinkcarbon_pre_pgt_2026-12-17.backup` (local only)
**Rehearsal target:** `127.0.0.1:55435/rethinkcarbon_rehearsal`
**Demo cluster untouched:** `127.0.0.1:55434/pgt_local`

Do **not** run this sequence against AWS production until separately authorized.
ClamAV, S3, real uploads, Noventra, and official classification remain deferred.

**Isolated demo apply of the two finalized fixes only:** see `docs/pgt/PGT_10B_DEMO_MIGRATION_FIXES.md` (55434 / `pgt_local`).

## Confirmed production starting point

- PostgreSQL 18.7; database `rethinkcarbon`
- Ledger includes foundation through 0013–0018 and 0020; 0012 PPP table present with missing ledger entry (repaired in rehearsal)
- 0019 was **not** applied (objects absent); applied successfully in rehearsal
- Missing pre-rehearsal: `rethink_app`, enterprise helpers, PGT / Financing Register / industrial tables
- `public.financed_emissions` is a **VIEW** over `app.financed_emissions` — blocks canonical `0024` unless view-safe resume is used

## Rehearsal outcome (2026-12-17)

- Backup readable via `pg_restore` 18.4 (custom/gzip; 1204 TOC entries); restore to `55435` exit 0
- GHG/PCAF counts unchanged after migrations (company_emissions=6, app.financed_emissions=36, emission_assessments=14)
- PGT + Financing Register tables created with FORCE RLS; industrial/Noventra **not** created
- Tenant probe: org A sees 1 financing facility; org B sees 0
- Demo `55434/pgt_local` untouched; rehearsal DB is production-derived — **not** a synthetic demo

## Minimum forward sequence (PGT + Financing Register)

| Order | Artefact | Purpose |
|------:|----------|---------|
| 1 | `0019_uop_overlap_reviews.sql` | ledger_gap_if_missing |
| 2 | `0021_organization_platform.sql` | required_platform |
| 3 | `0023_industry_catalog.sql` | required_before_0024 |
| 4 | `0024_enterprise_rls.sql` | required_roles_helpers_partial_ok |
| 5 | `0024b_enterprise_rls_view_safe_resume.sql` | required when `public.financed_emissions` is a view |
| 6 | `0025_company_emissions_ownership.sql` | required_ghg_org_link |
| 7 | `0026_membership_admin_controls.sql` | required_membership_rls |
| 8 | `0027_onboarding_responses.sql` | optional_compat_if_missing |
| 9 | `0028_calculator_preferences.sql` | optional_compat_if_missing |
| 10 | `0029b_membership_can_edit_bridge.sql` | shared dependency without Noventra |
| 11 | `0034_pgt_taxonomy.sql` | required_pgt |
| 12 | `0035_financing_register.sql` | required_financing_register |
| 13 | `0036_financing_register_idempotency.sql` | required_fr_idempotency |
| 14 | `0037_pgt_financing_snapshot_binding.sql` | required_pgt_fr_binding |
| 15 | `0038_pgt_evidence_documents.sql` | required_evidence_metadata |
| 16 | `0039_pgt_classification_local_pilot.sql` | required_local_pilot_classification |
| 17 | `0040_pgt_activity_eligibility_measurement.sql` | required_eligibility_measurement |
| 18 | `0041_pgt_portfolio_performance_indexes.sql` | recommended_indexes |

### Explicitly deferred

- 0029–0033 industrial / Noventra stack (membership_can_edit bridged instead)
- ClamAV / S3 / real document byte uploads
- Official classification enablement
- Noventra module grants

## Operator steps (isolated rehearsal)

1. Confirm backup readable: `pg_restore -l <backup>` (PostgreSQL 18 `pg_restore`).
2. `python scripts/pgt_10b_migration_rehearsal.py bootstrap-cluster`
3. `python scripts/pgt_10b_migration_rehearsal.py restore`
4. `python scripts/pgt_10b_migration_rehearsal.py preflight`
5. `python scripts/pgt_10b_migration_rehearsal.py apply`
6. `python scripts/pgt_10b_migration_rehearsal.py verify`
7. Review `docs/pgt/PGT_10B_MIGRATION_REHEARSAL_RESULTS.json`

## Production deployment instructions (when authorized)

1. Take a fresh production backup; retain the 2026-12-17 pre-PGT backup.
2. Apply in a maintenance window on a **clone** first; only then production.
3. Set `rethink_app` password out of band after `0024` (LOGIN, NOSUPERUSER, NOBYPASSRLS).
4. Point application `DATABASE_URL` at `rethink_app` (never `rethink_migrate` / superuser).
5. Keep `PGT_CLASSIFICATION_ENABLED=0` until local-pilot policy says otherwise.
6. Do not enable Noventra / industrial module grants in this release.
7. Evidence: metadata tables only; ClamAV/S3 deferred — keep local/object store off until hardened.
8. After apply: verify GHG/PCAF row counts unchanged; smoke PCAF + GHG APIs; smoke FR + PGT draft create.
9. Record each version in `public.schema_migrations` (including `0012` ledger repair and `0029b` bridge if used).

## Ledger repairs

- If `ref.ppp_adjusted_gdp` exists without `0012` ledger row, insert ledger-only:
  `INSERT INTO public.schema_migrations (version, description) VALUES ('0012', 'ref_ppp_adjusted_gdp ledger repair') ON CONFLICT DO NOTHING;`
- Apply `0019_uop_overlap_reviews.sql` only when objects/ledger confirm it was never applied.

## Rollback references

Use matching `*_rollback.sql` files from `0041` down through `0034`, then financing register rollbacks,
then enterprise rollbacks if abandoning the release. Industrial rollbacks are N/A when bridge-only was used.

