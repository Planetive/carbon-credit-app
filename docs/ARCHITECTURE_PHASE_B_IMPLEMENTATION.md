# Phase B implementation

Date: 2 December 2026. Phase A remains the security baseline. This phase adds the modular platform foundation in the backend. It does not deploy, does not apply SQL to production, does not change formulas, and does not start Phase C.

## Regression reconciliation

The Phase A executive summary said four failures. The runs showed six. The summary counted two backend unit failures and two frontend failures, and left out two disposable-Postgres failures in `tests/test_ssp_calc_phase6c2_postgres.py`.

All six were contract drift. No expected scientific result was edited to force a pass.

| Failure | Resolution |
| --- | --- |
| `tests/test_scope3_stage4.py` expected `success` | The engine returns `ok`, `save_allowed`, and `status`. The test now asserts that contract. The Category 3 engine was not changed. |
| The same test expected at least two required datasets | The engine publishes one DESNZ 2026 dataset. The earlier assertion never ran because the test failed first on `success`. The test now names that one dataset code. No dataset was added. |
| Two SSP Postgres tests sent the draft object as the PUT body | The contract is `financing_instance_id` plus `draft`. The tests now use that envelope. The SSP formula was not changed. |
| Waste parity expected `5.511556554621939` and the SPA mirror returned `5` | The SPA mirror now applies the same kilogram-to-short-ton conversion the backend uses (`907.18474`). The fixture in `parity/cases.json` was not changed. |
| Reporting boundary expected a complete inventory from a legacy waste row | `buildReportingTotals` keeps the inventory partial unless verified Scope 3 is present. The test now expects that partial result. `reportingTotals.ts` was not changed. |

## Package boundaries

New platform code is under `fastapi_app/platform/`. Existing calculation modules stay where they are. Imports and route paths are unchanged.

| Package | Responsibility | May import | Must not import |
| --- | --- | --- | --- |
| `platform.modules` | Registry of codes, status, methods, industries | nothing in the app | routers, engines, tenancy models |
| `platform.tenancy` | Organization profile, industries, grants, facilities | SQLAlchemy base | engines, routers |
| `platform.access.membership` | Active-membership predicate | nothing in the app | auth, routers, engines |
| `platform.access.authorization` | Role, grant, method, and facility checks | tenancy, registry, auth models | routers, engines |
| `platform.access.gates` | FastAPI dependencies | authorization and `routers.deps.require_org_context` | calculation engines |
| `platform.access.capabilities` | Typed workspace projection | registry, tenancy, authorization | routers |
| Existing routers | Current HTTP contracts | gates and authorization | each other's engines through the platform package |

`auth_org` imports `membership_is_active` from `platform.access.membership`. It does not import `authorization`, so the organization context and the gate do not form a cycle. Engines do not import `platform`.

## Organization configuration

Migration `db/migrations/0021_organization_platform.sql` is prepared and was applied only to disposable local Postgres. It creates:

- `public.organization_profiles` — customer type, access mode (`legacy` or `enforced`), countries, and configuration JSON. Default access mode is `legacy`.
- `public.organization_industries` — many industries per organization, with a partial unique index so only one row can be primary.
- `public.organization_modules` — explicit grants. No check constraint on the code. The registry is the validator. The migration inserts nothing.
- `public.facilities` — many facilities per organization.
- Nullable `facility_id` and `idempotency_key` on `app.emission_activities`.
- Unique `(id, organization_id)` on facilities and on `app.emission_assessments`, then composite foreign keys so an activity cannot point at another organization's facility or assessment.

Industry codes, customer types, and access modes are checked in the database. Existing organizations stay valid because they have no profile row. No industry or grant is inferred from `profiles.user_type`.

`db/migrations/0022_reviewed_entitlements_TEMPLATE.sql` is comments only. Applying it grants nothing. It tells an operator to name an organization, write a review note, and only then insert grants. It says not to infer PCAF from `user_type`, and not to set `enforced` until those grants exist.

## Registry and workspace API

The registry is documented in `docs/ORGANIZATION_MODULE_REGISTRY.md`. Existing calculators are registered with their current method ids. Formulas are not copied into the registry and were not edited.

| Method | Path | Who |
| --- | --- | --- |
| GET | `/api/v1/modules` | Member with `can_view`. Same payload as capabilities. |
| GET | `/api/v1/workspace/capabilities` | Member with `can_view`. |
| GET | `/api/v1/organization/profile` | Member with `can_view`. Missing profile returns `access_mode = legacy` and a null customer type. |
| PUT | `/api/v1/organization/profile` | Admin or owner. Body is `customer_type`, `access_mode`, `countries`, `configuration`. It does not read or write `user_type`. |
| PUT | `/api/v1/organization/industries` | Admin or owner. Replaces the set. Exactly one primary. Unknown codes are rejected. |
| GET | `/api/v1/facilities` | Member with `can_view`. |
| POST | `/api/v1/facilities` | Member with `can_edit_activities`. |
| PATCH | `/api/v1/facilities/{facility_id}` | Member with `can_edit_activities`, and only a facility in the current organization. |

