# Phase D implementation

Date: 7 December 2026. Both repositories stay on `phase-c-enterprise-security`. Nothing in this phase was committed, pushed, or deployed. No command used the production database. No production migration was applied and no customer grant was written. Pytest is the machine Python 3.14 installation.

Phase D adds a configurable onboarding questionnaire and a workspace that reads the existing capability API. It does not add industry applications, Noventra calculators, scientific formulas, or emission factors. Purchased cooling and market-based electricity stay deferred. Use of Proceeds and securitization reportable saves stay off. The production email allowlist stays in place. `VITE_ENTERPRISE_MODULE_GATE` stays unset.

The roadmap text that says to remove the allowlist in the same release as grant-based navigation is not done. That removal waits until the people who use the app today are reviewed. This phase exercises grant-based navigation only when `VITE_WORKSPACE_GRANT_NAV=true` is set in a local process. That variable is not written into an env file.

## What was built

The questionnaire, recommendation rules, and stored answers live in the existing platform API. Industry labels come from `GET /api/v1/industries`, which reads `public.industry_catalog` and falls back to the registry labels when that table is empty. The React wizard does not contain an industry list.

Questions use ordinary language. Where a yes-or-no answer is not enough, the choices are yes, no, not sure, and not applicable. Sections are organization, industry, sites, objectives, activities, reporting, and information already on hand. Activity questions appear only when the organization type or industry calls for them. A chemical manufacturer sees process, wastewater, and SF6 questions and does not see lending or flaring questions. Lending questions appear for a financial institution, a mixed organization, or an objective that includes financed emissions.

Answers are stored on the organization in `public.onboarding_responses`. An organization administrator can save a section and return later. The first incomplete section is the resume point. A member who is not an administrator can read the workspace and cannot change the answers. An invited employee therefore inherits the organization workspace and is not asked to repeat setup.

The recommendation result keeps four lists apart:

- Recommended capabilities, from yes or not-sure answers. Not sure is marked uncertain.
- Authorized capabilities, from existing module grants only.
- Calculation methods the registry currently exposes for those grants.
- Scientifically reportable methods. Preview, deferred, and non-reportable methods stay out. Use of Proceeds methods stay out of the reportable list even when financed emissions is granted.

A no or not-applicable answer does not recommend a module. An answer never writes `organization_modules`, `access_mode`, a role, or an emission activity. Planned and preview modules are labeled “Not available yet” and have no calculator route. Deferred modules are labeled unavailable. Agriculture activity codes are not in the module registry, so they are shown as planned and are not added to the registry.

The workspace is one set of components. `workspaceSections` chooses inventory, portfolio, sites, suggestions, completeness, reporting, and unavailable sections from the organization type and the granted modules. A financial institution does not get an operations inventory unless an operations module is granted, and does not get a portfolio section unless financed emissions is granted. A corporate operator gets inventory and not the portfolio. A mixed organization can show both when the grant exists. Navigation links to a calculator only when that module is active and entitled. The visual language stays the existing Rethink Carbon cards, green primary color, and sidebar.

`GET /api/v1/workspace/capabilities` remains the source for what a page may open. When the local workspace flag is off, company routes still use the email allowlist and the calculator pages render as they do today. When the flag is on, workspace routes are available to a signed-in user so a new enforced organization can finish setup with zero grants, and a calculator route checks the capability list. A missing grant or a failed capability request shows “This calculator is not enabled.”

The organization screen shows the profile, the recommended modules, sites, and people. “Enable after review” is present only for an active module that is not yet granted, and only for an organization administrator. The button stays disabled until a platform administrator key is typed into that page. The key is not stored in the browser. Planned modules have no enable button. The grant call is the existing platform-admin API. A customer cannot grant a module to themselves.

## Screenshots

Local browser, disposable database, `VITE_WORKSPACE_GRANT_NAV=true`, module gate unset. The signed-in user is a synthetic administrator of “Synthetic Chemical Ltd” and is not on the production allowlist.

Sites step. Organization and industry were already saved. The industry choices on the previous step came from the catalog: Agriculture, Chemical manufacturing, Electronics, Financial services, Oil and gas, Other, and Technology.

![Sites question with saved earlier sections](phase-d/phase-d-sites.png)

Workspace navigation for that organization before any grant. The sidebar offers Workspace, Setup, and Organization. It does not offer a calculator.

![Workspace navigation without a calculator link](phase-d/phase-d-workspace.png)

Organization review. Access stays enforced. Stationary combustion is suggested and can be enabled only after review. PTA process emissions is not available yet and has no enable button.

