# Phase A security baseline

Date: 2 December 2026. This phase adds tests and design. It does not change production roles, policies, formulas, factors, or customer rows.

The December 1 audits remain the discovery record. This document records what was re-checked, what the new tests proved, and the row-level security design that was **not** applied.

## How the tests were isolated

`tests/test_phase_a_tenant_isolation.py` uses the in-memory session from `tests/test_uop_drafts.py` and synthetic UUIDs. It does not read `DATABASE_URL` and does not open the production database.

Command and result:

```text
python -m pytest tests/test_phase_a_tenant_isolation.py -q --tb=short
8 passed, 247 warnings in 17.86s
```

The backend virtualenv has no pytest. The run used the machine Python 3.14 that already has pytest 9.1.1. Warnings are existing FastAPI and Pydantic deprecations, not new failures.

Live row-level security was not queried again. The December 1 catalog still stands: row-level security was off on the inspected `app` and `public` tenant tables, `pg_policies` returned no rows for those schemas, and the API role had `rolbypassrls = true`. This phase did not change that role.

## What the tests proved

| Check | Result |
| --- | --- |
| Organization A lists, reads, updates, and deletes only its own `app.emission_activities` | Pass. Organization B’s activity stays unchanged and returns 404 |
| Organization A cannot create an activity on Organization B’s assessment | Pass, 404 |
| Assessment list and financed-emission list return only the caller’s organization | Pass |
| Approved shared factor (`organization_id` null) is visible; Organization B’s approved and pending factors are not | Pass |
| Organization A admin cannot approve Organization B’s pending factor | Pass, 403, status stays `pending_review` |
| Profile switch to an organization with no membership | Pass, 403, current organization unchanged |
| Profile switch to an organization where the user is a member | Pass, current organization updates |
| `user_type` value `chemical_manufacturing` | Pass, 422 |
| `user_type` can still be changed by the member from `corporate` to `financial_institution` | Pass. This is the current rule, and it is a gap |
| Viewer `POST /emission-activities` with method `pta_process_v1` | Pass, 201. The generic endpoint does not check role or a module registry |
| Calculation and activity routes declare `require_org_context` and do not declare `require_org_admin` | Pass |

These are application-filter tests. They do not prove PostgreSQL row-level security, because none is enabled and the tests never connect to PostgreSQL.

## Findings

| ID | Severity | Finding | Evidence | Status |
| --- | --- | --- | --- | --- |
| S1 | Critical | Tenant isolation depends on application filters. The API role can bypass row-level security, and row-level security is off. A missed filter is a full-table read. | December 1 catalog. `fastapi_app/db.py` still uses one pooled engine. No `SET LOCAL` tenant setting exists | Unchanged. Not re-tested against the live database in this phase |
| S2 | High | Any member, including a viewer, can save any method through `POST /api/v1/emission-activities` | New test, 201 for `pta_process_v1` | Confirmed |
| S3 | High | `resolve_org_for_user` does not read `user_organizations.status`. An inactive membership still becomes the organization context | New test | Confirmed |
| S4 | High | A member can set `user_type` to `financial_institution`. Portfolio APIs do not read `user_type` | New test for the profile patch. `calc.py` and `financed_emissions.py` still use only `require_org_context` | Confirmed |
| S5 | High | Calculator pages are gated by a hardcoded email allowlist and an `@planetive` domain substring. The API ignores that list | `src/utils/roleUtils.ts` and `CompanyProtectedRoute.tsx`, re-read 2 December 2026 | Confirmed in code. Not bypassed with a live token |
| S6 | High | Bank-level `company_emissions` rows follow `user_id`, not organization | `fastapi_app/routers/company_emissions.py` `_org_scoped_query` | Code only. The query uses `outerjoin`, which the in-memory double cannot execute. Not run against production |
| S7 | Medium | Dashboard and the legacy export mix organization activities with user-scoped reads | `dashboardEmissions.ts`, `fullEmissionReportExport.ts` | Not executed as a cross-organization test |
| S8 | Medium | ESG boundary draft is one browser key. Scope 1 screening is keyed by user id | `boundary/storage.ts`, `screeningStorage.ts` | Code only |
| S9 | Medium | `public.emission_activities` and `public.emission_assessments` exist beside the `app` tables the API writes | December 1 catalog. Models in `ghg_models.py` still set `schema = "app"` | Not recounted |
| S10 | Medium | Three role vocabularies disagree. Live rows are `admin` and `viewer`. `ADMIN_ROLES` is `admin` and `owner`. `org_permissions.py` also defines `user` and `editor`, and those keys are project permissions, not calculate or export | `deps.py`, `org_permissions.py` | Code only |
| S11 | Low | The browser still builds a Supabase service-role client. The fallback key is a placeholder. Admin screens import it | `src/integrations/supabase/client.ts` | Code only. No key is recorded here |

