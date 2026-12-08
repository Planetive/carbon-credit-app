# Enterprise end-to-end test results

Date: 7 December 2026, with the 8 December acceptance at the end. Suites were run on this machine. Hosted CI was not run.

The kept enterprise record is this file, `ENTERPRISE_DEFECT_REGISTER.md`, `ENTERPRISE_REQUIREMENTS_TRACEABILITY_MATRIX.md`, `ENTERPRISE_DATABASE_SECURITY.md`, `ORGANIZATION_MODULE_REGISTRY.md`, `ARCHITECTURE_PHASE_E_SCIENTIFIC_INFRASTRUCTURE.md`, `ENTERPRISE_PRODUCTION_MIGRATION_PLAN.md`, and `ENTERPRISE_PRODUCTION_READINESS_CHECKLIST.md`. Phase A–D implementation notes stay in their own architecture files. The E.1 status note and the E.1 integration audit were folded into this file and removed.

## Customer journeys

The six synthetic recommendation personas were already covered by `tests/test_phase_d_onboarding.py`: commercial bank, oil and gas, chemical manufacturing, technology, agriculture, and a mixed group. Those tests check recommendations and the absence of grants. They do not click through a browser.

On 7 December 2026 a local browser, against disposable PostgreSQL and the local API, completed this chemical-manufacturer path:

- Login offered Create an account. `/register` opened the existing registration form.
- A synthetic account was created. Signup returned 201. The new organization was created and the browser landed on `/workspace/onboarding`.
- Section 1 saved the legal name Synthetic Chemical Ltd and country PK. The account menu then showed that name.
- Section 2 saved Chemical manufacturing. The Industry step was marked saved.
- `/workspace/admin` showed recommendations, a second-organization form, sites, and invitations. It had no platform-administrator key field. The page states that a suggestion does not enable a module.
- `/settings` opened for that signed-in user and showed Account, Organizations, Users, and Permissions. It did not redirect to Explore.
- Direct `/emission-calculator-epa` stayed on that URL and showed “This calculator is not enabled.” Capabilities returned 200. The page did not render the calculator.

The 8 December journeys below finished the chemical questionnaire, one granted calculation, organization switching, two sites, one viewer acceptance, and the workspace pages for those members. Four of the original six personas remain: oil and gas, technology, agriculture, and the mixed group. Chemical manufacturing and a financial institution completed browser onboarding. The commercial-bank script was not repeated as a third browser journey. CSV and PDF were not exported. Playwright was not run. Planned and deferred modules were not given calculators.

Legacy organizations in the migration rehearsal received no profile and no grant, which is the compatibility behavior: they are not forced onto the new grant list by the migration.

## Calculators and reporting

Existing golden cases were not edited. The natural-gas stationary case remains 100 mmBtu = 5311.45 kg CO2e on AR5. The same inputs with AR6 return no total. Use of Proceeds and securitization reportable saves were not enabled. Their draft engines were not modified.

Official-total membership was checked with `partition_official`: `epa_stationary` and `location_based` are included; `activity_data`, Use of Proceeds, securitization, market-based electricity, and purchased cooling are not.

## Scientific gate

`tests/test_phase_e_science.py` checks AR5 consistency with the three wired engines, AR6 rejection, unit mismatches, missing heating values, unapproved factors, methodology selection, and source identity. Equal quantities with different source identities do not conflict.

Engines left on their own constants, without a formula edit: refrigerant leakage, location-based electricity, Scope 3, PCAF financed and facilitated emissions, Use of Proceeds, securitization, and the flaring preview.

## Security

The Phase C and C.1 disposable PostgreSQL suites remain the restricted-role evidence: cross-organization reads, viewer role changes, grant actor identity, and pool reset. They were included in the PostgreSQL regression below. E.1 did not weaken those tests.

`rethink_rls_definer` stays `NOLOGIN` and `BYPASSRLS`. The API must not connect as that role. Tenant policies do not protect a compromised application that is allowed to set the tenant settings and already holds a valid membership path.

## Migration

