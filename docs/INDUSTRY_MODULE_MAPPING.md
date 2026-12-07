# Industry and module mapping

Discovery date: 1 December 2026. Target capabilities in the brief are **targets**. A “present” cell means a working path exists today. It does not mean the path is limited to that industry.

Enforcement today: if a module is hidden, it is hidden in React. The calculation APIs in `fastapi_app/routers/calc.py` and `calc_extended.py` require an organization membership and do not check `user_type`, sector, or a module flag. **Module access is not enforced by the backend.**

## How to read this

| Column | Meaning |
| --- | --- |
| Shared engine | One implementation that several industries can call |
| Industry pack | Screens, methods, and reports that only some organizations should see |
| Enforcement | What actually stops a caller today |

A module may be shared by several industries. Wastewater, refrigerants, and SF6 are not “chemical only” or “utility only”.

## Target experience against the current platform

| Target capability | Industry that needs it | Present today | Where | Who can open it | Backend gate |
| --- | --- | --- | --- | --- | --- |
| Corporate Scope 1 stationary combustion | All four, including Noventra | Yes, EPA engine | `calculate_stationary_combustion`, EPA calculator | Email allowlist in the UI; any member on the API | Organization membership only |
| Corporate Scope 1 mobile combustion | All four | Yes, EPA engine | `calculate_mobile_combustion` | Same | Membership only |
| Corporate Scope 1 refrigerants | All four, with named exclusions | Yes, with refusals | `epa_refrigerant_v1` refuses SF6, NF3, PFCs, and several blends | Same | Membership only |
| Corporate Scope 2 electricity | All four | Engine yes; Pakistan factor no | `scope2_location_electricity_v1` | Same | Membership only |
| Corporate Scope 2 heat and steam | All four, when the site buys steam | Engine yes; US constant factor | `scope2_purchased_heat_steam_v1` | Same | Membership only |
| Corporate Scope 3 | Financial institutions and many corporates | Partial, existing Scope 3 categories | Scope 3 routers and screens | Navigation does not hide Scope 3 by industry | Membership only |
| PCAF financed emissions | Financial institutions | Yes | `app.financed_emissions`, portfolio screens | Sidebar portfolio item only when `user_type` is `financial_institution` | API: membership only, not `user_type` |
| Facilitated emissions | Financial institutions | Yes | Facilitated emissions section and `scope3_facilitated_emissions` | Same sidebar flag, and the section treats unresolved type as corporate | API: membership only |
| PCAF asset classes | Financial institutions | Existing financed-emission and SSP / Use of Proceeds models | `app.financed_emissions`, `app.ssp_*`, `app.uop_*` | Portfolio navigation | Membership on those routers |
| Portfolio dashboards | Financial institutions | Yes, as a dashboard section | `DashboardScreen.tsx` | `user_type` | Not an API module flag |
| PTA process emissions | Chemical manufacturing | No | Gap matrix: not implemented | — | — |
| Process off-gas and catalytic oxidation | Chemical manufacturing | No | Flaring and venting are a different screen and are not in the verified total | Anyone who can open the EPA industrial section | Membership only, and results are not in `buildReportingTotals` |
| Industrial wastewater and biogas | Chemical, and other industries with treatment or digesters | Biogas-as-fuel only | Named biomass gases in stationary combustion. No COD, MCF, or digester balance | Same EPA screen | Membership only |
| Fire suppression | Chemical and other industrial sites | No | Not implemented | — | — |
| SF6 leakage | Chemical, utilities, and any site with switchgear | No | Refrigerant engine refuses SF6. No electrical-equipment method | — | — |
| Facility-level industrial reporting | Chemical and oil and gas | No facility entity | Equipment text inside activity JSON | — | — |
| Flaring and venting | Oil and gas | Screen only | `IndustrialOtherSection`, ideal-gas composition | Anyone on the EPA calculator | Not in the verified total |
| Methane leakage | Oil and gas | No dedicated method | Venting is the closest screen and is not reported | Same | — |
| Extraction and processing emissions | Oil and gas | No | Not a separate module | — | — |
| Fertilizer, soil, livestock | Agriculture | No | Agriculture exists only as an ESG boundary label in the browser | — | — |

Oil and gas, chemical manufacturing, and agriculture are not product lines. Choosing “Manufacturing & industrials” or “Oil and gas” on the boundary screen does not enable or hide a calculator.

## Shared infrastructure that should stay shared

These already exist once. New industries should call them, not copy them.

