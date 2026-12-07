# Phase C test results

Date: 3 December 2026. Commands were run from `carbon-credit-backend` unless noted. Pytest is the machine Python 3.14 installation (pytest 9.1.1). No command used the production database. Disposable Postgres refused any non-local URL.

The Phase C tests build the current API schema with SQLAlchemy `create_all`, then apply `0021`, `0022`, `0023`, and `0024` on a disposable database named `rethink_phase_c`. Queries under test use `rethink_app`, not the database owner and not a superuser. `0025` is applied after synthetic company-emission rows are inserted. The rollback script is applied at the end of that file.

## Backend unit

```text
python -m pytest tests -q --tb=line --ignore-glob=*postgres*
702 passed, 4167 warnings in 77.24s
```

This includes the Phase A and Phase B platform tests. Anonymous `POST /finance-emission` is rejected. A platform-admin access change and grant require an actor. A new organization still starts enforced with no grants.

## Disposable PostgreSQL

```text
python -m pytest tests -q --tb=line -k postgres
59 passed, 702 deselected, 766 warnings in 185.91s
```

The 59 include the previous disposable suite and `tests/test_phase_c_postgres.py`. On `rethink_app` that file showed:

- `rethink_app` is login, not superuser, not `BYPASSRLS`, and cannot create databases or roles. `rethink_migrate` cannot login.
- Organization A sees its activity and not organization B’s. A missing setting and the value `not-a-uuid` both return no rows.
- After commit, the next session on the same pooled connection sees no rows until the organization is set again.
- An insert for the other organization is rejected by the policy.
- Facilities follow the organization. Shared factor datasets remain readable. Organization A sees the shared approved library row and its private row. Organization B sees only the shared row.
- `rethink_app` cannot read `public.emission_activities`.
- Inserting an organization creates an enforced profile and no module grant.
- A counterparty row and a single-membership bank row become `assigned`. A bank row whose user has two active memberships stays `review` and is not visible to either organization.
- Use of Proceeds and securitization reportable-save helpers stay false when their environment variables are unset.
- `0024` rollback disables row-level security on `app.emission_activities` and leaves `company_emissions.organization_id` and `platform_admin_events` in place.

## Frontend

From `carbon-credit-app-main`:

```text
npm test
Test Files  53 passed (53)
Tests       463 passed (463)
Duration    39.97s
```

The new tests cover the module gate while it is off and on, and the official-reporting exclusion of unverified imports, preview results, and deferred methods.

## Remaining risks

- Production still uses the current role. These policies have not been enabled there.
- `public.users` is not forced, so its owner can read it. `rethink_app` cannot read other users.
- An organization with no profile remains legacy until platform administration writes an enforced profile. New inserts no longer take that path.
- Company-emission rows in `review` are hidden until a person assigns them. They are not deleted.
- Legacy calculator tables stored by user id can still appear in the calculator loader. Official verified selectors reject unverified, preview, and deferred rows, and verified organization reads already require the organization id.
- The email allowlist is still the production route control. The module gate is off.
- The CI isolated job runs `tests/test_phase_b_postgres.py` and `tests/test_phase_c_postgres.py`. The full 59-test disposable suite remains a local run.
- Use of Proceeds and securitization can still be turned on with environment variables. Leave them unset.

## Recommendation

**NO-GO** for production deployment, production role changes, production row-level security, and Phase D. Phase D removes the email allowlist and depends on reviewed grants that do not exist yet.

**NO-GO** to start Phase D from this change set.