`tests/test_phase_e1_migration.py` does not call `create_all`. It builds a small pre-Version-3 schema and applies `0021` through `0028`. `0028` creates `public.emission_calculator_preferences` when that legacy table was never present. The historical 12.5 company emission stays in `review`, and the historical activity stays without a facility. `0027` rollback was applied last in that file.

## Automated commands

Local runs on 7 December 2026:

```text
python -m pytest tests -q --tb=line --ignore-glob=*postgres*
719 passed, 4327 warnings in 64.33s
```

```text
python -m pytest tests -q --tb=line -k postgres
64 passed, 719 deselected, 950 warnings in 190.63s
```

```text
python -m pytest tests/test_phase_e1_migration.py -q --tb=short
2 passed in 22.70s
```

The migration file is not selected by `-k postgres`, because its name does not contain `postgres`. It also passed inside the unit run above.

```text
npm test
Test Files  55 passed (55)
Tests       472 passed (472)
Duration    13.05s
```

```text
npx tsc -p tsconfig.app.json --noEmit
exit 2
```

Every reported error was `TS1127` in `node_modules/vitest/dist/chunks/suite.d.udJtyAgw.d.ts`. That file is binary, so the compiler cannot parse it. No error was reported under `src`. `npx tsc -p tsconfig.node.json --noEmit` exited 0. There is no `tsc` script in `package.json`.

```text
npm run build
exit 0, built in 1m 41s
```

Vite warned that the main chunk is larger than 1500 kB. The build was not changed for that warning.

```text
npm run lint
exit 1
1069 problems (352 errors, 717 warnings)
```

These are existing project findings, mostly `react-hooks/set-state-in-effect` and `no-explicit-any`. The E.1 edits were not cleaned up as a separate lint project. `WorkspaceAdmin.tsx` still has the existing effect warning on its load call. `Register.tsx` still has existing `any` warnings.

Playwright was not run. Hosted GitHub Actions was not executed. The workflow file lists `tests/test_phase_e1_migration.py` on the isolated job only.

## 8 December 2026 — chemical journey, then organization, site, and employee checks

Local disposable database `rethink_e1b1` only. The full suites above were not rerun.

Synthetic Chemical Ltd (`5a5bcf3f-e2a1-4025-801e-2467fd9315d0`), signed in as `chemical.e1b1@example.com`, completed all seven onboarding sections: own operations, legal name Synthetic Chemical Ltd, country PK, chemical manufacturing, whole organization, first inventory, fuel, vehicles, electricity, steam, and refrigerant Yes, value chain No, PTA Yes, wastewater No, SF6 No, reporting year 2025, whole company, internal management, and fuel bills. A reload kept every saved section and those answers. Before any grant, stationary combustion, mobile combustion, purchased electricity, purchased heat and steam, and refrigerant leakage were suggested. PTA process emissions was suggested and labeled “Not available yet”. Wastewater and SF6 were not suggested. Market-based electricity and purchased cooling stayed “Unavailable”.

`/emission-calculator-epa` said “This calculator is not enabled” before a grant. A separate synthetic platform administrator approved `corporate_stationary` through the platform API. The customer page has no administrator-key field. After the grant, stationary combustion was the only open calculator. `/finance-emission` stayed blocked and the financed-emissions API returned 403.

Natural Gas, 100 mmBtu, reporting period December 2025, calculated to Scope 1 **5.31145 tCO2e (5,311.45 kg CO2e)**, CO2 5306 kg, CH4 2.8 kg CO2e, N2O 2.65 kg CO2e, biogenic CO2 0, GWP AR5, Fuel EPA 2. `POST /api/v1/calc/epa/stationary` returned 200 and the save returned 201. The stored row is method `epa_stationary`, quantity 100.00000000 mmBtu, total 5.31145000 tCO2e, organization Synthetic Chemical Ltd, and `facility_id` null. A later 10 mmBtu save did not assign this row to a site.

Screenshots: [e1b1-onboarding-saved-sections.png](e1b1-screenshots/e1b1-onboarding-saved-sections.png), [e1b1-onboarding-complete.png](e1b1-screenshots/e1b1-onboarding-complete.png), [e1b1-calculator-blocked.png](e1b1-screenshots/e1b1-calculator-blocked.png), [e1b1-stationary-open.png](e1b1-screenshots/e1b1-stationary-open.png), [e1b1-saved-entry.png](e1b1-screenshots/e1b1-saved-entry.png), [e1b1-saved-after-refresh.png](e1b1-screenshots/e1b1-saved-after-refresh.png).