![Profile and recommended modules](phase-d/phase-d-admin.png)

Direct open of `/finance-emission` for the same organization. `/emission-calculator-epa` showed the same block. Stationary combustion was suggested and still not authorized.

![Calculator blocked without a grant](phase-d/phase-d-blocked.png)

## User journeys

### Chemical manufacturer in the browser

1. Sign in and open `/workspace`. With no organization, the page asks to continue setup.
2. Create “Synthetic Chemical” from setup. The new organization is enforced and has no grants.
3. Save the organization section as own operations, legal name “Synthetic Chemical Ltd”, country PK. The organization record takes that legal name.
4. Save chemical manufacturing as the primary industry. Secondary industries can be left empty.
5. Save “the whole organization is enough” for sites.
6. Save a first inventory as this year’s objective.
7. On activities, answer yes to burning fuel and yes to PTA. The other activity questions can stay blank. The section stays incomplete until they are answered, and the two yes answers are still stored.
8. The workspace then shows stationary combustion as suggested and not enabled, PTA as not available yet, zero authorized reportable methods, and gaps for a fuel bill and production quantities. Market-based electricity and purchased cooling are unavailable. SF6 and wastewater are not available yet. No calculator link appears.
9. Opening `/finance-emission` or `/emission-calculator-epa` shows the blocked page. The API still refuses an ungranted calculation.
10. On Organization, add site “Plant 1” in PK. The workspace site control then lists the whole organization and Plant 1. Choosing a site stores that choice for this organization in session storage. It does not rewrite historical calculator rows.
11. Create a second organization, “Synthetic Bank”, with the existing organization API. The workspace switcher lists both. Synthetic Bank shows 0 of 7 sections saved, no suggestions, and no Plant 1. Switching back restores the chemical suggestions, the fuel and production gaps, and Plant 1.

The account menu’s existing “Create Organization” item still opens `/settings`. With the local workspace flag on, `/settings` remains behind the email allowlist, so that menu item returns a non-allowlist user to Explore. The second organization in this journey was created through the organization API while the session was signed in, then selected in the workspace switcher.

The invite form is on the organization screen and defaults to Viewer. A second browser sign-in for an invited employee was not completed. Employee inheritance is covered by the disposable Postgres test below.

### Synthetic recommendation cases

These six cases run in `tests/test_phase_d_onboarding.py` without a database. None of them writes a grant from an answer.

| Organization | Answers that matter | Recommendation | What stays closed |
| --- | --- | --- | --- |
| Commercial bank | Financial services, electricity yes, lending yes, facilitation no, fuel no, no grants | Financed emissions and purchased electricity, both suggested | Facilitation and PTA are not recommended. Authorized list is empty. |
| Oil and gas producer | Flaring yes, wastewater not sure, stationary already granted | Flaring is not available yet. Wastewater is uncertain and not authorized. Stationary is authorized and its EPA method is reportable. | Preview flaring is not callable. |
| Chemical manufacturer | Fuel, PTA, and wastewater yes; SF6 no; lending no; no grants | Stationary, PTA, and wastewater | SF6 and PCAF are not recommended. PTA is planned and not callable. No calculation method is available. |
| Technology or electronics | Electricity yes, fuel not applicable | Only purchased electricity | SF6 is not listed as unsupported. Market-based electricity and purchased cooling are unsupported. |
| Agricultural business | Farming yes, electricity not sure | The three agriculture codes plus electricity | Fertilizer is not available yet. Electricity is uncertain and not authorized. |
| Mixed group | Financial services plus chemical manufacturing, lending yes, PTA yes, fuel yes, only financed emissions granted | Financed emissions is authorized. PTA is recommended and not authorized. The finance method is reportable. | The separate-lookthrough Use of Proceeds method is not reportable. |

The same unit file saves a chemical questionnaire through the API on an in-memory session. The legal name is updated, a named site is kept, no grant row is inserted, `access_mode` stays enforced, a viewer can read the answers, a viewer cannot save answers, and the refrigerant calculation returns 403.

## API and schema

New routes on the existing platform router:

- `GET /api/v1/industries` — catalog rows for any member who can view the organization.
- `GET /api/v1/organization/onboarding` — status, resume section, answers, questions, and recommendations. Any member who can view.
- `PUT /api/v1/organization/onboarding` — body `{ "answers", "confirm_legal_name" }`. Organization administrator or owner only. An unknown question, `access_mode`, or `enabled` is rejected. The handler does not insert grants.

