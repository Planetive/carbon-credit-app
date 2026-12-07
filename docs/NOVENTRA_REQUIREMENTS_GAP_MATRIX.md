# Noventra requirements gap matrix

Discovery date: 1 December 2026. Statuses use the current EPA inventory at `/emission-calculator-epa` as the Noventra path. The UK calculator is recorded only where it changes the status. No new calculator was built in this pass.

Status meanings:

| Status | Meaning here |
| --- | --- |
| Fully implemented and verified | Mounted, backend-authoritative, saved into the annual total, and checked against this database for the factor it claims |
| Implemented but requires validation | The engine, save, and report path exist. The factor geography, unit, or fuel name still has to be checked against Noventra’s meters |
| Partially implemented | A related calculation exists and stops short of the requirement |
| Reference data available but calculator missing | A sheet exists and no service turns it into a reportable record |
| Not implemented | No calculation path produces this source |
| Requires client data | The platform cannot choose a method or a factor until the site provides operating data |

One status is assigned. Where client data is also required, that is stated in the evidence column.

## Matrix

| Requirement | Status | Evidence |
| --- | --- | --- |
| Industrial stationary combustion | Implemented but requires validation | `calculate_stationary_combustion` and `save_epa_stationary_record`. Fuel EPA 1/2/3 are loaded (17 + 7 + 39 rows) and include natural gas, distillate, residual oil, and LPG. Units are mmBtu, short ton, US gallon, and MMSCF only. AR5. Biogenic split is by fuel name. Equipment type is stored, not a boiler register. US factors and US HHV are not a Pakistan gas analysis. |
| Mobile combustion | Implemented but requires validation | `calculate_mobile_combustion` and `save_epa_mobile_record`. Ten CO2 fuels, on-road CH4/N2O by vehicle and model year, non-road CH4/N2O per gallon. Litres and km convert. Names must match the US sheets. No row with `legacy_source = epa_mobile_v1` was in the aggregate count. |
| PTA process carbon mass balance | Not implemented | No p-xylene, acetic acid, or terephthalic acid term in `fastapi_app/ghg_calc`. `calculate_ipcc_industry` is quantity × a client factor and is not mounted in the embedded industrial panel. `IndustrialOtherSection` lists “Process emissions (e.g. cement, metals, chemicals)” under “Not covered here yet”. |
| Process off-gas monitoring | Not implemented | Flaring and venting accept a composition and an ideal-gas volume (`ipcc_flaring.py`, `ipcc_venting.py`). They are an oil-and-gas screen, they do not ingest a CEMS file, and `buildReportingTotals` does not add them. That is not PTA off-gas monitoring. |
| Catalytic and thermal oxidation | Not implemented | No destruction efficiency, VOC-to-CO2 term, or oxidizer activity type in the Scope 1 engines or the screening groups. |
| Industrial wastewater CH4 | Not implemented | No COD, BOD, MCF, or industrial treatment path. `ref.waste` (61 rows) is the solid-waste sheet used by Scope 3 waste, not IPCC wastewater. |
| Industrial wastewater N2O | Not implemented | No industrial effluent nitrogen calculation. The IPCC 2 `NO 2` columns are combustion labels, not wastewater N2O. |
| Biogas recovery and combustion | Partially implemented | Combustion of the named fuels Landfill Gas and Other Biomass Gases is in Fuel EPA 2 and is classified biogenic: CO2 outside Scope 1, CH4 and N2O inside. There is no digester balance, recovery credit, or destruction quantity. An unnamed wastewater biogas is `needs_review` and is not saved. |
| Fossil versus biogenic CO2 classification | Implemented but requires validation | `classify_stationary_fuel` and `classify_mobile_fuel` implement the split for a fixed name list. Peat stays in Scope 1. Blends and municipal solid waste are refused rather than guessed. Process CO2, oxidizer CO2, and off-gas CO2 have no classifier. The results screen already keeps biogenic tonnes out of Scope 1. |
| Refrigerant leakage | Implemented but requires validation | `calculate_refrigerant_leakage`, measured kg or charge × user rate, AR5, blends from `epa_refrigerant_gwp` (30 text GWPs), pure HFCs from the code allowlist. Saves and reports. The leakage rate is not an EPA factor. SF6 and fire-suppression gases are refused. |
| Fire suppression gas releases | Not implemented | `LeaksReleasesSection` pending note: “Fire-suppression gases (for example SF₆ or specialty blends)”. The refrigerant function’s `_EXCLUDED` map refuses SF6, NF3, and the listed PFCs, and it is the wrong activity even if a GWP were added there. |
| SF6 electrical switchgear leakage | Not implemented | `refrigerant_leakage.py` maps `sf6` and `sulfur hexafluoride` to an exclusion. Nameplate capacity, recovery, and retiring-equipment methods do not exist. |
| Purchased electricity | Partially implemented | `calculate_location_electricity` is mounted on the EPA screen and will save when one verified row matches country, grid, and year. The only `purchased_electricity` row is UK DESNZ 2026, 0.13096 kg CO2e/kWh, boundary `electricity_generated`, which this engine rejects. No Pakistan row exists. The legacy 0.425 constant is not on this path. |
| Purchased steam, heat and cooling | Partially implemented | Purchased heat and steam calculate from EPA Table 7 constants (66.33 kg CO2, 1.25 g CH4, 0.125 g N2O per mmBtu, AR5) and save. The factor assumes US natural-gas production at 80 percent efficiency, mmBtu only. On-site steam is correctly refused. Purchased cooling is explicitly excluded in `reportingTotals.ts` and `resultsExport.ts`. UK district heat (0.17529 kg CO2e/kWh) is United Kingdom only. |