The calculator preference requests returned 500 because `public.emission_calculator_preferences` did not exist. Migrations 0013 and 0024 only alter that table when it already exists, and a database built from 0021 onward never created it. `0028_calculator_preferences.sql` now creates it, removes a user-only primary key, keeps one row per user and organization, and forces a policy that matches both the organization and the user. Applying that file on the disposable database kept the existing preference row and left the 100 mmBtu activity unassigned. A later preference read returned 200 with the questionnaire marked complete.

The same customer created Synthetic Finance Ltd (`ccf6d328-899f-4925-85b2-57ffff6c6756`) on the organization form and completed its seven sections as a financial institution: financial services, whole organization, financed emissions for a portfolio, lending Yes, operations No, reporting year 2025, and not applicable for records already on hand. Stored answers stayed `financial_institution` and `financial_services`. It has no module grant. Its workspace showed 7 of 7 sections, financed emissions as suggested, and no saved stationary row. `/emission-calculator-epa` stayed disabled. Switching back to Synthetic Chemical Ltd restored `corporate_operator`, the completed chemical answers, the stationary grant, and both saved rows.

Karachi Works and Lahore Works were added inside Synthetic Chemical Ltd. With Karachi selected, a new Natural Gas entry of 10 mmBtu saved as 0.53114500 tCO2e on Karachi Works. Lahore’s list was empty. The whole-organization list showed the unassigned 100 mmBtu row and the Karachi 10 mmBtu row. The stored Karachi row has that facility id and the chemical organization id. A request from Synthetic Finance Ltd to rename Karachi Works returned 404, “Facility not found in current organization”, and the facility list for that organization was empty. The name stayed Karachi Works.

The organization page invited `viewer.e1b2@example.com` as Viewer and showed the acceptance link. The first open failed because the token contains slashes and the lookup URL put the token in the path. The lookup now accepts the token as a query value. After that fix, a separate registration and login accepted the invitation. The viewer’s organizations are My Organization and Synthetic Chemical Ltd. Synthetic Finance Ltd is not in the list. Inside Synthetic Chemical Ltd the viewer sees 7 of 7, the chemical legal name, and both stationary rows. Setup says the workspace is already ready. The organization page does not offer Invite or Add site. Calculate, save, facility rename, and a new invitation returned 403. An onboarding write returned 403, “Organization admin required”. Reading stationary activities returned both rows.

With the local workspace flag on, dashboard, ESG, settings, and reports now open for an organization member. A login by itself does not open them. Calculator and result addresses still use the capability check. `/finance-emission` stayed on “This calculator is not enabled” for Synthetic Chemical Ltd. Emission history opened because stationary combustion is granted. The finance workspace hid that calculator. Karachi Works still showed only the 10 mmBtu row.

The boundary screen for Synthetic Chemical Ltd saved the note “CHEMICAL DRAFT E1B3 synthetic air note”. Synthetic Finance Ltd did not show it and saved “FINANCE DRAFT E1B3 synthetic lending note”. Switching back restored the chemical note. A refresh kept it. Logout used to erase every browser key, including these drafts. Logout now drops the session and keeps the drafts. After signing in again, the chemical note was still on the chemical organization. The viewer opened the same note as read-only, could not replace it, and did not see Synthetic Finance Ltd.

The same checks were repeated at a 390-pixel width. Workspace, organization, dashboard, ESG, and reports stayed in the menu. The finance organization did not show a calculator link. The journey frontend for this pass was `http://127.0.0.1:8081` because another listener on port 8080 returned an empty page.

## 8 December 2026 — dashboard and reporting reconciliation

The same disposable database and the same two stationary rows were used. No new activity was saved. Direct SQL showed exactly two rows, both on Synthetic Chemical Ltd, both period `2025-12`: unassigned 100 mmBtu = 5.31145000 tCO2e (5311.45 kg), Karachi Works 10 mmBtu = 0.53114500 tCO2e (531.145 kg). Lahore Works and Synthetic Finance Ltd had no activity rows. The whole-organization sum is 5.842595 tCO2e (5842.595 kg).

