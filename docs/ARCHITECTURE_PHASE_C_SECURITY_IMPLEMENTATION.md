# Phase C security implementation

Date: 3 December 2026. Branch `phase-c-enterprise-security` in the application repository and the backend repository. Phase A, Phase B, and Phase B.1 stay in place. This phase does not deploy, does not change production roles, does not enable production row-level security, does not change scientific formulas or emission factors, and does not start Phase D.

## Database

`0024_enterprise_rls.sql` creates `rethink_migrate` and `rethink_app`, the transaction-local organization and user functions, forced policies for tenant-owned rows, shared-factor read policies, and private-library policies. The design and the exceptions are in `docs/ENTERPRISE_DATABASE_SECURITY.md`.

`fastapi_app/db.py` applies those settings on transaction begin from the session, and `RESET`s them when a connection returns to the pool. Authentication sets the user id before membership resolution. Organization context is set only after an active membership is chosen. A missing or non-UUID organization matches no tenant rows.

`0025_company_emissions_ownership.sql` assigns only unambiguous company-emission rows. Ambiguous rows remain `review`.

The production sequence, backup, grant-before-enforcement order, role cutover, and rollback are in `docs/ENTERPRISE_PRODUCTION_MIGRATION_PLAN.md`.

## Application isolation

| Surface | Change |
| --- | --- |
| Company emissions | Reads and updates require `organization_id`. A user id no longer opens a bank row. Review rows stay hidden. |
| Calculator preferences | When `organization_id` exists, preferences are read and written for that organization only. The older user-only row is not copied in. |
| Boundary draft and Scope 1 screening | Browser keys include the active organization. An unassigned draft is not copied into the first organization that opens the screen. |
| Official totals | Verified stationary, mobile, refrigerant, electricity, heat, and Scope 3 selectors reject `activity_data`, `reportable: false`, client-supplied imports, preview results, market-based electricity, and purchased cooling. |
| Finance root | `POST /finance-emission` requires an organization and `pcaf_financed`. The engine output is unchanged and is marked `preview-not-reportable`. It is not stored. |
| New organizations | The database trigger and the organization API both start the profile at `enforced` with no grants. |
| Platform administration | Access-mode and grant calls require `actor` and a review note. Each change is stored in `platform_admin_events`. |
| Email allowlist | Still the production route control. `companyRouteAllowed` is the prepared module check. `VITE_ENTERPRISE_MODULE_GATE` is unset, so the allowlist remains in force. |

Application `organization_id` filters are still in the routers.

## Public emission copies

The API reads and writes `app.emission_activities` and `app.emission_assessments`. A search of the current API and SPA found no reader or writer of `public.emission_activities` or `public.emission_assessments`. Historical reconciliation still reads `public.company_emissions` and `public.emission_calculations`. The public emission copies are not deleted. `0024` revokes them from `rethink_app`.

## Out of scope

Noventra process calculators were not added. Purchased cooling and market-based electricity remain deferred. Use of Proceeds and securitization reportable saves remain disabled. Existing Scope 1, Scope 2, Scope 3, and financial calculation code was not edited.

## Phase D

**NO-GO.** Phase D replaces the email allowlist with grant-based navigation. The allowlist is still the production control, and existing customers do not yet have reviewed grants. This change set does not start that work and does not deploy.
