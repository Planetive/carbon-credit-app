# PGT + Financing Register — production migration sequence (pgAdmin)

**Status:** prepared only. Do **not** execute this sequence until a separate authorization.  
**Verified:** 2026-12-18, read-only session on AWS `rethinkcarbon` (PostgreSQL 18.7). No DDL/DML was applied.  
**Rehearsal:** PGT.10B on `127.0.0.1:55435/rethinkcarbon_rehearsal` (`passed_with_blockers_documented`).  
**Package:** `pgt-evaluation-package-2025.2a.5`  
**Classification:** local-pilot only; `official` / `reportable` remain forced `false`.  
**Noventra:** excluded (`0029`–`0033` not applied).

Canonical SQL lives in:

`C:\Users\Fahad\Desktop\planetive resources\Sara_website\carbon-credit-backend\db\migrations\`

Use the corrected canonical files. Do **not** use `scripts/sql/pgt_10b_0024_enterprise_rls_view_safe_resume.sql`.

---

## Live production starting point (2026-12-18)

Read-only inventory (`SET TRANSACTION READ ONLY`):

| Check | Live result |
| --- | --- |
| Database | `rethinkcarbon` |
| Server | PostgreSQL 18.7 |
| Ledger rows | 18 |
| `0012` ledger | **missing**; `ref.ppp_adjusted_gdp` exists (265 rows) |
| `0019` ledger / `app.uop_overlap_reviews` | **absent** |
| `0020_ssp_structures` | present |
| `rethink_app` / enterprise helpers | **absent** |
| PGT / Financing Register / industrial tables | **absent** |
| `public.financed_emissions` | **VIEW** over `app.financed_emissions` (`relkind = v`) |
| Other `organization_id` views | `public.emission_activities`, `public.emission_assessments` |
| GHG / PCAF counts | `company_emissions=6`, `app.financed_emissions=36`, `app.emission_assessments=14` |
| `public.organization_invitations` | already present (1 row); 0026 is idempotent |
| `public.emission_calculator_preferences` | present (10 rows), PK `(id)`, **no** `organization_id` |
| `public.onboarding_responses` | absent |
| `user_organizations.permissions` | already present |
| Current DB sessions | `postgres` (superuser; bypasses RLS) |

This matches the 10B backup starting ledger. Live extras vs the rehearsal notes: invitations, calculator preferences, and membership `permissions` already exist. Those files remain in the sequence because 0026/0028 still add helpers, RLS, and `organization_id`.

---

## Do not apply

| Artefact | Reason |
| --- | --- |
| `0022_reviewed_entitlements_TEMPLATE.sql` | Commented template only; module grants are a later named review |
| `0029_industrial_register.sql` through `0033_industrial_import_identity.sql` | Noventra / industrial stack |
| Official / reportable classification enablement | 0039 CHECKs force `official=false` and `reportable=false`; keep `PGT_CLASSIFICATION_ENABLED=0` on production-like hosts |
| Noventra module grants | Out of this release |

`0034` comments mention applying after `0033`. For this release, `0029b` supplies `app.membership_can_edit` without industrial tables. `0034` does not reference `industrial_*`.

---

## Final forward sequence

Apply **one file at a time**, in this order. Stop on the first error.

| Step | File | Live need | Ledger |
| ---: | --- | --- | --- |
| 0a | Preflight SELECTs below | Required before any apply | — |
| 0b | `0012` ledger repair (SQL below) | Table exists, ledger missing | insert `0012_ref_ppp_adjusted_gdp` |
| 1 | `0019_uop_overlap_reviews.sql` | Objects + ledger absent | file inserts `0019_uop_overlap_reviews` |
| 2 | `0021_organization_platform.sql` | Platform tables absent | operator insert `0021_organization_platform` |
| 3 | `0023_industry_catalog.sql` | Catalog absent | operator insert `0023_industry_catalog` |
| 4 | `0024_enterprise_rls.sql` | Roles/helpers absent; skip views | operator insert `0024_enterprise_rls` |
| 5 | `0024b_enterprise_rls_view_safe_resume.sql` | Required while `public.financed_emissions` is a view | file inserts `0024b_enterprise_rls_view_safe_resume` |
| 6 | `0025_company_emissions_ownership.sql` | Assigns GHG ownership; does not delete rows | operator insert `0025_company_emissions_ownership` |
| 7 | `0026_membership_admin_controls.sql` | Invitations exist; helpers/RLS do not | operator insert `0026_membership_admin_controls` |
| 8 | `0027_onboarding_responses.sql` | Table absent | operator insert `0027_onboarding_responses` |
| 9 | `0028_calculator_preferences.sql` | Table exists; add `organization_id` + RLS | operator insert `0028_calculator_preferences` |
| 10 | `0029b_membership_can_edit_bridge.sql` | `membership_can_edit` absent; no Noventra | file inserts `0029b_membership_can_edit_bridge` |
| 11 | `0034_pgt_taxonomy.sql` | PGT tables absent | operator insert `0034_pgt_taxonomy` |
| 12 | `0035_financing_register.sql` | FR tables absent | operator insert `0035_financing_register` |
| 13 | `0036_financing_register_idempotency.sql` | After 0035 | operator insert `0036_financing_register_idempotency` |
| 14 | `0037_pgt_financing_snapshot_binding.sql` | After 0036 | operator insert `0037_pgt_financing_snapshot_binding` |
| 15 | `0038_pgt_evidence_documents.sql` | Metadata only | operator insert `0038_pgt_evidence_documents` |
| 16 | `0039_pgt_classification_local_pilot.sql` | Non-reportable tables | operator insert `0039_pgt_classification_local_pilot` |
| 17 | `0040_pgt_activity_eligibility_measurement.sql` | After 0039 | operator insert `0040_pgt_activity_eligibility_measurement` |
| 18 | `0041_pgt_portfolio_performance_indexes.sql` | After 0040 | operator insert `0041_pgt_portfolio_performance_indexes` |

Corrected `0024` already skips views (`relkind = 'r'`). Still apply `0024b`: it completes FORCE RLS if 0024 stops mid-way, re-grants `rethink_app`, and records the view-safe resume.

`0025` updates `company_emissions.organization_id` / `ownership_status` after `0024` adds those columns. It does not delete GHG rows. Ambiguous rows stay `review`.

---

## PCAF / GHG preservation rules

- Do not `DROP`, `TRUNCATE`, or rewrite `app.financed_emissions`, `app.emission_assessments`, or `public.company_emissions` rows.
- `public.financed_emissions` stays a view. Never `ALTER TABLE` that view.
- After the full sequence, counts must still be:
  - `public.company_emissions` = **6**
  - `app.financed_emissions` = **36**
  - `public.financed_emissions` = **36**
  - `app.emission_assessments` = **14**
- Re-count immediately before apply. If counts differ from the table above, stop and re-baseline.

---

## pgAdmin execution instructions

These steps are for the authorized maintenance window only. They are **not** to be run now.

### A. Connect

1. Open pgAdmin.
2. Connect to the production server that hosts database `rethinkcarbon`.
3. Expand **Databases → rethinkcarbon**.
4. Right-click `rethinkcarbon` → **Query Tool**.
5. Confirm the Query Tool title shows database `rethinkcarbon` (not `postgres`, not a local demo).

### B. Preflight (read-only)

Paste and execute (**F5**):

```sql
SELECT current_database(), current_user, current_setting('server_version');