The chemical administrator profile was completed with fictional name Amina Qureshi and phone 0300-5550199 while Synthetic Chemical Ltd was the current organization. The organization name was submitted as Synthetic Chemical Ltd. The dashboard then opened. Reporting year 2025 was selected. Year 2026 excludes both rows and says they belong to another year. It does not call that year a verified zero.

| Selection | Stored | Dashboard | Results page | CSV | PDF |
| --- | --- | --- | --- | --- | --- |
| Whole organization, 2025 | 5.842595 tCO2e | 5.842595, labeled partial Scope 1 | 5.842595 tCO2e and 5,842.595 kg | Scope 1 total 5842.595 kg and 5.842595 t | Scope 1 5.842595 tCO2e. Gas total 5,842.595 kg |
| Karachi Works | 0.531145 tCO2e | 0.531145 | 0.531145, only the 10 mmBtu row | Not exported separately. The whole-organization file lists this row once, site Karachi Works | Not exported separately |
| Lahore Works | No row | “No activities are recorded… not shown as zero.” | No stationary records and neither total | Not exported | Not exported |
| Synthetic Finance Ltd | No chemical row | No 5.842595 or 0.531145. No activities recorded | Not the chemical inventory | Not the chemical file | Not the chemical file |

Scope 2 and Scope 3 stay unrecorded. The grand total stays Partial, not a complete inventory. The two record ids appear once each. The unassigned row is not given a facility. CO2 5,836.600 kg, CH4 3.080 kg CO2e, and N2O 2.915 kg CO2e add to 5,842.595 kg. GWP remains AR5. The factor line remains Fuel EPA 2.

The CSV legacy appendix still prints 0 for empty legacy categories and marks those lines excluded. Those zeros are not in the Scope 1 total or the grand total. Emission history is still the tracking questionnaire, not the saved activity list. `/reports` is still project reports and showed “No reports yet”. Neither page filters by facility. The inventory filter is on the dashboard, the results page, and the CSV and PDF built from that page.

The viewer opened the results page for Synthetic Chemical Ltd and saw 5.842595 tCO2e. A create request returned 403, “This membership cannot perform that action”. The activity list stayed at two rows. The viewer’s own dashboard still asks for a profile because that account has no phone. That check was left in place.

A mixed organization with only a financed-emissions grant no longer receives the corporate inventory section. The activity list omits a method whose module is not granted. An unregistered historical method stays listed. No mixed organization was created in the database.

Targeted checks after these changes, not the full suites:

```text
npx vitest run src/features/dashboard/dashboardEmissions.test.ts src/features/emission-calculator/results/reportingTotals.test.ts src/features/emission-calculator/results/electricityReporting.test.ts
3 files, 19 tests, all passed
```

```text
npx vitest run src/features/dashboard/dashboardEmissions.test.ts src/features/emission-calculator/results/reportingTotals.test.ts src/features/emission-calculator/results/stationaryResults.test.ts src/features/workspace/workspaceConfig.test.ts
4 files, 30 tests, all passed
```

```text
python -m pytest tests/test_activity_visibility.py -q
3 passed
```

Targeted route and storage checks, not the full frontend suite:

```text
npx vitest run src/utils/enterpriseAccess.test.ts src/utils/browserTenant.test.ts src/features/workspace/workspaceConfig.test.ts
3 files, 14 tests, all passed
```

Flag-off behavior stays the allowlist: a member without an allowlist email is refused, and an allowlist email is allowed, while `VITE_WORKSPACE_GRANT_NAV` is unset.

Targeted checks on 8 December, not the full suites:

```text
python -m pytest tests/test_phase_e1_migration.py tests/test_stationary_records.py -q --tb=short
17 passed, 140 warnings in 72.06s
```

```text
npx vitest run src/utils/browserTenant.test.ts src/features/emission-calculator/scope1/activity-based/stationary/stationaryEntry.test.ts
2 files, 9 tests, all passed
```

## 8 December 2026 — scientific paths and report wording

