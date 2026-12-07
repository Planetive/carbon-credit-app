# Multi-tenancy security audit

Discovery date: 1 December 2026. Read-only. No customer rows were selected. Aggregates below are counts of profile types and membership roles only. No penetration test was run. Where a control is visible in code but was not executed against a second organization, it is marked **untested**.

## Verdict

Organization isolation for the verified inventory is **application-level**. `require_org_context` resolves one organization from membership, and the emission activity queries add `organization_id = current organization`.

It is **not** database-level. On the live database, row-level security is off for `app.emission_activities`, `app.emission_assessments`, and the other tenant tables inspected. The API connection role has `rolbypassrls = true`. Enabling policies later would not protect this connection until the API uses a role that does not bypass row-level security.

The current filters are the right foundation. They are not yet proven against a modified identifier, and several neighbouring paths isolate by user rather than by organization.

## How a request is scoped

```mermaid
flowchart TD
  token[JWT: sub, iat, exp, email]
  user[public.users]
  pref[profiles.current_organization_id]
  member[user_organizations]
  ctx[OrgContext organization_id and role]
  write[Calc save and activity CRUD]
  table[(app.emission_activities)]
  token --> user --> pref
  pref --> member
  member --> ctx
  ctx --> write
  write -->|"WHERE organization_id = ctx"| table
  rls[Row-level security]
  role[API role bypasses RLS]
  rls -.->|"not enabled"| table
  role -.->|"would bypass even if enabled"| table
```

### Identity

`create_access_token` in `fastapi_app/auth_security.py` puts `sub`, `iat`, and `exp` in the token. Login and signup add `email` (`fastapi_app/auth_routes.py`). The organization id is **not** a JWT claim. Changing a client-side organization id does not change the token. The server resolves the organization on each request.

`get_current_user` loads the user from `sub` (`fastapi_app/auth_deps.py`).

### Organization context

`resolve_org_for_user` in `fastapi_app/auth_org.py`:

1. `profiles.current_organization_id` if that pair exists in `user_organizations`.
2. Otherwise the earliest `admin` or `owner` membership.
3. Otherwise the earliest membership.

`require_org_context` is defined in both `auth_org.py` and `fastapi_app/routers/deps.py`. Calculation routers import the `deps.py` copy. Both return 403 when the user has no membership. Neither checks `user_organizations.status`, and neither checks `role`.

**Verified in code, untested at runtime:** a membership with a non-active status would still resolve. The live catalog shows every membership as `active`, so this branch has no production example.

Live role counts, 1 December 2026:

| Role | Status | Memberships |
| --- | --- | --- |
| `admin` | `active` | 18 |
| `viewer` | `active` | 1 |

The code also treats `owner` as an admin role (`ADMIN_ROLES` in `deps.py`). No `owner` row was in the aggregate.

### Membership and roles

`public.user_organizations` columns verified on the live database: `id`, `user_id`, `organization_id`, `role`, `created_at`, `invited_by`, `invited_at`, `joined_at`, `status`, `permissions` (jsonb, nullable).

The SQLAlchemy model `UserOrganization` maps `role` and does not map `permissions`. Invite checks read `permissions` with raw SQL (`_membership_permissions` in `deps.py`) for `can_manage_organizations` and `can_invite_users`.

`require_org_admin` and `require_can_invite` exist and are used for organization administration and invitations. They are **not** dependencies of `/calc/*` or `/emission-activities`.

**Verified in code, untested at runtime:** the one viewer membership can call calculation and activity endpoints, because those endpoints only require membership.

Switching organization is `PATCH /me` with `current_organization_id`. The handler loads `user_organizations` for that user and id and returns 403 when the row is missing (`profiles.py`). A user cannot point the profile at an organization they have not joined. They can switch among organizations they have joined. That is intended multi-organization behaviour, not cross-tenant access.

`GET /organizations` returns only organizations joined to the caller (`organizations.py`).

### Platform administration

`require_platform_admin` compares the `X-Admin-Key` header with `ADMIN_API_KEY` or `ADMIN_PASSWORD`. It is not an organization role. It is a shared secret for cross-user ESG admin. Possession of that key is outside tenant isolation. This audit did not read the secret and did not call the admin routes.