SELECT version FROM public.schema_migrations ORDER BY version;

SELECT to_regclass('ref.ppp_adjusted_gdp') IS NOT NULL AS ppp_table,
       to_regclass('app.uop_overlap_reviews') IS NOT NULL AS uop_overlap,
       to_regclass('public.organization_profiles') IS NOT NULL AS org_profiles,
       to_regclass('public.pgt_assessment') IS NOT NULL AS pgt,
       to_regclass('public.financing_facility') IS NOT NULL AS financing_register,
       to_regclass('public.industrial_equipment') IS NOT NULL AS industrial;

SELECT n.nspname, c.relname, c.relkind
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE c.relname IN ('financed_emissions', 'emission_activities', 'emission_assessments')
ORDER BY 1, 2;

SELECT
  (SELECT count(*) FROM public.company_emissions) AS company_emissions,
  (SELECT count(*) FROM app.financed_emissions) AS app_financed_emissions,
  (SELECT count(*) FROM public.financed_emissions) AS public_financed_emissions,
  (SELECT count(*) FROM app.emission_assessments) AS emission_assessments;
```

Proceed only if:

- database is `rethinkcarbon`
- ledger still has `0013`–`0018` and `0020_ssp_structures`, and still lacks `0012` / `0019` / `0021+`
- `public.financed_emissions` is `relkind = v`
- PGT / FR / industrial tables are still absent
- GHG/PCAF counts match the preservation table (or the fresh pre-apply baseline)

If any check fails, **stop**. Do not apply.

### C. Fresh backup (outside this document)

Take a custom-format backup of `rethinkcarbon` immediately before step 0b. Keep the 2026-12-17 pre-PGT backup as well. Do not restore over production as part of this sequence.

### D. Apply one file

For every SQL file:

1. Query Tool → **Open File** (folder icon).
2. Browse to `carbon-credit-backend\db\migrations\`.
3. Select the exact file named in the sequence.
4. Confirm the editor contains that file only.
5. Execute the **whole script** (**F5** / Execute).
6. Read the **Messages** tab. Success is required before the next file.
7. If Messages shows `ERROR`, **stop**. Do not run later files. Do not retry a later file to “catch up”.

pgAdmin notes:

- Run as a role that can create roles and enable RLS (`postgres` on this host).
- Leave Auto rollback on error at the pgAdmin default for the Query Tool session.
- Files `0019`, `0037`–`0041` wrap `BEGIN`/`COMMIT`. Other files run statement-by-statement; a mid-file error can leave a partial apply. That is why `0024b` exists after `0024`.
- Do not paste two migration files into one editor tab.

### E. Ledger repair and operator ledger inserts

After a successful file that does **not** insert its own ledger row, run the matching insert in the same Query Tool, then continue.

**Step 0b — 0012 ledger repair only (do not re-run `0012_ref_ppp_adjusted_gdp.sql`):**

```sql
INSERT INTO public.schema_migrations (version, description)
VALUES (
  '0012_ref_ppp_adjusted_gdp',
  'PPP-adjusted GDP reference table already present; ledger repair only'
)
ON CONFLICT (version) DO NOTHING;
```

**After step 2 (`0021`):**

```sql
INSERT INTO public.schema_migrations (version, description)
VALUES ('0021_organization_platform', 'organization platform tables')
ON CONFLICT (version) DO NOTHING;
```

**After step 3 (`0023`):**

```sql
INSERT INTO public.schema_migrations (version, description)
VALUES ('0023_industry_catalog', 'industry catalog')
ON CONFLICT (version) DO NOTHING;
```

**After step 4 (`0024`):**

```sql
INSERT INTO public.schema_migrations (version, description)
VALUES ('0024_enterprise_rls', 'enterprise roles, helpers, and view-safe tenant RLS')
ON CONFLICT (version) DO NOTHING;
```

**After step 6 (`0025`):**

```sql
INSERT INTO public.schema_migrations (version, description)
VALUES ('0025_company_emissions_ownership', 'deterministic company_emissions ownership')
ON CONFLICT (version) DO NOTHING;
```

**After step 7 (`0026`):**

```sql
INSERT INTO public.schema_migrations (version, description)
VALUES ('0026_membership_admin_controls', 'membership admin controls')
ON CONFLICT (version) DO NOTHING;
```

**After step 8 (`0027`):**

```sql
INSERT INTO public.schema_migrations (version, description)
VALUES ('0027_onboarding_responses', 'onboarding responses')
ON CONFLICT (version) DO NOTHING;
```

**After step 9 (`0028`):**

```sql
INSERT INTO public.schema_migrations (version, description)
VALUES ('0028_calculator_preferences', 'calculator preferences per user and organization')
ON CONFLICT (version) DO NOTHING;
```

**After step 11 (`0034`):**

```sql
INSERT INTO public.schema_migrations (version, description)
VALUES ('0034_pgt_taxonomy', 'PGT taxonomy tables')
ON CONFLICT (version) DO NOTHING;
```

**After step 12 (`0035`):**

```sql
INSERT INTO public.schema_migrations (version, description)
VALUES ('0035_financing_register', 'financing register tables')
ON CONFLICT (version) DO NOTHING;
```

**After step 13 (`0036`):**

```sql
INSERT INTO public.schema_migrations (version, description)
VALUES ('0036_financing_register_idempotency', 'financing register idempotency')
ON CONFLICT (version) DO NOTHING;
```

**After step 14 (`0037`):**

```sql
INSERT INTO public.schema_migrations (version, description)
VALUES ('0037_pgt_financing_snapshot_binding', 'PGT financing snapshot binding')
ON CONFLICT (version) DO NOTHING;
```

**After step 15 (`0038`):**

```sql
INSERT INTO public.schema_migrations (version, description)
VALUES ('0038_pgt_evidence_documents', 'PGT evidence document metadata')
ON CONFLICT (version) DO NOTHING;
```

**After step 16 (`0039`):**

```sql
INSERT INTO public.schema_migrations (version, description)
VALUES ('0039_pgt_classification_local_pilot', 'local-pilot classification; official and reportable forced false')
ON CONFLICT (version) DO NOTHING;
```

**After step 17 (`0040`):**

```sql
INSERT INTO public.schema_migrations (version, description)
VALUES ('0040_pgt_activity_eligibility_measurement', 'activity eligibility and measurement')
ON CONFLICT (version) DO NOTHING;
```

**After step 18 (`0041`):**

```sql
INSERT INTO public.schema_migrations (version, description)
VALUES ('0041_pgt_portfolio_performance_indexes', 'PGT and financing register indexes')
ON CONFLICT (version) DO NOTHING;
```

`0019`, `0024b`, and `0029b` insert their own ledger rows. After those files, only confirm:

```sql
SELECT version
FROM public.schema_migrations
WHERE version IN (
  '0019_uop_overlap_reviews',
  '0024b_enterprise_rls_view_safe_resume',
  '0029b_membership_can_edit_bridge'
)
ORDER BY 1;
```

### F. Role password (after 0024b, out of band)

`0024` creates `rethink_app` as `LOGIN NOSUPERUSER NOBYPASSRLS` with **no password**. In Query Tool, set the password from the secret store. Do not save the password in a migration file or in this document.

```sql
ALTER ROLE rethink_app PASSWORD 'REPLACE_WITH_SECRET_FROM_VAULT';
```

Confirm:

```sql
SELECT rolname, rolsuper, rolbypassrls, rolcanlogin
FROM pg_roles
WHERE rolname IN ('rethink_app', 'rethink_migrate', 'rethink_rls_definer')
ORDER BY 1;
```

Expected: `rethink_app` super=`false`, bypass=`false`, login=`true`.

Do **not** point the API at `postgres` or `rethink_migrate` after cutover. Keep the current `postgres` API role until schema apply is finished, then switch `DATABASE_URL` to `rethink_app` in the later deploy (not part of this SQL run).

### G. Post-apply verification (still no deploy)

```sql
SELECT version FROM public.schema_migrations
WHERE version >= '0012'
ORDER BY version;

