# Enterprise production readiness checklist

Date: 7 December 2026. This checklist does not approve a production change.

| Check | Result |
| --- | --- |
| Production database was not migrated | Pass. No production connection was used. |
| Production was not deployed | Pass. Nothing was pushed. |
| No automatic grant for an existing customer | Pass. The E.1 rehearsal inserted no `organization_modules` row. |
| Email allowlist still gates production company routes | Pass. `VITE_WORKSPACE_GRANT_NAV` is not set in an env file. |
| `VITE_ENTERPRISE_MODULE_GATE` unset | Pass. |
| AR6 not activated | Pass. The edition has no values and is rejected. |
| No unverified factor import | Pass. No factor file was loaded. |
| UoP reportable save disabled | Pass. The environment flag was not set. |
| SSP reportable save disabled | Pass. The environment flag was not set. |
| Purchased cooling and market-based electricity deferred | Pass. They have no reportable method. |
| Historical amounts preserved in the rehearsal | Pass. 12.5 stayed in `review`. 7.25 stayed on its activity. |
| `0021` through `0028` order written in the migration plan | Pass. `0028` creates calculator preferences. Rollback runs `0028` before `0027`, and only drops that table when it is empty. |
| Rehearsal used a restored production backup | Fail. The rehearsal used a synthetic pre-Version-3 schema, not a production restore. |
| Row-level security enabled on production | Fail. Not requested and not done. |
| `rethink_app` is the production runtime role | Fail. Production still uses the current role. |
| Platform administrators registered | Fail. Not done, and not done by the migration. |
| Reviewed grants before any enforced cutover | Fail. Not done. An enforced organization with no grants cannot calculate. |
| Six-industry browser certification | Fail as a full certification. Chemical manufacturing, a financial institution, oil and gas, technology, agriculture, and mixed corporate, finance, and combined grants were checked. Playwright smoke passed 5 tests. The commercial-bank journey was not repeated in the browser. |
| Hosted CI on this branch | Fail. Not executed. The workflow file lists the local tests only. |
| Noventra calculators | Not in this release. Phase F.0 is a requirements review. Calculator implementation has not started. |

Production deployment is not ready. Phase F.0 requirements review is GO. Phase F calculator implementation is NO-GO until that review is finished. The decision and the 8 December counts are in `docs/ENTERPRISE_END_TO_END_TEST_RESULTS.md`.