## Tables that carry `organization_id`

Verified from `information_schema.columns`. Schemas present: `app`, `auth`, `catalog`, `public`, `ref`.

| Schema | Tables with `organization_id` |
| --- | --- |
| `app` | `emission_activities`, `emission_assessments`, `financed_emissions`, `ssp_*` deal and pool tables, `uop_*` |
| `public` | `counterparties`, `exposures`, `user_organizations`, `organization_invitations`, `emission_calculations`, `emission_calculator`, `emission_activities`, `emission_assessments`, `financed_emissions`, `esg_assessments`, `project_inputs` |
| `ref` | `factor_library_entries`, `factor_library_audit` |

The FastAPI models for assessments, activities, and financed emissions set `schema = "app"` (`fastapi_app/ghg_models.py`). `public.emission_activities` and `public.emission_assessments` are a second physical pair. This audit did not count their rows. **Assumption:** they are legacy copies. **Recommendation:** confirm they are unused before any new writer is added, so Noventra results cannot land in the wrong table.

`public.company_emissions` has **no** `organization_id`. The API comment and `_org_scoped_query` in `fastapi_app/routers/company_emissions.py` join counterparties for company rows. Bank-level rows (`counterparty_id` null and `is_bank_emissions`) are filtered by `user_id` only. They are not filtered by organization.

**Verified in code, untested at runtime:** a user who belongs to two organizations can read and patch their own bank-level company-emission rows while either organization is current. Those rows follow the user, not the tenant.

## Row-level security

Live `pg_class.relrowsecurity` is false, and `relforcerowsecurity` is false, for every inspected table, including:

- `app.emission_activities`, `app.emission_activity_corrections`, `app.emission_assessments`, `app.financed_emissions`, and the other `app` tables (20 tables, all false).
- `public.organizations`, `profiles`, `user_organizations`, `counterparties`, `exposures`, `company_emissions`, and the `scope1_*` / `scope2_*` entry tables that still exist.

`pg_policies` returned no rows for schemas `public` and `app`.

The frontend file `schema_recreate.sql` still contains `ENABLE ROW LEVEL SECURITY` and policies of the form `user_id = auth.uid()` for an older Supabase layout. The Supabase project used by the generated client is the inactive project already recorded in the factor inventory. Those policies are not the control plane of this database.

**Verified:** the API role reports `rolbypassrls = true`. **Recommendation:** keep organization filters in the application, and plan a separate migration to a non-bypass login role before relying on policies. Do not turn on row-level security and assume the current connection will enforce it.

## `require_org_context`, assessments, and activities

`app.emission_assessments.organization_id` and `app.emission_activities.organization_id` are non-null in the model, indexed, and the activity belongs to `app.emission_assessments` with `ON DELETE CASCADE`.

`fastapi_app/routers/emission_activities.py`:

- `_get_org_assessment` loads the assessment only when `id` and `organization_id` both match the context. Otherwise 404, “Emission assessment not found in current organization”.
- `_get_org_activity` does the same for an activity id.
- List, create, update, and delete all pass through those filters. Create also checks that the assessment belongs to the current organization before insert.

Calculation saves in `calc.py` use the same organization context and write `app.emission_activities`. They do not trust a client-supplied organization id as the tenant.

**This is the control that prevents a modified assessment or activity id from reading another tenant, if the filter is actually executed.** It was not penetration-tested in this session. Acceptance tests in `docs/NOVENTRA_ARCHITECTURE_INTEGRATION_PLAN.md` should send another tenant’s ids and expect 404, using synthetic organizations only.

The filter does not:

- check `role` or `permissions`;
- check `user_type`;
- check an industry or a module entitlement;
- check a facility id, because there is no facility column.

## Other access paths