SELECT
  (SELECT count(*) FROM public.company_emissions) AS company_emissions,
  (SELECT count(*) FROM app.financed_emissions) AS app_financed_emissions,
  (SELECT count(*) FROM public.financed_emissions) AS public_financed_emissions,
  (SELECT count(*) FROM app.emission_assessments) AS emission_assessments;

SELECT c.relname, c.relkind
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relname = 'financed_emissions';

SELECT to_regclass('public.pgt_assessment') IS NOT NULL AS pgt,
       to_regclass('public.financing_facility') IS NOT NULL AS financing_register,
       to_regclass('public.pgt_document') IS NOT NULL AS evidence,
       to_regclass('public.pgt_classification_proposal') IS NOT NULL AS classification,
       to_regclass('public.industrial_equipment') IS NOT NULL AS industrial,
       to_regprocedure('app.membership_can_edit(uuid)') IS NOT NULL AS membership_can_edit;

SELECT c.relname, c.relrowsecurity, c.relforcerowsecurity
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname IN (
    'organizations', 'counterparties', 'pgt_assessment',
    'financing_facility', 'pgt_document', 'pgt_classification_proposal'
  )
ORDER BY 1;

SELECT conname, pg_get_constraintdef(oid)
FROM pg_constraint
WHERE conname IN (
  'pgt_classification_proposal_reportable_check',
  'pgt_classification_proposal_official_check',
  'pgt_classification_approval_reportable_check',
  'pgt_classification_approval_official_check'
)
ORDER BY 1;
```

Expected:

- GHG/PCAF counts unchanged
- `public.financed_emissions` still `relkind = v`
- PGT + FR + evidence + classification tables present
- `industrial_equipment` absent
- `app.membership_can_edit(uuid)` present
- listed tables `relrowsecurity` and `relforcerowsecurity` true
- classification CHECKs are `CHECK ((reportable = false))` and `CHECK ((official = false))`

### H. After SQL, still not this step

- Named `organization_modules` grants for `pgt_taxonomy` and `financing_register` only. Do not grant Noventra modules. Do not run `0022` as a blanket grant.
- Keep `PGT_CLASSIFICATION_ENABLED=0` unless a later isolated-pilot decision says otherwise. Official classification stays disabled either way.
- Application deploy and `DATABASE_URL` switch to `rethink_app` are separate from this SQL sequence.

---

## Rollback references

If abandoning the release after a successful apply, use matching `*_rollback.sql` from `0041` down through `0034`, then financing-register rollbacks, then enterprise rollbacks, after a reviewed restore plan. Industrial rollbacks are not applicable when only `0029b` was used.

`0024b` rollback removes only the `0024b` ledger marker. Full RLS undo uses `0024_enterprise_rls_rollback.sql`.
