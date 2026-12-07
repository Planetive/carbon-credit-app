# Noventra architecture integration plan

Discovery date: 1 December 2026. Planning only. This plan does not create an organization, a user, a factor, or a migration.

Noventra is a PTA manufacturer and the first chemical-manufacturing tenant. The calculation sequence for its sources remains `docs/NOVENTRA_PROPOSED_IMPLEMENTATION_PLAN.md`. This document is the platform sequence that has to wrap those calculations so existing financial, oil and gas, and corporate behaviour stays in place.

## What Noventra uses on day one

| Step | Existing piece | Change required first |
| --- | --- | --- |
| Organization | `public.organizations` | Create only when onboarding is authorised. No industry column to fill until `organization_industries` exists |
| Industry | None | Insert `chemical_manufacturing` as the only industry row |
| Modules | None | Grant corporate stationary, mobile, refrigerants, electricity, heat and steam. Do not grant PCAF, facilitated emissions, Use of Proceeds, or securitization. Grant PTA and the later industrial methods only when those endpoints exist |
| Users | `users`, `profiles`, `user_organizations` | Membership role and permission keys. Do not add their email to `roleUtils.ts` |
| Product line | `user_type` | Set `corporate` so current navigation does not show a portfolio. The grant, not this flag, is the control once PCAF routes check grants |
| Facility | None | One facility row if the site is reported as a site. Equipment can stay in activity `raw` |
| Calculators | EPA inventory at `/emission-calculator-epa` | Remove the email allowlist gate. Show sections from grants |
| Activity entry | Existing forms for shared engines | New forms only for PTA and the other missing methods |
| Calculation | Existing engines for shared sources | New engines write `app.emission_activities` with new method ids |
| Results | `buildReportingTotals` | Register the new method ids. Keep biogenic CO2 out of Scope 1. Do not add flaring until it is a reported method |
| Dashboard | Organization-scoped for stationary, mobile, and refrigerants | Include the new methods in that same organization query |

## Flow

```mermaid
flowchart TD
  create[Create organization]
  industry[Assign chemical_manufacturing]
  grants[Grant shared Scope 1 and 2 modules]
  users[Invite users and set permissions]
  site[Create the facility]
  shared[Stationary, mobile, electricity, steam, refrigerants]
  special[PTA and later wastewater, oxidation, SF6, fire]
  save[Save app.emission_activities]
  report[Dashboard and inventory for this organization]
  create --> industry --> grants --> users --> site
  site --> shared --> save
  site --> special --> save
  save --> report
```

Order inside the calculation work is unchanged from the implementation plan: client meters and units, metric conversion in front of stationary combustion, mobile name matching, one verified Pakistan electricity factor, purchased steam only if they buy steam, then `pta_process_v1`, then wastewater, biogas, SF6, and fire suppression as sibling methods. This architecture plan adds the gate in front of that work. It does not reorder the science.

## What must be true before the PTA endpoint exists

1. **Industry and grants exist.** Otherwise “Noventra” is only another organization with `user_type = corporate`, and every member can still call financed-emission APIs.
2. **New routes check the grant.** `chem_pta_process` returns 403 when the organization has no row. Existing stationary and electricity routes used by Noventra check their own grants after the backfill in `docs/PROPOSED_MODULAR_ARCHITECTURE.md`.
3. **The email allowlist is not the onboarding mechanism.** `CompanyProtectedRoute` would send a Noventra user to `/explore` unless their address is hardcoded. Adding the address does not isolate data and does not scale to the next industry.
4. **Writes go to `app.emission_activities` only.** Confirm `public.emission_activities` has no writer. The public pair was found in the catalog and was not counted.
5. **PCAF routers are unchanged in behaviour for current financial-institution organizations.** Backfill their grants, then enforce. Do not deploy the enforcement without the backfill.
6. **A synthetic cross-organization test has been run** on assessment id, activity id, and a disabled module. Do not use production ids.
7. **Duplicate rule is written down in the PTA design.** Process CO2 is not also posted as stationary fuel. SF6 stays refused on the refrigerant engine.

Facility rows can follow the first single-site inventory if Noventra has one site. They should precede a multi-site report.

Row-level security and a non-bypass database role are real follow-ups. They are not a substitute for the application filter, and they are not a reason to fork the database. The API role currently bypasses row-level security, so policies alone would not contain a bug in a query.

## What must not change

- Formula ids and save paths for `epa_stationary_biogenic_v1`, `epa_mobile_biogenic_v1`, `epa_refrigerant_v1`, `scope2_location_electricity_v1`, and `scope2_purchased_heat_steam_v1`.
- Refusal list on the refrigerant engine, including SF6, until an SF6 method is the only writer for that gas.
- UK DESNZ calculator and its factors.
- Scope 3 category calculations, financed emissions, facilitated emissions, Use of Proceeds, and securitization formulas.
- `counterparties.sector` and scenario multipliers.
- Client-supplied emission totals. Engines stay authoritative.