`0027_onboarding_responses.sql` is prepared only. Apply it after `0026` if it is ever rehearsed. It creates `public.onboarding_responses` with primary key `(organization_id, question_code)`. Select requires the current organization and an active membership. Insert, update, and delete require the current organization and an organization administrator. `0027_onboarding_responses_rollback.sql` drops that table and its policies and does not change grants or `access_mode`. Run that rollback before the `0026` rollback. `0027` is not an approved production step in `docs/ENTERPRISE_PRODUCTION_MIGRATION_PLAN.md`.

`0024` still applies its generic tenant policy to every organization-scoped table it finds, including this table when the model already exists. `0027` replaces that generic policy with the administrator policies. The `0026` rollback does not recreate a member-write policy on `onboarding_responses`.

CORS allows the `X-Admin-Key` header so the existing grant call can be made from the organization screen. The grant route is unchanged: admin key, signed-in platform administrator, and the stored actor is that user’s id.

The isolated CI job lists `tests/test_phase_d_postgres.py` after the Phase C.1 file, and the offline allow-list includes `tests/test_phase_d_onboarding.py`. That workflow was not executed, because this branch was not pushed.

## Test results

Backend unit, from `carbon-credit-backend`, including the seven Phase D tests:

```text
python -m pytest tests -q --tb=line --ignore-glob=*postgres*
709 passed, 4327 warnings in 74.58s
```

Frontend, from `carbon-credit-app-main`, run on its own:

```text
npm test
Test Files  55 passed (55)
Tests       472 passed (472)
Duration    19.19s
```

Disposable PostgreSQL, including the earlier disposable suite and `tests/test_phase_d_postgres.py`:

```text
python -m pytest tests -q --tb=line -k postgres
64 passed, 709 deselected, 950 warnings in 221.49s
```

The Phase D file must stay ordered: the behavior test first, the rollback test last. On `rethink_app` that file checks:

- A chemical questionnaire does not grant PTA, and the refrigerant calculation is forbidden.
- An invited viewer can read the answers, cannot change them, and cannot run the calculation.
- A registered platform administrator can grant `corporate_refrigerants`. The stored actor is the administrator’s user id. The same existing multiply then returns `emissions_kg` of `6.0`.
- A second organization sees no answers from the first.
- The `0027` rollback removes `public.onboarding_responses` and leaves `organization_profiles.access_mode` in place.

## Remaining limitations

Everything still open in `docs/ARCHITECTURE_PHASE_C1_VERIFICATION.md` remains open. In particular:

- Production still uses the current role. These policies have not been enabled there. No customer grant was written.
- `public.users` stays enabled and not forced.
- An organization with no profile remains legacy until a registered platform administrator writes an enforced profile. New organizations still start enforced, with no grants.
- Company-emission rows in `review` stay hidden until a person assigns them.
- Historical calculator rows with no `organization_id` stay hidden once an organization is selected. They are not copied into that organization.
- ESG topic drafts stay in browser-global storage. The Supabase portfolio path remains user-scoped.
- `0025` is forward-only. `0026` and `0027` are prepared only.
- Use of Proceeds and securitization reportable saves stay off. Purchased cooling and market-based electricity stay deferred.
- The email allowlist remains the production navigation control.

Phase D adds these limits:

- `VITE_WORKSPACE_GRANT_NAV` is a local switch. Left unset, navigation is unchanged. It is not a production setting.
- `/settings` and the other existing company pages stay behind the allowlist. A person who is only admitted by the local workspace flag cannot open Settings from the account menu.
- The workspace does not yet offer its own control for creating a second organization. Switching works once both memberships exist.
- Agriculture, PTA, flaring, wastewater, and SF6 are identified as unavailable or planned. No calculator was added for them.
- The browser journey did not sign in as the invited viewer. The disposable Postgres test is the inheritance check.
- The browser journey left reporting and “information you already have” unanswered, so setup stayed at 4 of 7 sections. Partial activity answers were saved and still produced recommendations.
- Official totals still use authorized reportable methods only. Suggestions and unfinished calculators stay outside the total.

## Recommendation

**GO** for local Phase E development in isolation. The questionnaire recommends modules and does not grant them. Direct calculator URLs stay closed without a grant. Organization switching does not show the other organization’s answers or sites. Use synthetic organizations and reviewed synthetic grants. Leave the email allowlist in place. Leave `VITE_ENTERPRISE_MODULE_GATE` and `VITE_WORKSPACE_GRANT_NAV` unset in any shared or production configuration.

**NO-GO** for production deployment, production role changes, production row-level security, production grants, removing the email allowlist, and starting Phase E without a separate request.

Phase E was not started.
