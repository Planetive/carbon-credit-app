# Organization module registry

Date: 2 December 2026. The registry lives in `carbon-credit-backend/fastapi_app/platform/modules/registry.py`. It is code, not a table of formulas. A row in `organization_modules` does not change a formula and does not make a calculation reportable.

## Status

| Status | Meaning |
| --- | --- |
| `active` | Implemented. In `legacy` access mode an active module is available to a member who passes the role check. In `enforced` mode it also needs an enabled grant. |
| `preview` | A screen or path exists and is not part of the verified inventory. Not callable. Not reportable. |
| `planned` | Not built. A grant cannot make it callable or reportable. |
| `deferred` | Explicitly out of scope. Not callable. Not reportable. |

`callable` is true only for `active` modules that the organization is entitled to. `reportable` is a property of each method. Module entitlement does not flip it.

## Industry codes

`financial_services`, `oil_and_gas`, `chemical_manufacturing`, `agriculture`, `technology`, `electronics`, `other`.

These are the only values accepted by `organization_industries`. `profiles.user_type` is not an industry code.

## Active modules

| Code | What it covers | Methods | Reportable | Generic write |
| --- | --- | --- | --- | --- |
| `corporate_stationary` | Stationary combustion | `epa_stationary`, `epa_stationary_biogenic_v1` | yes | no |
| `corporate_mobile` | Mobile combustion | `epa_mobile_v1`, `epa_mobile_biogenic_v1` | yes | no |
| `corporate_refrigerants` | Refrigerant leakage, excluding SF6 | `epa_refrigerant_v1` | yes | no |
| `corporate_electricity` | Location-based purchased electricity | `location_based`, `scope2_location_electricity_v1`, `scope2_uk_location_electricity_v1` | yes | no |
| `corporate_heat_steam` | Purchased heat and steam | `purchased_energy`, `scope2_purchased_heat_steam_v1`, `scope2_uk_purchased_heat_steam_v1` | yes | no |
| `corporate_scope3` | Implemented Scope 3 paths, including verified saves and leased methods other than `average_data` | `scope3_verified_activity_v1`, `category3_a_wtt_fuels`, `fuel_combustion`, `purchased_electricity`, `purchased_heat_steam`, `refrigerant_leakage`, `documented_allocation` | yes | no |
| `corporate_legacy_import` | Generic activity rows | `activity_data` | no | yes |
| `pcaf_financed` | PCAF financed emissions | `finance` | yes | no |
| `pcaf_facilitated` | Facilitated emissions | `facilitated` | yes | no |
| `pcaf_uop` | Use of Proceeds | saved by the UoP service | service-defined | no |
| `pcaf_securitization` | Securitization and structured products | saved by the SSP service | service-defined | no |

`activity_data` accepts a client total only as an unverified import. The generic endpoint stamps `result_authority = client_supplied_not_verified`, `module = corporate_legacy_import`, `generic_write = true`, and `reportable = false`. That stamp is not a calculator result.

`average_data` stays unregistered. The leased-asset path already blocks it. Registering it here would make a blocked method look reportable.

## Preview, planned, and deferred

| Code | Status | Industries | Depends on |
| --- | --- | --- | --- |
| `og_flaring_venting` | preview | oil and gas | none |
| `chem_pta_process` | planned | chemical manufacturing | `corporate_stationary` |
| `shared_wastewater` | planned | chemical manufacturing, oil and gas, agriculture | none |
| `shared_sf6` | planned | chemical manufacturing, electronics | none |
| `market_based_electricity` | deferred | all registered industries | `corporate_electricity` |
| `purchased_cooling` | deferred | all registered industries | `corporate_heat_steam` |

PTA, wastewater, SF6, market-based electricity, and purchased cooling are not implemented in this phase. Flaring and venting stay preview and are not reportable.

## Permissions named by the registry

Active calculation modules name `can_view` and `can_calculate`. The legacy import names `can_view` and `can_edit_activities`. Preview and deferred modules name `can_view` only.

Admin and owner roles pass action checks. Other roles use an explicit `user_organizations.permissions` key when one is present, otherwise the role default in `org_permissions.py`. A viewer default cannot calculate or edit activities.

## How entitlement is decided

1. Unknown, preview, planned, and deferred modules are not available.
2. With no `organization_profiles` row, or with `access_mode = legacy`, every active module is available to a member who passes the action check.
3. With `access_mode = enforced`, an active module also needs `organization_modules.enabled = true` for that exact code.
4. A grant on a planned module is recorded as `grant_present` and stays `entitled = false` and `callable = false`.

`legacy` is the default so current customers keep their calculators until a reviewed grant migration sets `enforced`. Nothing in this registry reads `profiles.user_type`.
