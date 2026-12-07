# Phase B.1 platform foundation hardening

Date: 3 December 2026. Phase B stays in place. This change set closes the authorization and schema gaps that blocked a Phase C decision. It does not deploy, does not apply SQL to production, does not change scientific formulas, does not grant modules automatically, does not change database roles, and does not start Phase C.

Backend code is in the sibling `carbon-credit-backend` repository. Tests below were run on this machine with system Python 3.14 and pytest 9.1.1. No command used the production database.

## Decision

**GO** for Phase C development in isolation: a separate branch, disposable PostgreSQL only, no production host, no role change, and no row-level security change.

**NO-GO** for production deployment, for applying `0021` or `0023` to production, for production role or RLS changes, and for starting Phase C from this change set. This document does not begin that work.

## What changed

### Exact calculator authorization

`/calc` and the extended calculator router no longer accept any corporate module as a pass for every route. Both routers use `require_exact_calc_module()`. `fastapi_app/platform/modules/route_modules.py` maps each path to one module. The longest matching prefix wins. An unmapped calculator path returns 403.

| Path family | Module |
| --- | --- |
| Stationary and IPCC stationary, kitchen, power, heating, industry | `corporate_stationary` |
| Mobile, on-road, non-road, and IPCC road and vehicular | `corporate_mobile` |
| EPA and UK refrigerant routes | `corporate_refrigerants` |
| Electricity, including UK electricity | `corporate_electricity` |
| Heat and steam, including UK heat and steam | `corporate_heat_steam` |
| Passenger, delivery, waste, freight, travel, commuting, spend, sold products, leased, and `/calc/scope3` | `corporate_scope3` |
| IPCC flaring and venting | `og_flaring_venting` |

A stationary grant in enforced mode reaches stationary validation and is rejected on mobile and on flaring. Preview routes are callable in legacy mode without a grant, and in enforced mode only with an explicit grant. The workspace capability list still reports preview modules as not entitled. Planned and deferred modules stay denied, including PTA, wastewater, SF6, market-based electricity, and purchased cooling.

### Facilitated-emissions root route

`POST /facilitated-emission` had no current SPA caller. The SPA calculates facilitated emissions locally and saves through `POST /api/v1/financed-emissions`. An older API proxy forwarded the root path.

The root route now requires organization context and `pcaf_facilitated` with action `calculate`. The calculation engine and the numeric response are unchanged. Success and validation-error responses set `X-Result-Authority: preview-not-reportable`. The result is still not stored. Anonymous callers are rejected. An enforced organization without the facilitated grant receives 403.

### Access mode and grants

`PUT /api/v1/organization/profile` no longer accepts `access_mode`. A stored enforced profile stays enforced when a customer admin sends `legacy`. Customer type, countries, and configuration remain customer-editable.

If the organization has no profile yet, the first customer save creates one with the mode already in force. A missing profile is still `legacy`, so that first save records the temporary compatibility mode. It does not let the client pick a mode.

`POST /api/v1/organizations` now writes `access_mode=enforced` and `customer_type=corporate_operator` in the same transaction as the organization, with no module grants. `corporate_operator` is a placeholder. It is not copied from `profiles.user_type`.

Platform administration, using the existing `X-Admin-Key` check, is the only writer of access mode and grants:

- `PUT /api/v1/platform/organizations/{organization_id}/access` with `access_mode`, a review note of at least 8 characters, and `customer_type` when the profile does not exist yet.
- `PUT /api/v1/platform/organizations/{organization_id}/modules/{module_code}` with `enabled` and a review note. One module per call. An unknown module returns 422.

There is no bulk grant and no self-service grant.

### Industry catalog

`public.industry_catalog` holds `code`, `label`, optional `parent_code`, and `active`. Migration `0023` seeds the seven existing codes, drops `organization_industries_code_check`, and adds a foreign key from `organization_industries.industry_code` to the catalog. A new industry is a catalog insert. It does not need a new CHECK constraint.

When the catalog table is missing or empty, the API still accepts the seven codes in `INDUSTRY_CODES`. When the catalog has rows, only active codes can be assigned. Inactive codes are rejected. The catalog does not grant modules.

### Idempotency