Oil and gas flaring and venting stay unreported. Agriculture is not part of this onboarding.

## Implementation sequence

| Order | Work | Outcome |
| --- | --- | --- |
| 1 | Synthetic tests of the current organization filter on activities, assessments, financed emissions, and factor-library review | Known baseline before new gates |
| 2 | `organization_industries` and `organization_modules`, plus the code registry | Tenants can be described without a new `user_type` |
| 3 | Backfill grants for existing organizations from the temporary `user_type` hint | Current financial-institution and corporate tenants keep their screens |
| 4 | Enforce grants on new routes and on PCAF routes | Chemical tenants do not gain a portfolio by editing the profile |
| 5 | Remove the email allowlist and the sidebar email exception | Access is membership and grants |
| 6 | Permission keys for calculate, edit, export | Viewer cannot save |
| 7 | Shared-engine work from the Noventra implementation plan | Metric units, Pakistan electricity, steam decision |
| 8 | `pta_process_v1` and later sibling methods on `app.emission_activities` | Industrial sources, still one inventory |
| 9 | Reporting lines and fingerprints | No double count with stationary combustion or biogas-as-fuel |
| 10 | One facility, then dashboard filters | Site total equals the sum of that site’s activities |
| 11 | Non-bypass database role and policies | Defense in depth after the filters are tested |

Steps 7 through 9 are the calculator plan. Steps 1 through 6 are the gate. Step 11 does not block a design review of PTA, and it should land before real Noventra measurements are stored if the deployment can change the database role safely.

## Acceptance tests

Use two synthetic organizations, A and B, and synthetic users. Do not point tests at production organization ids or copy customer quantities.

| # | Test | Expected |
| --- | --- | --- |
| 1 | User in A sends B’s assessment id to `GET /emission-assessments/{id}` and to a calc save | 404. No row from B |
| 2 | User in A sends B’s activity id to get, patch, and delete | 404. B’s row unchanged |
| 3 | User in A calls financed emissions, a counterparty, and a questionnaire id owned by B | 404 or empty list scoped to A |
| 4 | User in A, module `chem_pta_process` disabled, `POST` the PTA endpoint | 403 |
| 5 | User in A opens a calculator URL that their grant does not include | UI hides it and the API returns 403 |
| 6 | Organization with only `chemical_manufacturing` calls `/financed-emissions` after enforcement | 403, even if `user_type` is `financial_institution` |
| 7 | Organization with `financial_services` and `chemical_manufacturing`, and both grants | Portfolio and PTA both succeed. Activities stay on that organization id |
| 8 | Viewer with `can_calculate` false calls a save | 403. Admin of the same organization succeeds |
| 9 | User with export denied calls the export | 403. Another role in the same organization can export only that organization’s activities |
| 10 | Two facilities in A | A report filtered to facility 1 does not include facility 2. B sees neither |
| 11 | `GET /factors` as A and as B | Same public `ref` rows |
| 12 | Approved library row with B’s `organization_id` requested by A | Not returned. A cannot approve it |
| 13 | Dashboard and export as A | Totals match A’s `app.emission_activities` only |
| 14 | Existing stationary, mobile, refrigerant, electricity, and heat saves | Same formula ids, same totals as before the grant change, for an organization that still has those grants |
| 15 | Save a stationary fuel quantity and a PTA process quantity that must not overlap | Inventory shows both method ids once each, and the test documents which carbon sits in which method |
| 16 | Repeat the same PTA POST without an activity id | One activity, or an explicit conflict. Not two identical tonnes |
| 17 | User who is a member of A and B, with a bank-level `company_emissions` row | The row is visible in only one organization after the company-emissions fix. Until that fix, record the current user-scoped behaviour as a known gap |
| 18 | Membership `status` not active | Context resolution returns 403. This is new behaviour; today’s code does not check status |
| 19 | Financial-institution regression: financed emissions, facilitated emissions, Use of Proceeds, securitization | Same results for an organization whose grants were backfilled |
| 20 | Oil and gas and agriculture orgs, when those codes exist without new methods | They do not see PTA. Existing unreported flaring stays outside the total |

## Residual risks

- **Untested filters.** The activity organization filter is implemented and has not been executed as an adversarial test.
- **Database role.** `rolbypassrls` is true, and row-level security is off. A missing filter is a full-table bug until the role changes.
- **Legacy reads.** Dashboard categories outside stationary, mobile, and refrigerant, and the Supabase export, are still user-scoped and pointed at the old client.
- **Browser drafts.** Boundary and screening state can leak across organizations on one browser profile.
- **Public emission tables.** A second `public.emission_activities` exists. It must stay unused.
- **Self-service `user_type`.** Until PCAF routes check grants, any member can turn portfolio navigation on for themselves. The API already returns portfolio data without that flag.

None of these require a separate database. They require the grant check, tests, and the existing organization filter to stay on every new writer.