No new activity was saved and no formula was changed. A read of the disposable database still shows two stationary rows and 5.842595 tCO2e. The golden natural-gas case remains 5311.45 kg CO2e. AR6 is still rejected. Use of Proceeds and securitization reportable saves stay off.

Stationary combustion, mobile combustion, and purchased heat use the shared AR5 gas library. Refrigerants keep the per-gas AR5 value on the EPA factor row. Purchased electricity, implemented Scope 3, and PCAF use already aggregated CO2e and were not forced onto the gas library. Purchased cooling and market-based electricity stay deferred.

The boundary review now runs when stationary combustion, purchased heat, location electricity, UK purchased energy, verified Scope 3, or a generic activity is saved. Equal quantities are not treated as the same source. The same source reported in a known overlapping pair is refused. A missing source identity is flagged and the activity is kept. Direct fuel beside upstream fuel stays allowed. Mobile, refrigerant, and PCAF saves do not call this check yet.

The 2025 whole-organization CSV and PDF were exported again from the results page. The CSV Scope 1 total is 5842.595 kg and 5.842595 t. The grand total is Partial. Empty legacy categories say Not recorded. The facility boundary is Whole organization and the reporting year is 2025. The PDF inventory contribution is an em dash, not 100 percent. Energy is 5.842595 tCO2e. Supply chain, logistics, transport, materials, and waste say Not recorded. Scope 2 is not described as insignificant. The compliance sentence says the export is not a complete GHG Protocol inventory. One recommendation is listed, not five copies. The verified gas split still adds to 5,842.595 kg. The PDF remains an image of the report. Searchable text is unchanged.

```text
python -m pytest tests/test_phase_e_science.py -q
8 passed
```

```text
npx vitest run src/features/emission-calculator/results/reportInterpretation.test.ts src/features/emission-calculator/results/resultsExport.test.ts
2 files, 7 tests, all passed
```

## 8 December 2026 — security and report identity

No new activity was saved and no formula was changed. Live Supabase and AWS were not contacted. The local API was restarted on the disposable database after the save-path changes.

An active organization now uses the organization portfolio API. The user-scoped Supabase fallback is refused while an organization is selected. The dashboard portfolio list clears when the organization changes. Historical emission rows stamped with another organization stay hidden when no organization is selected. ESG drafts stay on the organization key after logout so an authorized viewer of that organization can still read them. A viewer cannot replace the draft. Browser storage is not treated as the authorization control.

Mobile combustion and refrigerant saves call the boundary review with equipment identity. They were not added to the corporate conflict pairs. A PCAF save with no financing instance id, beside an earlier row for the same organization, counterparty, kind, and formula, is stored with an overlap review and is left out of the official total. The earlier row is not deleted and the calculated number is not changed.

The chemical viewer exported the 2025 whole-organization report again. The CSV organization row is Synthetic Chemical Ltd. The PDF cover, introduction, and page headers use that legal name and do not use the viewer’s sign-in name. Process emissions stay applicable and unreported because the organization answered yes to PTA. Purchased heat follows the yes answer and is not called absent. The wider value chain follows the no answer. Purchased cooling stays deferred. The Scope 1 total remains 5,842.595 kg. The compliance sentence is unchanged. The inventory says a flagged overlap stays stored and out of the official total. No overlap flag is stored on the two verified stationary rows.

Using the restricted application role:

- Switching the chemical administrator to Synthetic Finance Ltd returned an empty activity list and no Karachi facility.
- The viewer’s request to join Synthetic Finance Ltd was refused.
- The viewer’s request to create an activity was refused.
- A module grant without the administrator key was refused.
- The chemical organization was restored. The stationary total was still present.

A third unrelated browser account was not created. Membership on the profile update is the control that stops that account from selecting Synthetic Chemical Ltd.

```text
npx vitest run src/utils/browserTenant.test.ts src/features/emission-calculator/results/reportInterpretation.test.ts src/utils/financedEmissionsReporting.test.ts src/features/emission-calculator/results/resultsExport.test.ts
4 files, 36 tests, all passed
```

## 8 December 2026 — final acceptance

