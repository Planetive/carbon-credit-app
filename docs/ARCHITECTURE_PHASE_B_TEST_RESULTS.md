# Phase B test results

Date: 2 December 2026. Commands were run from `carbon-credit-backend` unless noted. Pytest is the machine Python 3.14 installation (pytest 9.1.1). The backend virtualenv does not include pytest. No command pointed at the production database. Disposable Postgres refused any URL that is not local.

## Six failures reconciled

The Phase A summary said four failures. The runs had six: two backend unit failures, two frontend failures, and two disposable-Postgres failures. The summary had left the Postgres pair out. All six were contract drift. Formulas, `parity/cases.json`, and `reportingTotals.ts` were not changed to make them pass.

| # | Where | What was wrong | Result after the contract fix |
| --- | --- | --- | --- |
| 1 | `tests/test_scope3_stage4.py` | Test expected `success`. The engine returns `ok` / `save_allowed`. | Pass. Engine unchanged. |
| 2 | same test | `CATEGORY3_REQUIRED_DATASETS` length was asserted as at least 2. That line never ran in Phase A because the test failed first. The engine has one DESNZ 2026 dataset. | Pass. The test now names `desnz_ghg_conversion_factors_2026`. No dataset was added. |
| 3–4 | `tests/test_ssp_calc_phase6c2_postgres.py` | PUT body was the draft object. The API requires `financing_instance_id` and `draft`. | Pass. Formula unchanged. |
| 5 | `parity/parity.test.ts` waste case | SPA mirror multiplied mass by the factor and returned 5. The backend converts kilograms with `907.18474` and the fixture expects `5.511556554621939`. | Pass. Fixture unchanged. |
| 6 | `reportingBoundary.test.ts` | Test expected a complete inventory from a legacy waste row. Verified Scope 3 is required before the inventory is complete. | Pass. Implementation unchanged. |

## Backend unit tests

```text
python -m pytest tests -q --tb=line --ignore-glob=*postgres*
696 passed, 3302 warnings in 38.14s
```

This includes the Phase A file (8 tests) and `tests/test_phase_b_platform.py` (12 tests). It also includes stationary, mobile, refrigerant, electricity, heat, Scope 3, PCAF, Use of Proceeds, and securitization unit tests whose file names do not contain `postgres`. Warnings are the existing FastAPI and Pydantic deprecations.

Phase A expectations that changed inside that passing run:

- Viewer `POST /api/v1/emission-activities` returns 403.
- Admin `POST` with `pta_process_v1` returns 422 and stores nothing.
- An inactive membership resolves to no organization.

Cross-organization activity, assessment, and financed-emission checks still pass. A private factor stays hidden. `user_type` can still be self-edited to `financial_institution` and still cannot be set to an industry code.

## Disposable Postgres

```text
python -m pytest tests -q --tb=line -k postgres
56 passed, 696 deselected, 762 warnings in 154.76s
```

```text
python -m pytest tests/test_phase_b_postgres.py -q --tb=short
2 passed in 10.50s
```

The 56 include the two Phase B constraint tests and the two SSP tests that failed in Phase A. `tests/test_phase_b_postgres.py` creates stub `organizations`, `emission_assessments`, and `emission_activities` tables, applies `0021`, then applies `0022`. It checks:

- `0022` has no executable statement and `organization_modules` stays empty.
- Two primary industries are rejected. Industry code `utilities` is rejected. Customer type `bank` is rejected.
- A facility from another organization is rejected.
- An assessment from another organization is rejected.
- Two activities with quantity 10 and no idempotency key both insert.
- The same idempotency key cannot be inserted twice.

## Frontend

From `carbon-credit-app-main`:

```text
npm test -- --run parity/parity.test.ts src/features/emission-calculator/results/reportingBoundary.test.ts
Test Files  2 passed (2)
Tests       68 passed (68)
Duration    31.22s
```

The full frontend suite was not re-run. Phase A had 457 passed and these two files were the only frontend failures. Those two files now pass.

## What the Phase B tests cover

| Check | Where it passed |
| --- | --- |
| Cross-organization activity, assessment, and financed-emission access | Phase A unit tests |
| Inactive membership | Phase A unit test |
| Viewer write rejected; explicit `can_edit_activities` allows a viewer to import | Phase A and Phase B unit tests |
| Missing grant under `enforced` | Phase B unit test, 403 |
| Disabled grant does not open `/calc` | Phase B unit test, 403; an enabled stationary grant reaches validation 422 |
| Unregistered method and scientific method on the generic endpoint | Phase A and Phase B unit tests, 422 |
| Planned grant does not make PTA callable or reportable | Phase B unit test |
| Multi-industry organization, exactly one primary, `user_type` unread | Phase B unit test and Postgres |
| Cross-organization facility | Phase B unit test, 404; Postgres foreign key |
| Generic endpoint cannot patch or delete a scientific row | Phase B unit test, 422 |
| Public factor visible, private factor hidden | Phase A and Phase B unit tests |
| Existing calculator routes still return engine results | mobile and refrigerant API tests in the 696 |
| Two equal quantities insert twice; the same idempotency key replays one row and conflicts when the quantity changes | Phase B unit test, 201 / 200 / 409; Postgres unique index |
| Facilitated create in `enforced` mode needs `pcaf_facilitated` even when `pcaf_financed` is granted | Phase B unit test, 403 |

## CI

`.github/workflows/deploy.yml` still runs its existing offline allow-list. The Phase A and Phase B tests are not on that list. They were run locally, not against production.

## Residual risk

These remain outside Phase B and are not fixed by the passing tests:

- The email allowlist still grants the frontend full access for listed addresses. The API ignores it.
- `POST /facilitated-emission` on the application root is still unauthenticated.
- The mixed `/calc` router allows any one corporate grant to reach the whole router.
- `profiles.user_type` is still self-editable. It is not an entitlement.
- `company_emissions` bank rows, dashboard and export user scope, browser drafts, and the duplicate `public.emission_*` tables are unchanged.
- Row-level security is still off and the API role can still bypass it. Phase B did not change roles.
- Deploying this code before `0021` breaks activity queries, because the model selects `facility_id` and `idempotency_key`.

## Phase C

NO-GO. Do not deploy this code and do not start the non-bypass role or forced row-level security from this result. The migration order is in `docs/ARCHITECTURE_PHASE_B_IMPLEMENTATION.md`.
