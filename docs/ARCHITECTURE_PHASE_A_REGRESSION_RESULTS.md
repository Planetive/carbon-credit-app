# Phase A regression results

Date: 2 December 2026. No application formula, factor, or production record was changed. The only code added for this phase is `tests/test_phase_a_tenant_isolation.py`.

Failures below are existing contract drift. They fail without that new file being involved. None of them are in the deploy workflow’s offline allow-list, so the current CI check job would not see them.

Playwright end-to-end specs under `e2e/` were not run. They need a running application and were not part of an isolated unit or disposable-database command.

## Commands

| Suite | Command | Working directory | Result |
| --- | --- | --- | --- |
| New tenant isolation | `python -m pytest tests/test_phase_a_tenant_isolation.py -q --tb=short` | `carbon-credit-backend` | **8 passed**, 247 warnings, 17.86s |
| Backend unit and API tests, excluding disposable Postgres | `python -m pytest tests -q --tb=line --ignore-glob=*postgres*` | `carbon-credit-backend` | **682 passed, 2 failed**, 2533 warnings, 96.64s |
| Disposable Postgres integration | `python -m pytest tests -q --tb=line -k postgres` | `carbon-credit-backend` | **52 passed, 2 failed**, 684 deselected, 743 warnings, 129.71s |
| Frontend | `npm test` (`vitest run` 4.1.10) | `carbon-credit-app-main` | **457 passed, 2 failed**, 51 files, 20.09s |

Pytest was the machine Python 3.14 (`pytest` 9.1.1). The backend `.venv` does not have pytest installed, so CI’s `pip install pytest` path was not the interpreter used here. That is an environment difference, not a product failure.

The Postgres command uses `tests/pg_isolated.py`, which refuses a non-local database URL. It started a local disposable instance. It did not migrate production. “Database connection initialized successfully” during setup is the Supabase client constructor in `fastapi_app/database.py`. That line does not run a query.

## Backend failures

Both are in `tests/test_scope3_stage4.py`. The tests call `calculate_category3_fuel_energy` and expect a dict with `success`. The function now returns `ok`, `save_allowed`, and `status` from `_fail` (`fastapi_app/ghg_calc/scope3_category3.py`). `method` is ignored (`_ = client_emissions, client_factor, method`). The tests were not updated when Category 3 Activities A, B, and C replaced that older refusal shape.

| Test | Failure |
| --- | --- |
| `test_category3_always_refuses_manual_and_missing_datasets` | `KeyError: 'success'` |
| `test_category3_does_not_accept_scope1_or_scope2_reuse_kwargs` | `KeyError: 'success'` |

This phase did not change `scope3_category3.py`. The scientific behaviour of Activities A, B, and C was not re-judged. The tests no longer match the function they call.

## Disposable Postgres failures

Both are in `tests/test_ssp_calc_phase6c2_postgres.py`. The API returned 422 because `financing_instance_id` was missing. The JSON sent `financingInstanceId`. Other SSP and Use of Proceeds Postgres tests passed, including reportable saves and draft guards.

| Test | Failure |
| --- | --- |
| `test_draft_save_reload_calculate_jwt` | 422, expected 200 or 201 |
| `test_stale_draft_and_unsupported_structure` | 422, expected 200 or 201 |

This is a camelCase body against a snake_case schema. It is not a production data change and not a formula change. Securitization calculation tests outside this file passed.

A passlib warning appeared while those tests loaded: `bcrypt` has no `__about__`. Password checks still exist in `auth_security.py`. This run did not treat that warning as a failed test.

## Frontend failures

| Test | Failure | Why it is pre-existing |
| --- | --- | --- |
| `parity/parity.test.ts` `waste waste_explicit` | `spaWaste` result was not the fixture’s `expected_emissions_kg` (`false` instead of `true`) | Waste parity fixture drift. This phase did not edit waste math |
| `reportingBoundary.test.ts` “can form a complete year only when every scope is explicitly assigned” | `buildReportingTotals` returned `partial`, the test expects `complete` | The fixture assigns legacy Scope 3 and does not set `scope3Verified`. `reportingTotals.ts` keeps the inventory partial unless verified Scope 3 is present |

`dashboardEmissions.test.ts` is in the 49 passing files. Those tests do not send two organization ids, so they are not the cross-tenant dashboard proof.

## What the passing suites already cover

Included in the 682, and also named in `.github/workflows/deploy.yml` as the offline allow-list:

- `test_stationary_combustion.py`
- `test_mobile_combustion.py`
- `test_refrigerant_leakage.py`
- `test_fuel_golden.py`
- `test_historical_reconciliation.py`
- `test_pcaf_golden.py`
- `test_pcaf_phase3a_formula_consistency.py`
- `test_pcaf_phase3c_scope_breakdown.py`
- `test_property_pcaf.py`
- `test_motor_sovereign_pcaf.py`
- `test_financing_instance_identity.py`

Also passing in the broader unit run, and not in that allow-list: Scope 2 electricity and heat, UK Scope 2, Scope 3 stages other than the two Category 3 contract tests, refrigerant and mobile and stationary API and record tests, factor library unit and API tests, Use of Proceeds calculation and draft tests, and securitization tests that do not use the failing 6C2 Postgres fixture.

Frontend files that passed include financed-emissions reporting, PCAF phase tests, Use of Proceeds, securitization phase tests, stationary, mobile, refrigerant, electricity, heat, and Scope 3 result tests.

## Not proven by these runs

- Cross-organization company emissions, because the query uses `outerjoin` and the in-memory double cannot apply it. No production rows were created to try.
- Dashboard and export isolation under two organizations.
- Row-level security and pooled-connection tenant reset. The design is in the security baseline. It was not executed.
- Login, logout, and password reset as HTTP calls.
- The email allowlist against a live browser session.
- Playwright SSP end-to-end specs.

## CI gap

`.github/workflows/deploy.yml` installs pytest, compiles `fastapi_app`, imports `main` with an empty `DATABASE_URL`, and runs only the eleven files listed above. The new isolation tests use `TestClient` and are outside that allow-list, which the workflow comment reserves for pure tests. They will not run on deploy until a job is added that still refuses production credentials.