A repeated key returns the existing activity only when the semantic identity matches. The comparison covers assessment, facility, method, category, scope, quantity, unit, emissions, counterparty, factor dataset, factor row, legacy source, legacy id, the assessment reporting period, and the client payload. Server stamps (`result_authority`, `module`, `generic_write`, `reportable`, `_idempotency_context`) are excluded from the client payload comparison.

A key reused with a different identity returns 409. The unique index on `(organization_id, idempotency_key)` remains the concurrent guard. On `IntegrityError` the request rolls back, reads the winning row, and returns 200 for the same identity or 409 for a different one. Two identical activities without a key both insert.

### Reporting eligibility

`ModuleSpec.reporting_eligible` is true only when the module is `active` and at least one registered method is `reportable`. Workspace `reporting_eligible` is that flag and an entitlement. An active module with no reportable method stays ineligible.

| Module | Status | Reporting |
| --- | --- | --- |
| Stationary, mobile, refrigerants, location-based electricity, purchased heat and steam, implemented Scope 3 methods, financed `finance`, facilitated `facilitated` | active | Eligible when entitled. These engines are the implemented reportable methods. |
| Use of Proceeds (`uop-separate-lookthrough`, `uop-integrated-lookthrough`, `uop-issuer-reported`) | active | Not eligible. Drafts and calculate stay available. |
| Securitization (`ssp-lookthrough`, `ssp-reported-pool`) | active | Not eligible. Drafts and calculate stay available. |
| `corporate_legacy_import` / `activity_data` | active | Not eligible. Generic writes stay unverified. |
| Flaring and venting | preview | Not eligible. |
| Market-based electricity, purchased cooling, PTA, wastewater, SF6 | deferred or planned | Not eligible and not callable. |

`UOP_REPORTABLE_SAVE_ENABLED` and `SSP_REPORTABLE_SAVE_ENABLED` still default to false. The registry does not follow those environment variables. Leave both unset.

## Legacy compatibility and the enforced transition

Legacy mode is temporary compatibility for organizations that already exist and have no `organization_profiles` row. In that mode a member who passes the role check can use every active module, and can calculate preview routes, without a grant. Planned and deferred modules stay closed.

Risks while legacy remains:

- A missing profile is unrestricted access to active calculators. That includes any organization inserted outside `POST /api/v1/organizations`.
- The first customer profile save on a profile-less organization records `legacy`. Later customer saves cannot change it. Only platform administration can move it to `enforced`.
- If `organization_profiles` is absent, the gate treats the organization as legacy so a deploy ahead of `0021` does not fail the check with a missing-table error. The activity model still selects `facility_id` and `idempotency_key`, so that deploy is not safe until `0021` is applied.
- Platform administration can set `legacy` again. That path exists for a reviewed rollback of a bad enforcement. It is not a customer setting and must not be used for a new customer.

Controlled transition:

1. Leave current production organizations on implicit legacy. Do not backfill grants and do not flip them to enforced in a migration.
2. Create every new production organization through `POST /api/v1/organizations`, or write an enforced profile with platform administration before the organization is used. A new organization starts enforced with zero grants and cannot use a calculator until a reviewed grant is written.
3. Move an existing organization to enforced only with `PUT /api/v1/platform/organizations/{id}/access`, a review note, and then one reviewed grant per module.
4. Do not give a new production customer a legacy profile.

## Migration and rollback

Prepared only. Applied in this phase to disposable PostgreSQL with stub tables. Not applied to production. No customer data was read.

Apply, in order, after review:

1. `db/migrations/0021_organization_platform.sql` — profiles, industries, modules, facilities, activity `facility_id` and `idempotency_key`, and the same-organization foreign keys.
2. `db/migrations/0022_reviewed_entitlements_TEMPLATE.sql` — comments only. No grants.
3. `db/migrations/0023_industry_catalog.sql` — catalog, seed of the seven codes, drop of the industry CHECK, foreign key to the catalog.

Rollback, in order:

1. Delete any `organization_industries` row whose code is outside the original seven. `0023` rollback restores that CHECK and does not delete assignments. A catalog-only code makes the CHECK restore fail.
2. `db/migrations/0023_industry_catalog_rollback.sql` — drops the industry foreign key and the catalog, then restores `organization_industries_code_check`.
3. `db/migrations/0021_organization_platform_rollback.sql` — drops the activity foreign keys, the idempotency and assessment uniqueness indexes, `facility_id`, `idempotency_key`, and the platform tables.

The `0021` rollback leaves `app.emission_activities`, `app.emission_assessments`, `quantity`, and `reporting_period` in place. It does not drop roles, grants to database roles, row-level security, or formulas.

The disposable test applied `0021`, `0022`, and `0023` to local stub tables, inserted `specialty_chemicals` under `chemical_manufacturing`, assigned it, removed that assignment, then applied both rollbacks. After rollback, `organization_profiles` and `facility_id` were gone, and `quantity` and `reporting_period` remained.

Deploy of this backend still waits on reviewed application of `0021`, because the ORM reads the new activity columns. `0023` is required before an industry code outside the original seven is stored. This phase does not deploy.

## CI

The offline `check` job now runs `tests/test_phase_a_tenant_isolation.py` and `tests/test_phase_b_platform.py` with `DATABASE_URL` empty.

A separate `isolated-postgres` job starts `postgres:16` with user `rethink`, database `rethink`, and `TEST_DATABASE_URL` on `127.0.0.1`. It runs only `tests/test_phase_b_postgres.py`. `start_isolated_postgres` refuses a non-local URL and the production host marker. The deploy job waits on both `check` and `isolated-postgres`. The workflow does not apply migrations.

The full disposable suite (`-k postgres`, 56 tests) stays a local run. The CI job covers the Phase B constraint file only.

## Test results

Commands were run from `carbon-credit-backend` unless noted. Disposable Postgres refused any non-local URL.

Backend unit:

```text
python -m pytest tests -q --tb=line --ignore-glob=*postgres*
702 passed, 4163 warnings in 125.98s
```

That includes 8 Phase A tests and 18 Phase B platform tests. The six new platform tests cover the route map, a stationary grant against mobile and flaring, a customer access-mode write, platform-admin access and a single grant, a new organization starting enforced with no grants, and the facilitated root route.

Disposable PostgreSQL:

```text
python -m pytest tests -q --tb=line -k postgres
56 passed, 702 deselected, 766 warnings in 308.24s
```

The 56 include `tests/test_phase_b_postgres.py`: the template has no executable grant, the constraint and idempotency checks pass, a catalog child industry can be assigned, and both rollbacks leave the historical activity and assessment columns in place.

Frontend, from `carbon-credit-app-main`:

```text
npm test
Test Files  51 passed (51)
Tests       459 passed (459)
Duration    9.91s
```

An earlier frontend run, started while the backend suites were still running, reported 5 failures. Each failure was a 5000 ms timeout, and that run spent 611 s importing. The same suite, run alone, passed 459 tests in 9.91 s. No frontend file was changed in this phase.

## Remaining risks

- `POST /finance-emission` is still an unauthenticated stateless calculation. The SPA save path is the financed-emissions API. The root finance route was left as-is.
- An organization with no profile, including one created outside `POST /api/v1/organizations`, remains implicit legacy until platform administration writes an enforced profile.
- The first customer profile save on a profile-less organization persists that legacy mode.
- Use of Proceeds and securitization save flags can still be turned on with environment variables. The registry will still report them as not reporting-eligible. Leave the variables unset until a separate verification decision.
- Historical calculator saves are authorized by their domain module. Registry reporting eligibility describes the method list. It does not rewrite stored rows.
- Row-level security is still off and the API role can bypass it. That is Phase C work and was not changed.
- The email allowlist and sidebar denylist are unchanged. `user_type` can still be self-edited and still does not grant a module or an industry.
- The CI Postgres job does not run the other 54 disposable-Postgres tests. Those passed locally in the 56-test run above.
- This code must not be deployed until `0021` is reviewed and applied. `0023` must be applied before a new industry code is stored.

## Out of scope

Noventra process calculators, purchased cooling, and market-based electricity were not built. Scope 3, PCAF, facilitated, Use of Proceeds, and securitization formulas were not changed. No production migration was applied. Phase C was not started.
