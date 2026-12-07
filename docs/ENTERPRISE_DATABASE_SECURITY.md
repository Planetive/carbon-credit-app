# Enterprise database security

Date: 3 December 2026. The controls in `db/migrations/0024_enterprise_rls.sql` and `0025_company_emissions_ownership.sql` were applied only to disposable PostgreSQL. Production roles and row-level security are unchanged.

## Roles

| Role | Attributes | Use |
| --- | --- | --- |
| `rethink_migrate` | `NOLOGIN`, `NOSUPERUSER`, `NOBYPASSRLS`, `NOCREATEDB`, `NOCREATEROLE` | Reserved for reviewed releases. The API does not connect as this role. |
| `rethink_app` | `LOGIN`, `NOSUPERUSER`, `NOBYPASSRLS`, `NOCREATEDB`, `NOCREATEROLE` | Runtime role. Password is set outside the migration. |

`rethink_app` receives `USAGE` on `app`, `public`, and `ref`, and `SELECT`, `INSERT`, `UPDATE`, and `DELETE` on the tenant tables. It does not receive `TRUNCATE` or ownership. Shared `ref.factor_datasets` and `ref.factor_rows` are `SELECT` only. `public.emission_activities` and `public.emission_assessments`, when those copies exist, have their grants revoked from `rethink_app`.

## Transaction-local context

The application sets three custom variables with `set_config(..., true)`, so they end at commit:

- `app.current_user_id` is set from the authenticated token before membership is resolved.
- `app.current_organization_id` is set only after an active membership is chosen.
- `app.auth_bootstrap` is set only while a new account row is inserted.

`app.current_organization_id()` and `app.current_user_id()` return null when the value is missing or is not a UUID. Policies compare with `(SELECT app.current_organization_id())`, so a missing or invalid context matches no rows.

On connection check-in the pool runs `RESET` for those settings. A later transaction on the same connection does not keep the previous organization.

Application queries still filter by `organization_id`. Row-level security is the second layer.

## Policies

Tenant tables that have `organization_id` use one `FOR ALL` policy for `rethink_app`: the row organization must equal the transaction organization, for both reads and writes. Row-level security is enabled and forced, so a table owner that is not a superuser and does not have `BYPASSRLS` is also subject to the policy.

Exceptions:

| Table | Rule |
| --- | --- |
| `public.user_organizations` | A user can see and write a membership for their own user id, or for the organization in the transaction. |
| `public.organizations` | Visible when it is the current organization or one of the current user's memberships. Insert requires the current organization or `created_by` equal to the current user. |
| `public.profiles` | `user_id` equals the current user. Forced. |
| `public.users` | Enabled, not forced. `rethink_app` reads and updates only its current user id and can insert only with `app.auth_bootstrap` set. The login function owner can still read one row by email. Forcing this table would make that function return nothing. |
| `ref.factor_datasets`, `ref.factor_rows` | `SELECT` for every tenant. No write policy. |
| `ref.factor_library_entries` | `SELECT` of an approved row with a null organization, or any row for the current organization. Writes require the row organization to equal the current organization, so a tenant cannot publish a global factor. |

Login uses `app.lookup_user_by_email`. That function is `SECURITY DEFINER`, locked to `pg_catalog, public`, and executable by `rethink_app` only after `PUBLIC` is revoked. It returns one user. Membership resolution then runs with the user id set and the organization id still empty.

## New organizations

`organizations_protect_new` runs after every insert into `public.organizations`. It writes an `organization_profiles` row with `access_mode = enforced`, `customer_type = corporate_operator`, and no module grants, unless a profile already exists. `POST /api/v1/organizations` uses the same enforced profile when the trigger has not created one. An alternative insert path cannot leave a new organization on implicit legacy access.

Existing organizations are not updated by the trigger.

## Company emissions

`public.company_emissions.organization_id` is nullable. `0024` marks rows that have no organization as `ownership_status = review` and does not assign them.

`0025` assigns two deterministic cases:

- A row with a counterparty takes that counterparty's organization.
- A bank row with no counterparty is assigned only when its user has exactly one active membership.

Any other row stays `review` with a null organization. The customer API and the row-level policy both hide it. A person reviews it before it belongs to an organization.

## Historical public emission copies

No current API model writes `public.emission_activities` or `public.emission_assessments`. The API models use `app.emission_activities` and `app.emission_assessments`. Historical reconciliation reads `public.company_emissions` and `public.emission_calculations`. The public emission copies are not dropped. `rethink_app` is revoked from them so it cannot become a second reader or writer.

## Administrative record

`public.platform_admin_events` stores the organization, actor name, action, review note, detail, and timestamp. Access-mode changes and module grants require an actor of at least 3 characters and a review note of at least 8 characters. The admin key authenticates the caller. The actor is the name recorded in the event. The key is not stored.

## What is still off

Use of Proceeds and securitization reportable saves stay off unless their environment variables are set. Leave them unset. Preview calculations and `activity_data` imports are not official reporting methods. Market-based electricity and purchased cooling stay deferred.
