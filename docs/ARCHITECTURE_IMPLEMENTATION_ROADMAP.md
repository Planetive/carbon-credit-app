# Architecture implementation roadmap

Date: 2 December 2026. Phase A is documentation and the isolated tests in `tests/test_phase_a_tenant_isolation.py`. Later phases are not started.

Noventra calculators, purchased cooling, and market-based electricity are outside this roadmap until the gates below exist. Financial and corporate engines stay as they are while the gates are added.

## What can be reused without rewriting

- Stationary, mobile, refrigerant, electricity, and purchased heat engines, including their formula ids and golden tests.
- Scope 3 engines and the fingerprint save in `ghg_calc/scope3_records.py`.
- PCAF, facilitated emissions, Use of Proceeds, and securitization modules and tables.
- `require_org_context` and the organization filters on activities, assessments, financed emissions, and factor review.
- `ref` factors and `ref.factor_library_entries.organization_id`.
- Membership, invitations, and `org_permissions.py`, extended rather than replaced.
- `app.emission_activities` as the only inventory table for new methods.
- The disposable Postgres harness in `tests/pg_isolated.py` for future policy tests.
- The React calculator and portfolio screens, with navigation changed to read grants later.

## Migration strategy

Each phase is additive. Old routes keep their paths. New checks are introduced behind the existing routers, not by a parallel API.

1. Add tables and code that nothing reads yet.
2. Teach read paths to use them, still allowing current organizations through an explicit reviewed grant list.
3. Teach write paths to require the grant.
4. Remove the email allowlist only after the grant list covers the people who can already open the app.
5. Move Python files only when a router is already open for that change, and leave a re-export.

No phase copies an industry into its own database. No phase rewrites a formula to fit the folder move.

`profiles.user_type` is not a source for `INSERT INTO organization_modules`. If current financial-institution customers need PCAF on day one of enforcement, an operator lists those organization ids in a reviewed change. A profile flag is not that list.

## Phases

### Phase A — this document set

**Done when:** the five Phase A documents exist, the eight isolation tests pass, and production schema and formulas are untouched.

That is the state after 2 December 2026, except the Postgres integration suite result recorded in `docs/ARCHITECTURE_PHASE_A_REGRESSION_RESULTS.md`.

### Phase B — tenancy configuration, no new calculators

Build the organization profile, industries, module registry in code, and `organization_modules`. Seed the registry with the methods that already exist. Do not grant rows automatically.

Enforce, in order:

1. Inactive memberships no longer resolve.
2. New activity methods must be in the registry. `pta_process_v1` is absent, so the generic endpoint rejects it.
3. Viewer cannot create or update activities. Admin still can.
4. PCAF, facilitated emissions, Use of Proceeds, and securitization routes require their module grant.

Before step 4, load a reviewed grant list for organizations that already use those products. Do not derive it from `user_type`.

Acceptance:

- The Phase A isolation tests still pass.
- A synthetic organization with no PCAF grant receives 403 on financed emissions.
- A synthetic organization on the reviewed list still completes the current PCAF, Use of Proceeds, and securitization tests.
- A viewer receives 403 on `POST /emission-activities`.
- An inactive membership receives 403.
- No formula golden value changes.
- No production migration has been applied until this has passed on the disposable database.

### Phase C — least-privilege database role

Add `rethink_app` and forced row-level security using the design in the security baseline. Apply it first on the disposable Postgres. Point the API at that role only in a non-production environment.

Acceptance:

- A connection without `app.current_organization_id` sees no tenant rows.
- A transaction for organization A cannot read organization B after commit and reuse of the pooled connection.
- Shared `ref.factor_rows` remain readable.
- Private library rows remain hidden.
- The application filters still run.
- Production keeps the current role until this acceptance passes.

### Phase D — workspace

Store onboarding answers and drive navigation from grants plus permissions. Remove the email allowlist and the sidebar email exception in the same release as the grant-based navigation, after the people who use the app today are on the reviewed list.

Acceptance:

- Two synthetic users in one organization see the same modules, minus the viewer’s write actions.
- A questionnaire answer for an unbuilt calculator shows “Not available yet” and the API still returns 403.
- Switching organization does not show the previous organization’s browser draft.
- Dashboard and export read `app.emission_activities` for the current organization only.

### Phase E — industrial methods

Only after Phase B. This is the Noventra calculation work in `docs/NOVENTRA_PROPOSED_IMPLEMENTATION_PLAN.md`: metric units in front of the existing stationary engine, one verified electricity factor when the client supplies the basis, purchased steam only if they buy it, then new methods on `app.emission_activities`. Purchased cooling and market-based electricity remain out.

Acceptance is the Noventra plan plus the duplicate-accounting tests already listed in `docs/NOVENTRA_ARCHITECTURE_INTEGRATION_PLAN.md`.

## Priority order

| Order | Change | Why first |
| --- | --- | --- |
| 1 | Keep the new isolation tests, and add them to a job that does not touch production | The baseline is otherwise local only |
| 2 | Stop resolving inactive memberships | Confirmed gap, small change, no schema |
| 3 | Reject unregistered methods and viewer writes on the generic activity endpoint | Confirmed gap that would accept a future PTA payload |
| 4 | Registry and grants, with a hand-reviewed list for current customers | Stops `user_type` from acting as a licence |
| 5 | Enforce grants on PCAF and related routes | Protects financial products when chemical tenants arrive |
| 6 | Replace the email allowlist | Unblocks real onboarding without naming people in source |
| 7 | Organization-scoped dashboard, export, and company emissions | Closes the user-scoped leftovers |
| 8 | `rethink_app` and forced row-level security on a disposable database, then production | Closes the bypass-role gap |
| 9 | Onboarding questionnaire | Depends on the registry and grants |
| 10 | Folder moves with re-exports | Do this while touching a router, not as a separate rewrite |
| 11 | Industrial calculators | After the gates exist |

## Phase B recommendation

**GO for Phase B as specified above: configuration and authorization only.**

**NO-GO for Noventra calculators, production row-level security, automatic module grants, and removing the email allowlist until the Phase B acceptance list has passed.**

Phase B should start only when someone explicitly asks for it. This roadmap does not start it.