| Capability | Implementation | Share across |
| --- | --- | --- |
| Stationary combustion | `fastapi_app/ghg_calc/stationary_combustion.py`, formula `epa_stationary_biogenic_v1` | All industries with boilers, heaters, furnaces, or generators |
| Mobile combustion | `mobile_combustion.py`, formula `epa_mobile_biogenic_v1` | All industries with vehicles and non-road equipment |
| Purchased electricity | `scope2_electricity.py`, `scope2_location_electricity_v1` | All industries. Geography is a factor row, not a new engine |
| Purchased heat and steam | `scope2_heat_steam.py`, `scope2_purchased_heat_steam_v1` | All industries that buy steam. On-site generation stays out of this method |
| Refrigerant leakage | `refrigerant_leakage.py`, `epa_refrigerant_v1` | All industries with HVAC and process chillers. Keep the current refusals |
| UK DESNZ fuel, electricity, and heat | UK engines and `/emission-calculator-uk` | UK inventories only. Not the Pakistan path |
| Emission factor library | `ref.factor_datasets`, `ref.factor_rows` | All tenants. Public science |
| Organization-specific factors | `ref.factor_library_entries.organization_id` | The owning organization after approval |
| GWP | AR5 constants in the engines. Not a `gwp_version` column on the library | All engines that convert CH4, N2O, and refrigerant mass |
| Unit conversion | Inside each engine (for example litres to gallons on mobile) | Extend in front of the engine, do not fork the engine |
| Auth and organization context | `auth_org.py`, `deps.py` | Every module |
| Activity store | `app.emission_activities` | Every Scope 1, 2, and 3 method, including future PTA |
| Annual total | `buildReportingTotals` / `reportingTotals.ts` | Every method that is allowed into the inventory |
| Evidence fields on SSP and Use of Proceeds | JSON and text columns on those financial tables | Financial modules only, until a shared evidence store exists |
| Invitations, membership, profile | `user_organizations`, `profiles` | Every tenant |

Industrial wastewater, fire suppression, and SF6 are **not** in the shared set yet. When they are built, they should be shared methods with their own `method` / `legacy_source` values, enabled per organization, not copied into a chemical package and an oil-and-gas package.

## Industry-specific pieces that do not exist yet

| Piece | Needed for | Do not implement as |
| --- | --- | --- |
| PTA mass balance | Chemical manufacturing | A fork of stationary combustion, or a cleaned IPCC industrial sheet |
| Off-gas and oxidation | Chemical manufacturing | The current flaring widget |
| Source applicability for a PTA site | Chemical manufacturing | The oil-and-gas boundary question |
| Livestock, fertilizer, soil | Agriculture | A new database |
| Extraction and processing | Oil and gas | A second copy of stationary and flaring |
| Portfolio, PCAF asset class, facilitated emissions, securitization, Use of Proceeds | Financial institutions | Something a chemical organization sees by default |
| Facility inventory report | Industrial organizations | A different activity table |

## What each target industry would be entitled to

This is a recommendation for the module registry, not a description of current data.

| Module id | Financial institutions | Oil and gas | Chemical manufacturing | Agriculture |
| --- | --- | --- | --- | --- |
| `corporate_stationary` | Yes | Yes | Yes | Yes |
| `corporate_mobile` | Yes | Yes | Yes | Yes |
| `corporate_refrigerants` | Yes | Yes | Yes | Yes |
| `corporate_electricity` | Yes | Yes | Yes | Yes |
| `corporate_heat_steam` | When they buy steam | When they buy steam | When they buy steam | When they buy steam |
| `corporate_scope3` | Yes | When applicable | When applicable | When applicable |
| `pcaf_financed` | Yes | No, unless they also run a book | No | No |
| `pcaf_facilitated` | Yes | No | No | No |
| `pcaf_uop` | Yes | No | No | No |
| `pcaf_securitization` | Yes | No | No | No |
| `og_flaring_venting` | No | Yes, once it is a real reported method | No | No |
| `og_methane_leakage` | No | Yes, when built | No | No |
| `chem_pta_process` | No | No | Yes, Noventra | No |
| `chem_offgas_oxidation` | No | No | Yes, when built | No |
| `shared_wastewater` | Rare | When they operate treatment | Yes | When they operate treatment |
| `shared_biogas` | No | Possible | Yes | Possible |
| `shared_fire_suppression` | Possible | Yes | Yes | Possible |
| `shared_sf6` | Possible | Possible | Yes, if the site has equipment | No |
| `ag_fertilizer` | No | No | No | Yes, when built |
| `ag_soil` | No | No | No | Yes, when built |
| `ag_livestock` | No | No | No | Yes, when built |

An organization may hold more than one industry. Entitlements are the union of its industries, then reduced by an explicit deny or grant. Industry alone should not be the only switch: a chemical company that must not see PCAF should lack `pcaf_financed` even if a user sets `user_type` to `financial_institution`.

## Duplicate accounting

Shared and specialised modules can describe the same tonne twice if both are saved.

| Risk | Current behaviour | Rule to keep |
| --- | --- | --- |
| Stationary fuel versus PTA process CO2 | Different methods do not exist together yet | PTA CO2 is process carbon, not fuel CO2. Fuel burned in the oxidizer or boilers stays in stationary combustion |
| Biogas combusted in a boiler versus a future biogas module | Named biomass gases already post biogenic CO2 outside Scope 1 | A future biogas module must not also post that combustion |
| Refrigerant SF6 versus a future SF6 module | SF6 is refused, so it is not double-counted | Do not remove the refusal until the SF6 method owns that gas |
| Flaring screen versus a future reported flaring method | Flaring is outside `buildReportingTotals` | When a reported method is added, retire the unreported screen from the total |
| Legacy `scope1_*` tables versus `app.emission_activities` | Dashboard text says some categories still use the user’s legacy rows | New industrial methods write only `app.emission_activities` and must not also insert a legacy entry |

Scope 3 verified saves use an input fingerprint. Scope 1 and 2 verified saves do not. A second POST without an activity id creates another row. That is a shared-platform gap, not an industry gap.