## How to read the partial rows

**Stationary combustion** is the closest fit for boilers, furnaces, heaters, and generators. It is not marked fully verified because this pass did not recalculate a Noventra fuel quantity, and the factors are US inventory factors with null effective dates. Validation is a mapping exercise: each meter unit and each fuel certificate against one Fuel EPA row. It is not a new architecture.

**Purchased electricity** is a finished selector with an empty Pakistan shelf. Adding a hardcoded 0.425 would bypass the selector. The engine already returns `missing_factor` and refuses to save. That behavior should stay until a sourced grid factor is stored as a verified `factor_rows` record.

**Flaring** must not be upgraded in place to “PTA off-gas”. The formula uses hydrocarbon GWP multipliers and a fixed temperature correction. PTA oxidation off-gas is mostly CO2 from the reaction, plus combustion of solvent and by-products. Those are different methods. The current flare result is also outside the verified total, which is the correct holding place until a method is chosen.

**IPCC 2 Industrial** is reference data with a broken N-gas column (`NA`, `n 4`, footnote digits). Status for PTA process emissions stays “Not implemented”, not “Reference data available but calculator missing”. The sheet is the wrong physical process even after the column is cleaned.

## Client data that changes the status

These items are not in the database and cannot be inferred from Lotte Chemical’s public name.

| Topic | What Noventra needs to supply before a method is selected |
| --- | --- |
| Stationary fuels | Annual quantity, meter unit, and fuel (natural gas composition or HHV, furnace oil, diesel, LPG, coal, waste gas) |
| Mobile | Equipment list, fuel, and whether distance or fuel volume is known |
| PTA process | p-xylene consumed, acetic acid consumed and recovered, PTA produced, and whether a carbon balance or a stack factor is the chosen tier |
| Off-gas | Continuous analyser or stack test, gas composition, flow, and operating hours; or a statement that no measurement exists |
| Oxidizers | Presence of catalytic or thermal oxidizers, inlet VOC, destruction efficiency, and supplemental fuel |
| Wastewater | COD or BOD load, treatment type, anaerobic steps, and whether biogas is metered |
| Biogas | Volume recovered, methane fraction, and whether it is flared, burned in a boiler, or vented |
| Refrigerants | Gas, charge, and measured top-up or a stated leak rate |
| Fire suppression | Agent, bank charge, and releases in the reporting year |
| SF6 | Switchgear inventory, nameplate kg, and top-up records |
| Electricity | Utility, tariff zone or grid region, kWh, and any contractual instrument. The factor year has to be chosen; none is stored for Pakistan |
| Steam and cooling | Purchased versus raised on site. If purchased: supplier, energy unit, and fuel the supplier fires. Cooling kWh or refrigeration-ton hours if a third party supplies it |

On-site boilers and power generation stay in stationary combustion. Putting that fuel into purchased steam would double-count. The heat engine already rejects on-site wording.

## Reporting consequence

A source that is “not implemented” contributes nothing. It must not be stored as zero. The screening copy already says missing data is not zero (`EpaCalculatorScreen` unresolved-source banner and `SourceApplicability` in `activity-based/types.ts`).

A Pakistan electricity month cannot be saved on the authoritative path today. The annual Scope 2 total should stay incomplete rather than fall back to 0.425. `buildReportingTotals` already withholds a grand total when verified Scope 2 cannot be loaded. That rule should be kept when the Pakistan factor is still missing.
