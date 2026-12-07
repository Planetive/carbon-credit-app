# Phase C.1 verification

Date: 7 December 2026. Both repositories are on `phase-c-enterprise-security`. Nothing here was committed, pushed, or deployed. No command used the production database. Disposable Postgres refused any non-local URL. Pytest is the machine Python 3.14 installation (pytest 9.1.1).

Phase C.1 reviews the completed Phase C controls and hardens the gaps below. It does not change emission formulas or factors, does not grant modules to existing customers, and does not start Phase D.

## Confirmed findings

Phase C left these gaps. Each one was reproduced in design review of `0024_enterprise_rls.sql` and the application paths, then closed in this change set.

1. Membership writes were one policy. `membership_isolation` allowed a row when `user_id` was the current user or `organization_id` was the current organization. A viewer in the current organization could insert or promote memberships. A session that had only its user id set could insert that user into an organization they had not joined. Setting the organization setting to an organization they had not joined returned that organization's members.

2. Tenant policies matched `organization_id` to the session setting and did not also require an active membership. A forged organization setting exposed another organization's rows, including rows that are outside official reporting totals.

3. Platform administration trusted a shared admin key and a caller-supplied `actor` string. `platform_admin_events.actor` did not have to be an authenticated user.

4. Calculator drafts, the legacy entry loader, history rows, and the dashboard counts were still keyed or queried by user id. With an organization selected, a row stamped for another organization, or a row with no organization id, could still appear. Official totals already excluded unverified imports, previews, and deferred methods. The lists around those totals did not.

5. `ref.factor_library_audit` was outside the generic tenant loop, so it was readable without a membership check.

6. `rethink_rls_definer` was created with `BYPASSRLS` and no table privileges. A permission error inside a policy function aborts the statement even when another permissive policy would have allowed the row. `app.protect_new_organization()` also inserted `organization_profiles` as the invoker. `app.current_organization_id()` is `STABLE`, so it does not see a `set_config` performed inside the same statement's `AFTER INSERT` trigger. The profile insert then failed the row-level check.

7. An organizations policy that subqueried `user_organizations`, while the membership policy subqueried `organizations`, raised `infinite recursion detected in policy for relation "user_organizations"`.

8. `public.organization_invitations` is created in `0026`, after `0024` grants table privileges. Without an explicit grant, `rethink_app` received `permission denied for table organization_invitations`.

9. When SQLAlchemy `create_all` built `platform_admin_events` first, `0026`'s `CREATE TABLE IF NOT EXISTS` was skipped and `id` had no server default. Inserts then failed with a null `id`.

## Fixes

`db/migrations/0026_membership_admin_controls.sql` is prepared only. It inserts no platform administrators, no admin secret, and no module grants. It does not change `access_mode` on existing organizations. Apply it after `0024`. `0025` may be applied before or after it. Rollback is `0026_membership_admin_controls_rollback.sql`, and that script must run before `0024_enterprise_rls_rollback.sql`. The production rehearsal order is already recorded in `docs/ENTERPRISE_PRODUCTION_MIGRATION_PLAN.md`.

Membership is now four policies:

- Select: the caller's own rows, or the current organization when the caller is an active member.
- Insert: the organization creator may add their own first `admin` or `owner` row only while the organization has no memberships; an organization admin may add another user with role `admin`, `owner`, `user`, `editor`, or `viewer`; the invitee may add themselves only when a pending invitation grants that role.
- Update: an organization admin may change another member, and may not change their own role. The invitee may accept the invited role.
- Delete: an organization admin may remove another member, and may not remove themselves.

A trigger rejects changes to `user_id` or `organization_id` on a membership. Invitation updates by someone who is not an organization admin cannot change role, organization, email, permissions, token, or inviter.

Tenant policies, other than the profile, module, audit, and invitation policies, now require both the current organization and `app.is_active_member`. Forging the organization setting to an organization the user has not joined returns no tenant rows. `ref.factor_library_audit` is enabled and forced with the same membership predicate. Historical `public.emission_activities` and `public.emission_assessments` stay revoked and stay outside that assertion. Approved shared factor rows stay readable.