There is no self-service grant API. Grants stay in the reviewed SQL template.

Capability fields that matter for a future frontend:

- `status`: `active`, `preview`, `planned`, or `deferred`
- `entitled` and `callable`: true only for an available active module
- `grant_present`: a grant row exists, including a grant that cannot activate a planned module
- `methods[].reportable` and `methods[].generic_write`: copied from the registry, not from the grant

## Authorization

These checks run on the server:

- Inactive memberships are ignored by `resolve_org_for_user`. A user whose only membership is inactive resolves to no organization. Switching into an inactive membership returns 403.
- Admin and owner pass action checks. A viewer does not calculate or edit unless that membership's `permissions` JSON sets the action key.
- `legacy` keeps every active module available. `enforced` requires an enabled grant for the module code.
- Preview, planned, and deferred modules return 403 on the module gate.
- The generic activity endpoint rejects unknown methods and any method that is not `generic_write`. Scientific methods stay on their calculation services.
- A client `emissions_tco2e` on a reportable method is rejected. On `activity_data` it is stored with the unverified stamp above.
- Facility ids are resolved inside the caller's organization before insert.

Router gates, all using the same `require_org_context` dependency the tests override:

| Router | Gate |
| --- | --- |
| `/calc` and the extended `/calc` router | any one of the corporate calculation modules, including legacy import |
| `/calc/scope3` | `corporate_scope3` |
| `/financed-emissions` | `pcaf_financed` |
| facilitated create and facilitated calc-kind updates | `pcaf_facilitated` as well |
| `/uop`, `/uop/drafts`, `/uop/overlap-reviews` | `pcaf_uop` |
| `/ssp` and `/ssp/drafts` | `pcaf_securitization` |

The mixed `/calc` gate is intentionally broad: one corporate grant admits the whole mixed router. The individual calculation services still execute their own formulas. A tighter per-route gate can wait until the frontend asks for a single module at a time.

`POST /facilitated-emission` on the application root is unchanged. It is still unauthenticated. Adding a gate there would change current production access.

If `organization_profiles` is absent, the gate treats the organization as `legacy` instead of failing the request. That keeps current calculators working on databases that have not applied `0021`. Admin and owner checks do not query `user_organizations.permissions`. The permissions column is loaded only for other roles, and it is deferred so membership resolution does not require the column in older disposable schemas. Production already has the column.

## Idempotency and history

`POST /api/v1/emission-activities` accepts an optional `idempotency_key`. The database unique index is `(organization_id, idempotency_key)` where the key is not null.

- The same key and the same assessment, method, category, quantity, and unit return the stored row with HTTP 200.
- The same key with a different one of those fields returns 409.
- Two requests with the same quantity and no key both insert.
- Quantity equality is not a duplicate rule.

Formula version, factor provenance, and historical `emissions_tco2e` on existing rows are untouched. The generic endpoint cannot patch or delete a scientific method. Those rows remain on the calculation services that wrote them.

## What this phase does not do

- No production migration, grant backfill, role change, or row-level security change.
- The email allowlist stays.
- No onboarding UI and no dashboard redesign.
- No Noventra calculators and no new emission factors.
- Purchased cooling and market-based electricity stay deferred.
- Scope 1, Scope 2, Scope 3, PCAF, facilitated emissions, Use of Proceeds, and securitization formulas stay as they are.

## Production migration, when a later review approves it

1. Apply `0021_organization_platform.sql` on a copy first. Confirm composite foreign keys against real activities. A facility or assessment whose organization does not match the activity will fail the migration and must be repaired by hand.
2. Deploy the Phase B code only after `0021` is on that database. The activity model now selects `facility_id` and `idempotency_key`. Deploying the code first will break activity reads and writes.
3. Leave every organization in `legacy`. Do not run `0022` as a script.
4. For each customer, write the commented grant by hand with a real organization id and a review note. Do not derive the grant from `user_type`.
5. Set `access_mode` to `enforced` only after that organization's grants are in place.
6. Phase C, the non-bypass database role and forced row-level security, stays a separate decision after this sequence.

## Phase C recommendation

NO-GO for implementing Phase C from this phase. NO-GO for production deploy. The platform foundation and its isolated tests are in place. Phase C starts only when a later request says so, and only after the migration order above is accepted.