| Path | Control verified in code | Cross-tenant note | Test status |
| --- | --- | --- | --- |
| `POST /calc/*` save | `require_org_context`, server-side engine, organization taken from context | Another org’s assessment id should fail the assessment lookup | Untested |
| `GET/PATCH/DELETE /emission-activities` | Organization filter on id | Modified activity id should 404 | Untested |
| `GET /emission-assessments` | Same pattern as activities (router prefix and org dependency) | Modified id should 404 | Untested |
| Financed emissions, SSP, Use of Proceeds | `require_org_context` and `organization_id` on the `app` tables | Same class of filter | Untested |
| Counterparties and questionnaires | Organization filter before read or write | Sector is per counterparty | Untested |
| `GET /factors` and `/catalog` | Logged-in user via `get_current_org_context`; organization not required | Shared scientific catalog. No tenant filter, by design. `_ = ctx` in `factors.py` | Not a tenant boundary |
| Factor library match | Approved rows with null `organization_id`, plus approved rows for the current organization (`_visible_entries`) | Private approved factors of another org are excluded in code | Untested |
| Factor library approve | Admin or owner, and `entry.organization_id` must equal the context. Global publish is refused | Cross-org review returns 403 | Untested |
| Manual factor submit | Any member; row stored with the current `organization_id`, status `pending_review` | Not visible as approved to other orgs | Untested |
| Company emissions | Join for counterparty rows; user id for bank rows | Bank rows are not org-scoped | Untested |
| Direct calculator URL | Frontend email allowlist only | API is unaffected by the allowlist | Untested |
| Report export | `src/utils/fullEmissionReportExport.ts` queries legacy tables with `.eq("user_id", user.id)` through the Supabase client | User-scoped, not organization-scoped, and aimed at the inactive Supabase host unless the env overrides it | Not retested against EC2 |
| Dashboard totals | `dashboardEmissions.ts`: stationary, mobile, and refrigerant use the organization. Other categories still use the signed-in user’s saved rows | Mixed organization and user scope | Untested |
| Browser drafts | Boundary key is global in the browser. Scope 1 screening key is the user id | A second organization on the same profile can see the same draft | Code only |
| Shared cache | No application cache of tenant calculations was found | None identified | — |
| Platform admin header | Shared secret, cross-user | Bypasses tenant role | Not called |

Creating an organization inserts an `admin` membership for the creator and moves `current_organization_id` to the new organization (`organizations.py`). It does not copy emission data from the parent.

## Frontend allowlist

`src/utils/roleUtils.ts` is not a tenant control. `hasFullAccessByEmail` allows specific addresses and any email containing `@planetive`. `CompanyProtectedRoute` uses it for `/dashboard`, `/emission-calculator-epa`, `/emission-calculator-uk`, results, and history. `usePermission` returns true immediately for the same helper, so organization permissions in the React context are skipped.

The FastAPI calculation routes do not read this list. A caller with a valid JWT and a membership can calculate even when the React route would redirect them to `/explore`.

**Recommendation:** delete the email allowlist and the sidebar email denylist before Noventra is given accounts. Replace them with membership plus module entitlements. Do not add another customer address to the list.

The generated Supabase client (`src/integrations/supabase/client.ts`) still defaults to the inactive Supabase URL and embeds a publishable anon key for that project. The service-role client falls back to a placeholder unless an env var is set. Admin screens still import `adminSupabase`. This audit does not print keys. **Recommendation:** stop shipping a service-role client in the browser, and do not point a service role at the EC2 database.

## What is sufficient, and what is untested

Sufficient as a design for one shared database:

- Organization id on the authoritative activity and assessment tables.
- Server-side resolution of the organization from membership.
- Queries that include that organization id.
- Private factor rows carrying `organization_id`, with approval refused across organizations.
- Public factors in `ref` with no organization id.

Not sufficient on its own:

- Row-level security, because it is off and the API role would bypass it.
- Roles, because viewers are not blocked from calculation writes.
- `user_type`, because it does not restrict APIs.
- Email allowlists, because they are frontend-only and name individuals.
- Legacy exports, dashboard leftovers, browser drafts, and bank-level company emissions, because they follow the user.
- The second physical `public.emission_*` tables, until it is confirmed that nothing writes them.

No cross-organization read was demonstrated, and none was attempted. The honest status is: the activity filter is the right control and it has not been executed as a test.