Organizations are visible to their creator and to `app.user_organization_ids()`. That function is `SECURITY DEFINER`, owned by `rethink_rls_definer`, so the organizations policy does not subquery `user_organizations` directly. Insert requires `created_by` to be the current user. Update and delete require `app.is_org_admin`.

`rethink_rls_definer` is `NOLOGIN`, not a superuser, and has `BYPASSRLS`. It is not a role `rethink_app` belongs to. It receives `SELECT` on tables in `public`, `app`, and `ref`, plus `INSERT` and `SELECT` on `organization_profiles`. `app.protect_new_organization()` is `SECURITY DEFINER` and owned by that role, so the enforced profile insert does not depend on the organization setting changing mid-statement. `rethink_app` is `LOGIN`, not a superuser, and does not bypass row-level security. The API must keep using `rethink_app`. It must not connect as the definer.

Platform administration now requires all of the following:

- `X-Admin-Key` matches `ADMIN_API_KEY` or `ADMIN_PASSWORD` with `secrets.compare_digest`.
- A bearer token for a signed-in user.
- That user's id is in `app.platform_administrators`. The runtime role cannot read that table. The check uses `app.current_user_is_platform_admin()`.
- The session setting `app.admin_proof` equals `app.platform_admin_secrets` for `admin_api_key`, and that secret is at least 16 characters. The application sets the proof to the server value only after the key matches and the user is registered. Pool check-in resets `app.admin_proof`.

There is no `app.platform_admin=on` setting. Module grants, `access_mode` changes, and audit inserts require `app.platform_admin_session()`. The stored `actor` is the authenticated user id. The optional caller-supplied `actor` field is ignored. Email is stored in the event detail. `platform_admin_events.id` defaults to `gen_random_uuid()`.

`public.organization_invitations` is granted `SELECT`, `INSERT`, `UPDATE`, and `DELETE` to `rethink_app`, then row-level security is enabled and forced. An organization admin can create a pending invitation. The invitee can read their own invitation and can mark it accepted. Accept inserts the membership while the invitation is still pending, then marks it accepted.

Browser isolation, with the module gate left off:

- `recordVisibleToActiveOrganization` hides a row whose organization id is missing or different while an organization is active. That includes rows outside official totals. With no organization active, the signed-in user's unscoped rows stay visible.
- Calculator draft keys use `tenantStorageKey`. An unassigned draft stays on the old key and is not copied into the first organization.
- The legacy activity loader, history loader, and dashboard emission and Scope 1 counts filter to the active organization on both the API path and the Supabase path.
- `VITE_ENTERPRISE_MODULE_GATE` stays unset. `companyRouteAllowed` then follows the existing email allowlist. The allowlist remains the production route control.

## Restricted-role rehearsal

`tests/test_phase_c1_postgres.py` builds the current API schema, applies `0021`, `0022`, `0023`, and `0024`, seeds synthetic organizations, applies `0025`, then applies `0026`. The database name is `rethink_phase_c1`. Queries under test use `rethink_app`. The owner inserts the synthetic administrator and the test secret. The migration does not. The last test applies the `0026` rollback and must stay last.

On `rethink_app` that file showed:

- `rethink_app` is login, not superuser, and does not bypass row-level security. `rethink_rls_definer` is not login, not superuser, and does bypass row-level security. `rethink_app` is not a member of the definer role.
- Every `uuid` `organization_id` table in `app`, `public`, and `ref` has row-level security, except the historical `public.emission_activities` and `public.emission_assessments` copies.
- After `0025`, organization A has two assigned company-emission rows. The bank row whose user has two memberships stays `review` with a null organization id.
- `rethink_app` cannot read `app.platform_administrators`.
- A viewer cannot change their own role to `admin`. A viewer cannot insert themselves as admin of another organization. With the other organization's setting, they see no activities and no other members. With their own organization, they see their one activity. A viewer cannot insert `organization_modules`.
- A registered administrator, with the server proof and the organization set, can insert an audit row whose actor is that user id.
- The next pooled session sees no activities until the organization is bound again. An insert followed by rollback leaves the prior count unchanged.
- Signup, organization creation, and sign-in work on the restricted role. A new organization is enforced and has no grants, so `POST /api/v1/calc/uk/refrigerant` is forbidden until a registered administrator grants `corporate_refrigerants`. The same existing multiply then returns `emissions_kg` of `6.0`. The stored audit actor is the administrator's user id. A caller-supplied actor name is not stored.
- Granting `corporate_legacy_import` allows an `activity_data` save. That row is outside official totals. The invited employee in the same organization can read it. The employee cannot create an invitation. A user in another organization receives an empty activity list, and switching into the first organization is forbidden.
- The `0026` rollback removes `app.is_active_member(uuid)`, leaves `company_emissions.organization_id` in place, leaves `app.emission_activities` in place, and restores a Phase C `tenant_isolation` policy.

## Test results

Backend unit, from `carbon-credit-backend`. This run shared the machine with the disposable Postgres suite, so the duration is longer than the Phase C run. The count is unchanged because the platform-admin unit test was updated in place.

```text
python -m pytest tests -q --tb=line --ignore-glob=*postgres*
702 passed, 4169 warnings in 329.88s
```

Disposable PostgreSQL. This includes the previous disposable suite, `tests/test_phase_c_postgres.py`, and the three Phase C.1 tests.

```text
python -m pytest tests -q --tb=line -k postgres
62 passed, 702 deselected, 856 warnings in 695.94s
```

Frontend, from `carbon-credit-app-main`, rerun after the backend suites finished:

```text
npm test
Test Files  54 passed (54)
Tests       465 passed (465)
Duration    10.98s
```

A first frontend run, started at the same time as both backend suites, reported `6 failed | 459 passed` in 54 files. All six failures were the 5000ms test timeout while imports were waiting on the machine (`import 585.19s`). The isolated rerun above is the recorded result. The two new assertions are in `src/utils/browserTenant.test.ts`.

The CI isolated-postgres job lists `tests/test_phase_b_postgres.py`, `tests/test_phase_c_postgres.py`, and `tests/test_phase_c1_postgres.py` as separate commands. That workflow was not executed, because this branch was not pushed.

Browser verification of the draft-key screens was not done. The storage-key and visibility helper is covered by the frontend unit test. The module gate stayed unset.

## Remaining limitations

- Production still uses the current role. These policies have not been enabled there. No customer grant was written.
- `public.users` is enabled and not forced, so login through `app.lookup_user_by_email` still works. `rethink_app` can read and update only its own user row.
- An organization with no profile remains legacy until a registered platform administrator writes an enforced profile. New organization inserts still start enforced, with no grants.
- Company-emission rows in `review` stay hidden until a person assigns them.
- Historical calculator rows that have no `organization_id` stay hidden once an organization is selected. They are not copied into that organization. They need a reviewed ownership assignment before they reappear.
- ESG topic drafts stay in browser-global storage. They are not emission records. The Supabase portfolio path remains user-scoped. The API portfolio path is organization-scoped.
- A person who has the `rethink_app` database password, the admin secret, and a registered administrator's user id can set the session values and pass `app.platform_admin_session()`. The HTTP routes also require that user's token. The secret table and the administrator table are revoked from `rethink_app`.
- `0025` is forward-only. A bad company-emission assignment is recovered from backup.
- `0026` rollback of `ref.factor_library_audit` assumes that table exists. The disposable schema creates it. A database without that table needs that statement skipped.
- Use of Proceeds and securitization reportable saves stay off while their environment variables are unset. Purchased cooling and market-based electricity stay deferred.
- The email allowlist remains the production navigation control.

## Recommendation

**GO** for local Phase D development in isolation. Use synthetic organizations and reviewed synthetic grants. Leave the email allowlist in place. Leave `VITE_ENTERPRISE_MODULE_GATE` unset.

**NO-GO** for production deployment, production role changes, production row-level security, production grants, and removing the email allowlist.

Phase D was not started.