Cross-organization activity, assessment, financed-emission, and private-factor checks passed for the routes under test. That does not close S1. The filter is necessary and still one bug away from a leak until a non-bypass role and forced row-level security are in place.

## Row-level security design

Do not apply this on production in Phase A. Do not enable policies on the current superuser connection and treat them as enforcement. Table owners and `BYPASSRLS` roles skip policies unless row-level security is forced, and a bypass role skips it even then.

### Roles

| Role | Attributes | Use |
| --- | --- | --- |
| `rethink_migrate` | Owns tables. Not used by the API | Migrations only |
| `rethink_app` | `LOGIN`, `NOSUPERUSER`, `NOBYPASSRLS`, `NOCREATEDB`, `NOCREATEROLE` | API runtime |
| `rethink_readonly` | `SELECT` on `ref` catalog tables, no tenant writes | Optional reporting jobs |

`rethink_app` receives `USAGE` on `app`, `public`, and `ref`, plus `SELECT/INSERT/UPDATE/DELETE` only on tenant tables it must change, and `SELECT` on shared factor tables. It does not receive `TRUNCATE`, `CREATE`, or ownership.

Revoke default grants from `PUBLIC` on these schemas when the migration role is introduced. That change belongs in a reviewed migration, not this phase.

### Tenant setting and pooling

`fastapi_app/db.py` uses `pool_size=5` and `max_overflow=10` with `pool_pre_ping=True`. A session-level `SET` would leak the previous tenant to the next request on the same connection.

The safe pattern:

1. On SQLAlchemy `after_begin`, run `SELECT set_config('app.current_organization_id', :org, true)` so the value is local to the transaction.
2. On connection check-in, `RESET app.current_organization_id` so a returned connection is fail-closed.
3. Commit and then query again only after a new transaction sets the value. `SET LOCAL` ends at commit. A second query in the same request without a new setting must see no rows, not the previous tenant.
4. Policies use `current_setting('app.current_organization_id', true)`. The missing-ok form returns null when the setting is absent, and the comparison fails closed.
5. `ALTER TABLE ... FORCE ROW LEVEL SECURITY` so the table owner is also subject to policies if it is ever used by mistake.
6. Keep the existing `organization_id` filters in the routers. Row-level security is the second layer, not a replacement.

Policies are `FOR ALL TO rethink_app USING (organization_id = current_setting('app.current_organization_id', true)::uuid) WITH CHECK (...)`.

Tables without `organization_id` need a different predicate before policies can be honest:

- `company_emissions` needs an `organization_id`, or bank-level rows cannot be isolated by a simple policy.
- `ref.factor_rows` stays readable by every tenant. No tenant predicate.
- `ref.factor_library_entries` allows `organization_id IS NULL OR organization_id = current setting` for `SELECT` of approved rows. Inserts and updates require the row organization to equal the setting. Approving a row into the global set stays a migration-role action, matching the current refusal of `publish_global`.

`public.emission_*` copies should not get a second writer. Confirm they are unused, then either leave them revoked from `rethink_app` or drop them in a later migration after a backup.

### What was not validated

No isolated PostgreSQL policy test was added in this phase. The disposable Postgres harness in `tests/pg_isolated.py` exists and was not used for row-level security. Transaction leak across the pool was reasoned from `db.py` and not executed. Dashboard, export, and company-emission joins were not executed with two synthetic organizations.