This section is the current record. It replaces the earlier statement that a missing PCAF financing instance is excluded, and the statement that a general value-chain answer decides individual Scope 3 categories.

Local checkpoints, not pushed: frontend `5aa7ad0`, backend `25e5989`. The 7 December interruption counts, kept here so the status note can be removed, were 719 backend tests, 64 disposable PostgreSQL tests, 472 frontend tests, a production build, node TypeScript exit 0, and ESLint exit 1 with 1,069 problems (352 errors, 717 warnings). That TypeScript run reported only `TS1127` in one zero-filled Vitest declaration. Screenshots from that pass, outside the repository, are `e1-onboarding-industry.png` and `e1-organization-admin.png`.

Final suites on 8 December, run separately:

| Check | Result |
| --- | --- |
| Backend unit tests, excluding `*postgres*` and the migration file | 726 passed, 4,329 warnings, 44.08s |
| Disposable PostgreSQL, including `0021` through `0028` | 67 passed, 954 warnings, 232.05s. The first run failed one rollback test because saved answers are now kept. That test was aligned with the preservation rule and the complete suite then passed. |
| Frontend unit tests | 57 files, 490 passed. One assertion still expected a matching formula to drop an unresolved financing row. It now expects that row to remain. |
| Playwright `e2e/enterprise-smoke.spec.ts` | 5 passed, 1.2m, against `http://127.0.0.1:8081` |
| `tsc -p tsconfig.node.json --noEmit` | exit 0 |
| `tsc -p tsconfig.app.json --noEmit` | exit 2, `TS5103`. TypeScript 5.9.3 rejects committed `ignoreDeprecations: "6.0"`. The zero-filled Vitest declaration was restored from the locked `vitest@4.1.10` package and is no longer the error. Forcing `5.0` then lists 433 existing source errors. The missing `AnnualReportingAssignment` import in `reportingTotals.ts` was added. The rest of that list was not cleaned. |
| `npm run build` | exit 0, 2m 24s. Chunk-size warning only. |
| ESLint on the files changed for this acceptance | exit 0. The historical 1,069-problem project lint was not re-run and was not cleaned. |

A matching counterparty and formula does not establish a duplicate financing transaction. The same financing instance updates one row. Different instance ids both count, including two loans to one counterparty. A missing instance id stays unresolved and is not excluded for that reason. A corporate source that is missing or repeated is stored, held out of the official total, and cleared by saving a distinct source identity. That hold keeps the inventory partial. Historical rows and the 5311.45 kg natural-gas result were not changed.

The chemical viewer, year 2025, whole organization, exported again. The page shows Scope 1 as 5.842595 tCO2e and the grand total as Partial. The CSV names Synthetic Chemical Ltd, not the viewer, and its Scope 1 total is 5,842.595 kg with a Partial grand total. The PDF source names Synthetic Chemical Ltd 16 times and the viewer 0 times, shows “Recorded Scope 1: 5.842595 tCO2e”, keeps the grand total partial, uses Priority Actions, and does not say the inventory was prepared in accordance with the full Greenhouse Gas Protocol requirements. Six individual categories use the sentence that a general value-chain answer does not decide them. None say the wider value chain is not present. No record in this export is held out for overlap review. The PDF file remains an image of that source.

Playwright, same browser session for the last test:

- Oil and gas shows Flaring and venting as not available yet, with no Open link.
- Technology shows purchased electricity and market-based electricity, and does not show SF6.
- Agriculture shows Fertilizer as not available yet.
- One mixed account, three organizations: corporate stationary only, financed emissions only, and both. PTA stays visible and is not opened as a calculator.
- An unrelated account does not see the chemical boundary draft.

The commercial-bank browser journey was not repeated. Electronics was not run as a separate industry from technology. Emission history and the project reports page still do not list the stationary inventory. There is still no separate administrator screen.

**GO** for a Phase F.0 requirements review. Noventra has supplied additional operational data that must be read before calculator work. That review is analysis only.

**NO-GO** for Phase F calculator implementation until that review is finished.

**NO-GO** for production deployment. The migration rehearsal is synthetic. A restored production backup has not been rehearsed. Production role, grants, row-level security, and the email allowlist are unchanged.
