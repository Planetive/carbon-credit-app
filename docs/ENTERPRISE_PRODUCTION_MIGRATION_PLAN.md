# Enterprise production migration plan

Date: 3 December 2026. This is a reviewed sequence. It has not been executed. No production database, role, backup, or deployment was touched while preparing it.

The runtime role in this plan is `rethink_app`: `LOGIN`, `NOSUPERUSER`, `NOBYPASSRLS`, `NOCREATEDB`, `NOCREATEROLE`. `rethink_migrate` is `NOLOGIN` until an operator uses it for a release. The API password is set out of band. It is not stored in the migration files.

## Current production posture

Existing organizations have no `organization_profiles` row, so the application still treats them as legacy. Row-level security is off, and the API role can bypass it. Application `organization_id` filters remain in place and stay in place after this plan.

Do not flip those organizations to enforced access, and do not grant modules, inside a schema migration. Grants are explicit reviewed rows. Enforcement starts only after those rows exist.

## Preflight

1. Take a full backup of the production database and confirm the backup can be restored onto a disposable server.
2. Record the API role attributes: superuser, `BYPASSRLS`, and table ownership.
3. Confirm `0021` and `0023` have not already been applied. Stop if `organization_profiles` or `industry_catalog` already exists and the row counts are not the ones expected from a fresh apply.
4. Count `public.company_emissions` rows whose `organization_id` is null. That count is the ownership-review queue.
5. List `public.emission_activities` and `public.emission_assessments` if they exist. Record row counts. Do not delete them.
6. Run this plan first on a restored copy. The acceptance queries below must pass on that copy before production.

## Apply order

1. Apply `db/migrations/0021_organization_platform.sql`.
2. Apply `db/migrations/0022_reviewed_entitlements_TEMPLATE.sql`. It contains comments only and inserts no grants.
3. Apply `db/migrations/0023_industry_catalog.sql`.
4. Apply `db/migrations/0024_enterprise_rls.sql`. This adds the roles, the tenant setting functions, the new-organization trigger, `company_emissions.organization_id`, `platform_admin_events`, and forced policies. It does not set a password and does not change existing access modes.
5. Apply `db/migrations/0025_company_emissions_ownership.sql` on the restored copy. Assignments happen only when a counterparty has one organization, or a bank row belongs to a user with exactly one active membership. Every other null `organization_id` stays `ownership_status = review`.
6. Apply `db/migrations/0026_membership_admin_controls.sql` on the restored copy. It tightens membership changes, requires an active membership for tenant rows, and creates the empty platform-administrator register. It does not insert administrators, secrets, or module grants.
7. Review the `review` rows. Assign them by a separate approved statement. Do not guess.
8. Register platform administrators and the admin secret out of band. The migration does not do this.

## Grants before enforcement

For each existing production organization:

1. A platform administrator calls `PUT /api/v1/platform/organizations/{id}/access` only when that organization is ready to leave legacy mode. The body includes `access_mode`, `actor`, a review note of at least 8 characters, and `customer_type` if the profile does not exist yet.
2. The same administrator calls `PUT /api/v1/platform/organizations/{id}/modules/{module_code}` once per approved module. One module per call. Each call records actor, time, and review note in `platform_admin_events`.
3. Set `access_mode` to `enforced` only after the approved grants are stored. An organization with no grants in enforced mode cannot calculate. That is a loss of access, so the grant writes come first.
4. Leave every organization that has not been reviewed on legacy. The migration does not do this flip.

New organizations are different. The insert trigger and `POST /api/v1/organizations` create an enforced profile and no grants. A new customer does not inherit legacy access. Their grants are still written one module at a time before anyone expects the calculators to open.

## Application and role cutover

Schema first, then the application, then the role switch.

1. Deploy the Phase C application while the API still uses the current database role. That role bypasses row-level security, so the new policies do not change what it can see. The application begins sending `set_config(..., true)` for the user id and the organization id.
2. Confirm a request with a valid membership still reads and writes its own rows, and that calculator results are unchanged.
3. Set the `rethink_app` password out of band.
4. Point a non-production deployment at `rethink_app` and repeat the acceptance checks.
5. Change the production API connection to `rethink_app` only after that rehearsal. Do not grant `rethink_app` ownership, superuser, or `BYPASSRLS`.
6. Keep `UOP_REPORTABLE_SAVE_ENABLED` and `SSP_REPORTABLE_SAVE_ENABLED` unset.

`public.users` has row-level security enabled and not forced. The login function is owned by the migration role and reads one user by email. `rethink_app` can read only the user id in the transaction. Forcing row-level security on `public.users` would make that login function return nothing. Do not force it.

## Acceptance on the restored copy

Run these as `rethink_app`, not as the owner.

- With `app.current_organization_id` unset or set to a non-UUID, `app.emission_activities` returns no rows.
- With organization A set, organization B’s activity, facility, and company-emission rows are absent.
- After commit, the next checkout of the same pooled connection sees no rows until the application sets the organization again.
- `ref.factor_rows` and an approved library row with a null organization are visible. A private library row for organization A is hidden from organization B.
- `rethink_app` receives a permission error on `public.emission_activities` and `public.emission_assessments`.
- `rethink_app` cannot insert into `ref.factor_rows`.
- A new organization insert creates an enforced profile and no module grant.
- An inactive membership is still ignored by `resolve_org_for_user`.

## Rollback

On the restored copy, prove this before production.

1. Point the API back at the previous role.
2. Apply `db/migrations/0026_membership_admin_controls_rollback.sql` before the Phase C rollback. It restores the Phase C policies and drops the membership functions. It keeps the administrator register and the admin-secret table.
3. Apply `db/migrations/0024_enterprise_rls_rollback.sql`. It drops the Phase C policies, disables row-level security, drops the new-organization trigger, and drops the tenant functions. It keeps `company_emissions.organization_id` and `platform_admin_events`.
4. If `0023` must also come off, remove any industry code outside the original seven, then apply `0023_industry_catalog_rollback.sql` and `0021_organization_platform_rollback.sql`.
5. `0025` assignments are not reversed automatically. Restoring the backup is the recovery for a bad assignment. The `review` flag is the stop for rows that were not safe to assign.
6. Confirm `app.emission_activities` and `quantity` still exist, a known calculator result is unchanged, and the previous role can read the organization it could read before the rehearsal.

## What this plan does not do

It does not deploy. It does not enable row-level security on the live database. It does not change the live role. It does not delete historical tables. It does not grant modules. It does not start Phase D.
