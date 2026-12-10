# Noventra requirements gap matrix

Discovery date: 1 December 2026. The matrix in the first half of this file is that discovery. The current code reading is the 9 December 2026 assessment at the end. Statuses in the first matrix use the EPA inventory at `/emission-calculator-epa` as the Noventra path. The UK calculator is recorded only where it changes the status. No new calculator was built in that pass.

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

## Phase F.0A — existing capability, 9 December 2026

Read-only check of frontend `199a549` and backend `a011f33`. No calculator was added, no factor was approved, and the 1 December database counts were not re-queried.

A file named “Noventra Scientific Methodology and Emission Factor Registers v1.2” was not in the repository, the Planetive resources folder, or Downloads. DESNZ flat-file v1.2 is a UK conversion-factor file and is not that register. This assessment uses:

- `Data Requirements by Milestone Noventra_26th Nov.xlsx` (Master Register, M1–M6, Matrix by Function, Decisions). It asks for operating records. It does not publish emission factors.
- `2026.12.01 ESG Data M1.xlsx`, sheets PRO-01, PRO-04 PX, PRO-04 AA, PRO-05, PRO-10, UTL-01, UTL-02, UTL-03, UTL-04, and UTL-06. This pass read headers and tag names. The numerical reconciliation is in Phase F.0B.
- The 1 December factor inventory and the implementation plan in this `docs/` set. Those counts and sheet defects stay historical evidence.
- Current engines, `fastapi_app/science/gaps.py`, and `fastapi_app/platform/modules/registry.py`.

Decision D-01 still asks Noventra to confirm the power-supply position. A note in the 1 December extract is not that confirmation. No Pakistan grid factor, carbon mass fraction, site gas analysis, or AR6 value is approved here.

Reusable industrial functions are the monthly activity save, facility record, stationary and mobile combustion, location-based electricity, purchased heat and steam, refrigerant leakage, AR5, and the partial annual report. Noventra-specific configuration is PTA production, paraxylene and acetic acid stock, the meter and historian list, K-Electric, site gas calorific value, the gas-turbine record, the oxidation carbon balance, effluent and biogas, fire suppression, SF6 nameplate, and intensity per tonne of PTA or per unit of revenue.

### Status

| # | Requirement | Status | Reuse |
| --- | --- | --- | --- |
| 1 | Monthly industrial production records | Missing | New operational store. Questionnaire text only. |
| 2 | Raw-material receipts, consumption and stock | Missing | New operational store. Not a combustion record. |
| 3 | Equipment and meter registration | Partial | Extend `facilities` and the activity source identity. No meter master exists. |
| 4 | Natural gas stationary combustion | Partial | `epa_stationary` for a matched EPA fuel and unit. Site composition is blocked. |
| 5 | Diesel stationary and mobile combustion | Partial | Same engines for EPA diesel names and units. Stock, issue, and kilograms are missing. |
| 6 | Gas turbine fuel and energy records | Partial | Fuel, if any, can use stationary combustion. Generation, hours, and status are missing. |
| 7 | Purchased electricity | Blocked | Location-based engine exists. No approved Pakistan or K-Electric factor. |
| 8 | Purchased heat and steam | Partial | Purchased-energy engine only. On-site steam stays with stationary fuel. |
| 9 | PTA off-gas process emissions | Blocked | Do not reuse flaring. Module `chem_pta_process` is planned. |
| 10 | Chemical carbon balance | Blocked | No mass-fraction or process-carbon method is loaded. |
| 11 | Industrial wastewater and biogas | Blocked | Named biomass-gas combustion only. Wastewater factors are not loaded. |
| 12 | Refrigerants, fire suppression and SF6 | Partial | Refrigerant engine only. Fire suppression is missing. SF6 is refused. |
| 13 | Scientific reference library and AR6 readiness | Partial | Library tables and AR5 exist. AR6 is named and refused. |
| 14 | Industrial emissions intensity and reporting | Partial | Partial inventory report exists. No production or revenue intensity. |

### 1. Monthly industrial production records — missing

The workbook item PRO-01 asks for monthly PTA tonnes reconciled to sales, dispatch, and the financial statements. The 1 December extract has columns `Month` and `MTD PTA Production (MT)`. The platform stores a production gap sentence only (`production_quantities` in `src/features/workspace/workspaceConfig.ts`). There is no production table, no tonnes-of-PTA API, and no screen. `app.emission_activities.quantity` is an emission activity quantity, not plant output. SASB RT-CH-000.A and the intensity denominator therefore have nowhere to go.

### 2. Raw-material receipts, consumption and stock — missing

PRO-04 asks for monthly paraxylene and acetic acid receipts, consumption, opening and closing stock, supplier, origin, mode, weighbridge, and tank gauging. PRO-05 asks for catalyst, hydrogen, other chemicals, packaging, and nitrogen. The extract has those stock and quantity columns. No raw-material, stock, or weighbridge table exists. These quantities are inputs to a later carbon balance and to Scope 3 category 1. They are not stationary-combustion rows.

### 3. Equipment and meter registration — partial

`facilities` stores name, country code, and status. `GET`, `POST`, and `PATCH /api/v1/facilities` are in `fastapi_app/platform/routers.py`. Stationary and mobile saves require an equipment type and can store an equipment or source identity on `app.emission_activities.raw`. Facility id is a column on that table. Frontend types are in `src/features/emission-calculator/scope1/activity-based/types.ts`: generator, boiler, heater, furnace, cooking, or other stationary; mobile kinds are road and non-road vehicles.

That is not a meter register. PRO-09, PRO-10, and MNT-03 ask for equipment ratings, running hours, a DCS tag list, and calibration certificates. The extract names boiler, steam, paraxylene, oxidation, off-gas, biogas, tank, cooling-water, and electricity tags. Those names are not loaded. There is no calibration, historian, or meter table.

### 4. Natural gas stationary combustion — partial

Reusable path: `calculate_stationary_combustion` and `save_epa_stationary_record`, `POST /api/v1/calc/epa/stationary` and `/records`. Frontend: `StationaryCombustionSection.tsx` and `src/api/calc.ts`. Module `corporate_stationary` is active. Period must be `YYYY-MM` inside the assessment year. Units are mmBtu, short ton, US gallon, and MMSCF. GWP is AR5 (CO2 1, CH4 28, N2O 265) from `fastapi_app/science/gwp.py`. Factors are the EPA fuel sheets, not a site analysis.

UTL-01 asks for monthly meter readings, supplier composition or calorific value, and consumption by user. The extract has `GCV (BTU/SCF)`, `CMs`, and `MMBTU`. Cubic metres and a site gross calorific value are not accepted units or an approved composition. `pakistan_fuel_composition` and `carbon_mass_fractions` in `science/gaps.py` stay open. The workbook’s later method note, fuel × NCV × emission factor, is not what the EPA engine does. Do not point this engine at `IPCC 1`.

### 5. Diesel stationary and mobile combustion — partial

The same stationary engine covers EPA distillate and diesel names in the allowed units. Mobile diesel uses `calculate_mobile_combustion`, `POST /api/v1/calc/epa/mobile` and `/records`, and `src/features/emission-calculator/scope1/activity-based/mobile/mobileFactorCatalog.ts`. On-road and non-road CH4/N2O sheets are separate from the CO2 fuel row. Litres convert on the mobile path. Module `corporate_mobile` is active.

UTL-02 asks for diesel purchase, stock, and issue to generators, fire pumps, vehicles, forklifts, and mobile equipment. The extract’s diesel column is kilograms. There is no stock ledger, fuel card, or logbook. A generator or fire-pump burn can be saved only as a stationary fuel quantity in an EPA unit. Vehicle diesel can be saved only when the fuel name and unit match the US mobile sheets. Blends stay refused.

### 6. Gas turbine fuel and energy records — partial

UTL-04 asks for discontinuation date, operating hours, fuel used, and, if the unit ran, capacity, generation by fuel, and emissions and water per MWh. The report methodology page has a static “Gas turbines” row that repeats the stationary-combustion description and cites GHG Protocol 1.1 (`src/utils/fullEmissionReportExport.ts`). There is no turbine table and no MWh or running-hours field.

If fuel was burned, that fuel can be a stationary combustion record and must not also be entered as purchased electricity. Generation and the Scope 1 / Scope 2 split stay unresolved until D-01 is confirmed. The extract contains a turbine-status note; this assessment does not treat that note as the confirmed boundary. On-site solar and battery (UTL-05) are also absent. Self-consumed solar is not given a zero factor here.

### 7. Purchased electricity — blocked

`calculate_location_electricity` and `POST /api/v1/calc/scope2/electricity` plus `/records` are mounted. The engine returns `missing_factor` and does not save when no verified row matches country, grid, and year. Module `corporate_electricity` is active for location-based methods. `market_based_electricity` is deferred. UK DESNZ remains a United Kingdom factor and is rejected for this plant. The legacy 0.425 constant stays off this path.

UTL-03 asks for K-Electric bills, plant and sub-meter readings, demand, and imports, including peak and off-peak units in the extract. No K-Electric or Pakistan grid row is approved. `pakistan_grid_electricity` remains an open requirement with no value. Contractual instruments (UTL-08) do not create a market-based total.

### 8. Purchased heat and steam — partial

`calculate_purchased_heat_steam` and `POST /api/v1/calc/scope2/heat-steam` plus `/records` calculate purchased energy from EPA Table 7 constants: 66.33 kg CO2, 1.25 g CH4, and 0.125 g N2O per mmBtu, AR5, US natural gas at 80 percent efficiency, mmBtu only. On-site wording is refused. Purchased cooling is deferred in `reportingTotals.ts`. UK district heat is not used. Module `corporate_heat_steam` is active for the purchased methods.

UTL-06 in the client register is boiler, heater, and on-site steam generation, not steam bought from another organization. That fuel belongs in stationary combustion. Steam tonnes in the extract are not a purchased-heat quantity and must not be sent through Table 7. A supplier-specific factor would need its own verified row. None is stored.

### 9. PTA off-gas process emissions — blocked

PRO-08 asks for thermal or catalytic oxidiser design and off-gas flow and analyser logs. The extract names reactor off-gas CO2, O2, and CO tags. `chem_pta_process` is planned, has no method, and a grant cannot make it reportable. `IndustrialOtherSection.tsx` still lists process emissions as not covered. `POST /api/v1/calc/ipcc/flaring` accepts an oil-and-gas composition and ideal-gas volume. Module `og_flaring_venting` is preview, oil and gas only, and `buildReportingTotals` does not add it. Flaring is not PTA oxidation off-gas. No destruction efficiency or CEMS import exists. `pta_process` in `science/gaps.py` stays open.

### 10. Chemical carbon balance — blocked

The workbook reuses PRO-04 at milestone 4 as the carbon mass balance for oxidation off-gas, and PRO-06 as carbon in by-products, residues, and effluent. The implementation plan’s preferred method, after client data, is carbon in paraxylene and net acetic acid, minus carbon in PTA and measured by-products. No p-xylene, acetic acid, or terephthalic acid term exists in `fastapi_app/ghg_calc`. `calculate_ipcc_industry` is quantity times a client factor and is not the PTA method. `IPCC 2 Industrial` remains CH4/N2O technology data with the column defects recorded on 1 December. It is not a PTA factor. `carbon_mass_fractions` has no approved value for natural gas, furnace oil, naphtha, or fuel oil, and none for paraxylene or acetic acid either.

### 11. Industrial wastewater and biogas — blocked

HSE-06 asks for effluent flow, influent and effluent COD, biogas volume and methane content, and whether biogas is used or flared. The extract names biogas-flow and effluent-feed tags. `shared_wastewater` is planned. No COD, BOD, MCF, or industrial effluent nitrogen calculation exists. `ref.waste` is the solid-waste sheet used by Scope 3, not IPCC wastewater. `industrial_wastewater` in `science/gaps.py` stays open.

Combustion of the named fuels Landfill Gas and Other Biomass Gases is biogenic in `classify_stationary_fuel`: CO2 outside Scope 1, CH4 and N2O inside. An unnamed wastewater biogas is `needs_review` and is not saved. There is no digester balance and no recovery credit. Mapping this plant’s biogas onto those EPA names requires a composition that has not been supplied.

### 12. Refrigerants, fire suppression and SF6 — partial

`calculate_refrigerant_leakage`, `POST /api/v1/calc/epa/refrigerant-leakage` and `/records`, and `LeaksReleasesSection.tsx` cover HVAC and process-chiller leakage: measured kilograms or charge times a user rate, AR5, blends from `epa_refrigerant_gwp`, and pure HFCs from the code allowlist. The leakage rate is not an EPA factor. Module `corporate_refrigerants` is active. MNT-01’s inventory, charge, and top-up records are not a stored equipment register.

Fire-suppression gases are listed as not covered. The refrigerant function’s exclusion map refuses SF6, NF3, and the listed PFCs. `shared_sf6` is planned. `sf6_nameplate` stays open. MNT-02’s nameplate, top-up, and retirement method does not exist.

### 13. Scientific reference library and AR6 readiness — partial

Schema, not a fresh database count: `ref.factor_datasets`, `ref.factor_rows`, `ref.factor_library_entries`, and `ref.factor_library_audit` (`fastapi_app/factor_models.py`, `fastapi_app/factor_library_models.py`). The 1 December inventory remains the last read: 43 datasets, 6,352 factor rows, and 2 approved library entries. It was not refreshed. Open requirements in `science/gaps.py` are identifiers only: Pakistan grid electricity, AR6, PTA process, industrial wastewater, Pakistan fuel composition, carbon mass fractions, SF6 nameplate, purchased cooling, and market-based electricity.

AR5 is selectable. AR6 is named in `gwp.py` and `require_gwp("AR6")` rejects it. No AR6 number is stored. Saved results stay on their stored edition. This pass does not activate AR6.

### 14. Industrial emissions intensity and reporting — partial

`buildReportingTotals` and `fullEmissionReportExport.ts` report recorded Scope 1, keep a grand total partial when required sources are missing, and label a short action list “Priority Actions”. The methodology page includes stationary combustion, a static gas-turbine row, mobile combustion, fugitive emissions, and purchased electricity. Missing sources are not stored as zero.

The workbook’s intensity metrics need PTA tonnes (RT-CH-000.A) and revenue (IFRS S2 and RT-CH revenue shares). Neither denominator is stored. PCAF sector intensity and blocked Scope 3 average-data intensity are different calculations and are not a plant intensity. No SASB chemical metric is calculated.

### Gaps that gate a calculator

These remain client or scientific gates. None is filled by the current code.

| Gate | Still required before a method is selected |
| --- | --- |
| Production and stock | Monthly PTA tonnes and paraxylene / acetic acid receipts, consumption, and stock, with the reconciliation the workbook describes |
| Meters | Meter list, calibration, and which tag is the billing source |
| Natural gas | Quantity, unit, and a composition or calorific value that can be reviewed. EPA natural gas is not that review |
| Diesel | Purchase, stock, issue, and the unit actually metered |
| Power boundary | Confirmed turbine status and what was generated or imported |
| Electricity | Utility, region, kWh, and a sourced grid factor stored as a verified row |
| Steam | Purchased versus raised on site. On-site fuel stays in stationary combustion |
| PTA carbon | Chosen tier, process quantities, and measured by-product carbon. No mass fraction is approved |
| Off-gas | Analyser or stack evidence, or a statement that it does not exist |
| Wastewater | COD or BOD, treatment path, biogas volume, methane fraction, and fate |
| Fugitive gases | Refrigerant charge and top-up; fire-suppression releases; SF6 nameplate and top-up |
| Intensity | The same production and revenue series used in the financial statements |
| AR6 | A verified 100-year register. It is not loaded |

Flaring stays outside the verified total. IPCC 2 Industrial stays unused for PTA. DESNZ UK electricity and district heat stay unused for this plant. The 0.425 shortcut stays unused. Unimplemented sources stay absent rather than zero.

The F.0A source note that the v1.2 register was absent was true for that pass. The register is now in `docs/noventra/` and is reviewed in F.0B. It is a technical review draft. Its factor tables are not approved.

## Phase F.0B — operational data, 9 December 2026

Read-only reconciliation of `docs/noventra/2026.12.01 ESG Data M1.xlsx` against the 26 November milestone register and `docs/noventra/Rethink Carbon - Noventra Scientific and Emission Factor Registers v1.2.docx`. The workbook was not edited. No emission quantity was calculated and no factor was approved. Platform status in the F.0A table is unchanged: these records are client files, not stored operational entities.

Excel month values are calendar dates on the first of the month. One row is one calendar month. Values that rise and fall are monthly quantities. The electricity off-peak and on-peak columns are the exception: from February 2025 they behave as running meter registers.

### Dataset coverage

| Dataset | What the columns are | Period present | Unit as labeled | Shape |
| --- | --- | --- | --- | --- |
| PRO-01 PTA | Month, MTD PTA Production | Jan 2025–Oct 2026, 22 months, no gaps | MT | Monthly actual, confirmed by the client. The MTD label is not a running total. |
| PRO-04 first table | Receipts, consumption, opening stock, closing stock | Same 22 months | MT | Paraxylene, confirmed. |
| PRO-04 second table | Same four columns | Same 22 months | MT | Acetic acid, confirmed. |
| PRO-05 | CoAc, MnAc, HBr, soda ash, hydrogen, nitrogen | Same 22 months | kg, except nitrogen in MT | One quantity per material. No stock columns. |
| PRO-10 | Tag and description | No time series | None | 32 tags. Names only. |
| UTL-01 | CMs, GCV, MMBTU | Jan 2025–Oct 2026, 22 months | m³, BTU/SCF, MMBtu | Monthly. GCV is labeled gross. |
| UTL-02 | Consumption | 17 months inside that window | Kg | Monthly. Sheet order is not chronological. |
| UTL-03 | Total Units, Off Peak, On Peak | Jan 2025–Nov 2026, 23 months | Unit name not on the sheet | Total is monthly. Off Peak and On Peak are cumulative registers. |
| UTL-04 | CMs, GCV, MMBTU, running hours, power | Numbers for Jan–Mar 2025. Apr 2025–Oct 2026 are dashes | Same gas units, hours, MWh | The March row states the turbine was offlined on 27 March 2025. |
| UTL-06 | UTL-01 gas columns plus steam generation | Jan 2025–Oct 2026 | Gas units plus MT steam | Gas figures match UTL-01 at the stored precision. |

No sheet repeats a month inside itself. November 2026 appears only on UTL-03. Diesel is missing February 2025, March 2025, June 2026, July 2026 and October 2026. PRO-10 has no readings. Supplier, invoice, calibration, purity and data-owner fields are absent from every sheet.

PTA for the 22 months sums to 619,647 MT. Months well below the surrounding 36,000–45,000 MT band are April 2025 (10,275), August 2025 (4,220), December 2025 (20,776), February 2026 (13,757), April 2026 (18,356), June 2026 (17,274), July 2026 (21,817), August 2026 (14,460) and October 2026 (2,796). The client attributes low production months to plant outages. The file has no outage log, so those months are not individually classified here. May 2026 (30,136) and September 2026 (31,189) are also below that band.

Paraxylene receipts sum to 409,397.71 MT and consumption to 410,428.48 MT. Acetic acid receipts sum to 21,788.29 MT and consumption to 22,009.00 MT. Opening stock plus receipts minus consumption equals closing stock in every month, to about 10⁻¹² MT, and each opening stock equals the previous closing stock. The consumption column is therefore the inventory movement already implied by receipts and stock. The client confirmed that this consumption includes production losses. Losses are inside that movement. There is no separate loss column.

Diesel sums to 2,738,454 kg over the 17 recorded months. January 2025 is 15,454 kg. The next recorded months, April and May 2025, are 120,000 kg and 270,000 kg.

### Reconciliation flags

These are differences in the supplied cells. They were not corrected.

**UTL-01 and UTL-06 gas.** Cubic metres, GCV and MMBtu are the same numbers on both sheets in all 22 months. UTL-06 adds steam tonnes. Identical values are consistent with one gas series placed on two sheets. They do not by themselves prove a single meter, and they are not treated here as a duplicate emission source. The series is also not large enough to contain the turbine gas: in January–March 2025 the turbine volume is about 19, 12 and 11 times the UTL-01 volume. UTL-01 is therefore a different recorded quantity from UTL-04. Whether any further gas stream is missing remains open.

**Volume, GCV and MMBtu.** For every UTL-01 and UTL-06 row, MMBtu equals cubic metres × GCV × 35.494347525 / 1,000,000. The same identity holds for the three turbine rows with 35.493906584. The two conventions differ by about 0.0012 percent. Both differ from the international 35.3147 standard cubic feet per cubic metre. January–March 2025 GCV values carry long decimal tails; from April 2025 the GCV is stored to two decimal places and the energy column still matches the identity exactly. The energy column is calculated from volume and GCV. It is not an independent meter reading. The header labels the calorific value as GCV. The v1.2 method S1-01 requires the NCV and HHV basis to stay distinct. That basis is not resolved by this identity.

**Steam against gas.** Steam per MMBtu of the matched gas series runs from 0.309 tonnes in January 2025 to 0.515 tonnes in December 2025. Steam tonnes are not a fixed restatement of the gas energy, so they cannot stand in for the gas quantity. UTL-06 remains on-site boiler steam, which the purchased-heat method does not accept.

**Turbine overlap.** The turbine fuel, hours and MWh exist only for January–March 2025 (17,787 MWh, 16,399 MWh and 16,536 MWh). Later months are dashes, not zeros and not blank rows. March running hours are 638, which sits within a month that ends on the recorded offline date. Purchased electricity is 776,000, 534,000 and 248,000 units in those three months, then 12,340,000 units in May 2025 while PTA production stays near 40,000 MT. That pattern agrees with the offline note. It does not prove the Scope 1 and Scope 2 boundary, and the turbine fuel is kept as its own series.

**Diesel.** Seventeen unique months, five gaps, no second row for the same month, and no stationary versus mobile split. The diesel tank tag `LT4921.AI` has no readings. Kilograms are the labeled unit. The current stationary engine accepts US gallons, short tons, mmBtu and MMSCF, so these kilograms are not yet an engine input.

**Electricity.** From February 2025 through December 2025, and from March 2026 through November 2026, the monthly total equals the change in Off Peak plus the change in On Peak exactly. January 2025 has no prior register, so its 776,000 total cannot be checked. The On Peak to Off Peak change is about one to five, so the two registers read as a tariff split of one consumption total, stored as running totals. January 2026 On Peak is 297,944,000. December 2025 is 28,529,000 and February 2026 is 32,576,000. Replacing 297,944,000 with 29,794,000 makes both January and February totals match the register changes exactly. The cell was not changed. November 2026 is 895,000 units and has no companion row on the other sheets. The sheet never names kWh.

**Production and materials.** Paraxylene consumption per tonne of PTA stays near 0.66 in most months. August 2025, the lowest 2025 production month, is 0.695. Acetic acid per tonne of PTA stays near 0.033 to 0.046. Consumption moves with production, including the low months. PRO-05 nitrogen is an explicit 0 in January 2025 and May 2025, and soda ash is an explicit 0 in October 2026. Those zeros are recorded numbers, not empty cells. Soda ash is otherwise in round tens of thousands of kilograms, while the catalyst quantities have long decimal tails. PRO-05 has no receipt or stock columns, so the stock identity cannot be repeated there.

**Tags.** The list includes boiler burners, boiler steam flow, paraxylene flow, purification feed and density, PAC suction air, cooling water, biogas flow, AETP feed, oxidation reactor feed, two power lines, tank levels, reactor off-gas CO2, O2 and CO, and first-crystallizer O2 and CO2. It does not include a dedicated outlet off-gas flow transmitter, which matches the client confirmation that those transmitters are absent. It also does not name a crystallizer inlet-air flow tag, although the client confirmed that flow is measured. Readings for all of these tags are still being collected. Tag names do not quantify a stream.

### Confirmed and still unresolved

Confirmed for design, and not repeated as open questions: PTA figures are actual monthly production; low production months are plant outages; the first PRO-04 table is paraxylene and the second is acetic acid; reported consumption includes production losses; off-gas concentration measurements exist; reactor and crystallizer inlet air flow is measured; dedicated outlet off-gas flow transmitters are absent; historical DCS readings are being collected.

Still unresolved, including items the client has already marked unresolved:

| Item | Position |
| --- | --- |
| Internal recycling of acetic acid or other streams | Unresolved. Inventory consumption is not confirmed fresh feed. |
| UTL-01, UTL-06 and UTL-04 meter boundaries | Same gas numbers on UTL-01 and UTL-06. Turbine volume is a larger, separate series. The boundary is not confirmed. |
| Gas reference conditions | GCV is labeled. The cubic-foot factor is a constant in the sheet, not a verified standard condition. |
| Diesel end use and five missing months | Quantity exists. Stationary, fire-pump and mobile shares do not. |
| Electricity unit and the January 2026 On Peak cell | Registers reconcile except that cell and the opening month. |
| November 2026 | Electricity only. |
| Outlet off-gas flow | Transmitters are absent. Inlet air and concentrations are not a substitute flow in this assessment. |
| Crystallizer inlet-air tag | Measurement is confirmed. The tag is not in PRO-10. |
| DCS history | Being collected. No sample values are in this workbook. |
| By-products, residues, effluent carbon, purity | Not in the workbook. Required before a carbon balance. |
| Wastewater, biogas fate, refrigerants, fire suppression, SF6, purchased heat or cooling, solar | Not in this extract. |
| Pakistan grid factor and AR6 | Named in v1.2 as open. No candidate in that draft is approved. |

The v1.2 register remains the method and factor draft: S1-01 to S1-11 and S2-01 to S2-04, with QC-01 to QC-15. Appendix A had already described this workbook at header level. Appendix B remains the list of records still to collect. F.0B adds the numerical checks Appendix A did not contain. The draft’s IPCC, wastewater and Pakistan electricity figures stay unapproved, as the draft itself says.

### Reusable operational structure

Operational records stay separate from `app.emission_activities`. A calculation may cite an operational row. It does not overwrite it. No table is proposed for implementation in this pass.

| Entity | Holds | Noventra mapping | Quality rule |
| --- | --- | --- | --- |
| Reporting period | Calendar month, facility, source file | Jan 2025–Oct 2026, plus the lone Nov 2026 electricity row | One row per subject per month. A dash is stored as no operation, distinct from a blank and from zero. |
| Production quantity | Product, monthly quantity, unit, basis | PTA, monthly actual, MT | MTD is a label here, not a cumulative measure. |
| Material movement | Material, receipts, consumption, opening, closing, unit, loss basis, recycling status | PX and AA in MT. Consumption includes losses. Recycling unresolved. | Flag a broken stock identity. Do not replace consumption with the identity. |
| Material use | Material, quantity, unit, when stock is absent | PRO-05. Nitrogen stays in MT. Explicit zeros stay zeros. | Do not invent opening stock. |
| Equipment | Class, name, status, status date | Boilers A and B, burners, turbine, tanks named on the tags | Turbine status is equipment history. The 27 March 2025 note is evidence on that history. |
| Meter or data source | Tag or bill identifier, medium, unit, reading type, location | PRO-10 tags. UTL columns are monthly or cumulative sources. | Concentration, inlet flow, tank level and cumulative electricity stay different reading types. |
| Fuel quantity | Volume, calorific value, basis, energy, equipment or meter | UTL-01 / UTL-06 gas once the boundary is confirmed. UTL-04 for Jan–Mar 2025. UTL-02 kilograms. | Keep volume, GCV and energy together. A shared series is one fuel quantity with two sheet references, after the boundary is confirmed. |
| Electricity quantity | Role, monthly quantity, register end readings | Purchased total plus off-peak and on-peak registers. Turbine MWh and hours are generated electricity, not purchased. | Reconcile monthly total to register movement and flag the exception. Do not collapse the registers into the total. |
| Process stream | Tag, role, whether a transmitter exists | Off-gas concentrations exist. Outlet flow transmitters are absent. Inlet air is measured. Readings are pending. | A missing transmitter stays a stated gap. It is not entered as zero flow. |
| Evidence and data quality | File, sheet, as-reported value, check, result | This workbook and the flags above | Checks annotate. They do not edit the source value. |

Emission results remain the existing assessment and activity records. They store the method, factor and retained edition. They do not become the production, stock or meter register.

### Blockers that remain

The workbook supplies monthly PTA, paraxylene, acetic acid, other materials, boiler gas, three months of turbine fuel and power, partial diesel, and purchased-electricity totals. These platform gaps and scientific gates still block a calculator:

- No operational tables exist for production, stock, meters, fuel series or electricity registers.
- Recycling treatment, purity, by-products and effluent carbon are unresolved, so the carbon balance has no complete stream list.
- Outlet off-gas flow is not measured by a dedicated transmitter, and historian values are not in the file.
- Gas meter boundaries and reference conditions are unresolved. The MMBtu column is a calculated companion of volume and GCV.
- Diesel end use and five months are unresolved.
- The January 2026 electricity register is inconsistent until the source cell is explained.
- No approved Pakistan grid factor, site gas composition, carbon mass fraction, wastewater factor or AR6 value is loaded.
- On-site steam stays out of purchased heat. Purchased cooling and market-based electricity stay deferred.

Missing wastewater, refrigerant, fire-suppression and SF6 records stay absent. They are not entered as zero.

## Phase F.0C — requirements and implementation design, 9 December 2026

Design only, from frontend `199a549`, backend `a011f33`, and the F.0A and F.0B findings. No schema, formula, factor, or AR6 change. The F.0B coverage and reconciliation stand. Two F.0B design notes are superseded here: a month may hold many equipment, meter, and transaction rows, and a dash stays an unresolved token until a person confirms that it means no operation.

Reusable industrial functionality is the organization and facility tenancy, the module grant, the operational entities, the import and review workflow, and the existing corporate calculators. Noventra-specific configuration is the product and material catalog, the equipment and tag names, the M1 workbook column map, and the quality checks for that map. Those are data, not a separate application.

### Requirements baseline

| Requirement | Reuse | Extension | Client data on hand | Still outstanding | Scientific dependency | Phase | Acceptance |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Monthly production | Facility and reporting year | Product catalog and monthly production rows | PTA, monthly actual, Jan 2025–Oct 2026 | Outage log and financial reconciliation | None for storage. Intensity uses this quantity later | F.2B | A facility can store more than one production row in a month. One may be selected. The source text is kept. |
| Materials and stock | Same tenancy | Material catalog, receipts, consumption, stock, and use | PX, acetic acid, and PRO-05 quantities | Recycling treatment, purity, by-products | Carbon fractions remain unapproved. Storage does not apply them | F.2B | Stock identity is flagged, not rewritten. Losses stay inside the reported consumption. |
| Equipment and meters | `facilities` | Equipment, status history, meters, transmitter state | Tag names, boiler and tank labels, turbine offline note | Calibration, which tag is the billing source, crystallizer inlet-air tag | None | F.2A | Several meters can belong to one equipment item. Status history does not delete the prior status. |
| Natural gas | `epa_stationary` later | Fuel rows holding volume, GCV, and energy separately | UTL-01 and the same figures on UTL-06 | Physical meter boundary and reference conditions | HHV/NCV research. No factor approved in F.2 | F.2C after F.2A | The two sheets remain two series until the boundary is confirmed. |
| Diesel | `epa_mobile` and stationary later | Mass-based fuel rows | 17 months in kg | End use and five missing months | Mass-based and equipment-specific research | F.2C | Kilograms are stored as reported. The EPA unit conversion is not applied in F.2. |
| Gas turbine | Stationary fuel and generated electricity stay different roles | Equipment status plus fuel and generation rows | Jan–Mar 2025 fuel, hours, and MWh. Later cells are dashes | Confirmation that later dashes mean no operation | Same gas-basis research. No emission split in F.2 | F.2A status, F.2C quantities | Dashes are not stored as confirmed no operation. |
| Purchased electricity | Location-based calculator later | Monthly total plus cumulative registers | UTL-03 through Nov 2026 | Unit name, and an explanation of the January 2026 On Peak cell | Pakistan grid research. The calculator stays blocked | F.2C | The January 2026 cell is stored as reported and flagged. |
| On-site steam | Purchased-heat engine remains unused for this steam | Steam quantity beside the boiler fuel series | UTL-06 steam tonnes | Purchased-versus-on-site confirmation for any third-party steam | None for storage. Table 7 is not applied | F.2C | Steam is not written as a purchased-heat activity. |
| PTA off-gas | Planned `chem_pta_process` only | Stream tags and transmitter state | Concentration tag names. Inlet air is confirmed measured | Historian values, outlet-flow method, release boundary | Off-gas research. Calculation remains blocked | F.2A registers tags only | No process-emission activity is created. |
| Carbon balance | None | Material movements are the future inputs | PX and acetic acid movements | Recycling, purity, by-products, effluent carbon | Chemical properties, unapproved | After F.2B and a validated method | F.2 does not calculate residual carbon. |
| Wastewater and biogas | Named biomass-gas combustion only | Stream tags for biogas and effluent feed | Tag names | COD, nitrogen, methane fraction, fate | IPCC 2019 factors, unapproved | F.2A tags only | Absent measurements stay absent. |
| Refrigerants, fire suppression, SF6 | Refrigerant engine. SF6 stays refused | Equipment class can represent them when inventories arrive | None in this extract | Inventories, top-up, and whether SF6 exists | GWP library research. AR6 is not activated | Later than F.2 | F.2A does not add an SF6 method. |
| Reference library and AR6 | `ref` factor tables and AR5 | Research tasks only | v1.2 draft | Verified extracts and approval | Each task below | Independent of F.2 | No new approved factor row. |
| Intensity and reporting | Partial annual report | Production rows are the future denominator | PTA tonnes | Revenue series and the reporting year decision | None until an inventory exists | After accepted production and emission rows | The report does not show a PTA intensity in F.2. |
| Import and review | Organization permissions | Workbook template, preview, provenance, corrections | The M1 workbook | A reviewed meaning for dashes and for the gas boundary | QC checks only. No factors | F.2D | Repeat imports do not duplicate unchanged cells or overwrite an accepted value. |

### Operational data model

All rows belong to an organization and are read through the existing organization context. A facility row must belong to that organization. Equipment, meters, and monthly quantities require a facility. Production and materials are facility quantities, so two sites of one organization stay apart.

A monthly subject may have many rows. Uniqueness is the source identity, not the month. F.2D first keyed an imported cell by organization, facility, mapping name, record type, worksheet, cell reference, and field. F.2E replaces that rule. The accepted identity is organization, facility, mapping name, record type, worksheet, business row key, and field. The cell reference stays as provenance and may repeat. The file hash identifies the workbook version and is not part of the row identity. The same business key with the same text is ignored on a later import and does not replace the stored evidence. The same business key with different text opens a pending revision and leaves the accepted value in place. A row that cannot be matched to one accepted record is held for review and does not change an accepted quantity. At most one row for a defined subject may be marked selected for later calculation. The other rows remain.

| Record | Required relationships | What may repeat | Revision |
| --- | --- | --- | --- |
| Equipment | Organization, facility, stable code | Many items per facility | Code is unique per facility. Renames are revisions |
| Equipment status | Equipment, effective date, status, evidence | Many dates per item | Prior status rows stay |
| Meter or data source | Organization, facility, source key. Equipment is optional | Many meters per equipment | Source key is unique per organization |
| Product and production | Facility, product, period, quantity, basis, unit text | Many rows per product per month | Selected flag is separate from the stored quantity |
| Material movement | Facility, material, period, movement type, quantity, unit | Many receipts or issues in one month | Stock check compares movements. It does not replace them |
| Fuel quantity | Facility, meter or series, period, fuel | Many meters and many series | Volume, calorific value, basis, and energy are separate fields |
| Electricity | Facility, role purchased or generated, period | Many meters. Registers are child readings | Monthly total and register end values stay separate |
| Process stream | Meter, role, transmitter state | Many tags per stream | Absent transmitter is a state, not a zero reading |
| Evidence | File hash, worksheet, cell, original text, parsed value, mapping version, linked record | Many files per record | Original text stays until an authorized revision replaces the accepted value |
| Quality review | Linked record, check, result, actor | Many checks per record | A review note does not change the quantity |
| Calculation link | Operational row, future emission activity, method | A later recalculation adds a link | F.2 does not create emission activities |

Value status is one of: as reported, missing, explicit zero, unknown, no operation confirmed, or token unresolved. An empty cell is missing. A numeric zero is an explicit zero. The word unknown stays unknown. A dash is token unresolved. No-operation confirmed is available only after an authorized person records that meaning. Corrections store the actor, the reason, and the previous revision. The January 2026 electricity quantity is not a candidate for an automatic correction.

UTL-01 and UTL-06 are imported as separate fuel series. A quality check may mark them as a candidate pair. The pair stays unconfirmed until the physical source boundary is known. Permissions use a reusable operations module with view and edit. Existing calculator modules keep calculate. Edit can create records and corrections. Calculate remains the only action that can later write an emission activity, and only from a selected row whose review is accepted.

### Import and validation

The workflow is reusable. The Noventra M1 workbook is one saved column map.

1. Upload stores the file bytes and hash. Preview parses that stored file and writes no accepted operational row.
2. The column map is configuration: name, record type, worksheet, header row, and field-to-column entries. The user can change it and preview again.
3. Preview shows worksheets, facility and periods, mapped and unmapped columns, parsed quantities and original units, missing and invalid cells, suspected duplicates, and stock and electricity reconciliation flags.
4. Commit writes the original text, the parsed value, the file, the worksheet, and the cell. A formula is stored as formula text, separate from any cached value already in the file. An uncached formula stays null and is not stored as zero.
5. A repeated import of unchanged cells does nothing. A changed cell becomes a pending revision. The accepted value stays until an editor accepts the revision with a reason.

Unit validation accepts the unit written in the source and rejects a silent conversion. Stock reconciliation compares opening, receipts, consumption, and closing and records a flag. Electricity reconciliation compares the monthly total with the movement of each register and records a flag. The January 2026 exception is that kind of flag. Missing months stay missing. They are not filled with zero.

### Workspace

Add one operations area to the existing workspace, shown when the operations module is granted. The first screens are equipment, meters, production, materials, utilities, and import review. They use the organization and facility already selected in the workspace. They do not add a Noventra-named route or a parallel application.

The existing stationary, mobile, and location-electricity screens gain a source picker. The picker lists accepted, selected operational rows for that facility and period. Choosing one fills quantity, unit, period, facility, and equipment. The person can see those values. Save still uses the current calculator endpoint. The future calculation link points from the operational row to the emission activity. Rows that are pending, flagged without acceptance, or token unresolved do not appear in the picker. Manual entry stays available for organizations that do not use the operations module.

### Scientific work, separate from F.2

Each task is research. None approves a factor or changes `gwp.py`.

| Task | Question | Stays blocked until |
| --- | --- | --- |
| AR6 100-year GWP | Which published values and corrections apply | A reviewed register exists. AR6 remains unselectable |
| Natural gas HHV and NCV | How the labeled GCV and the sheet’s volume-to-energy identity relate to an approved factor basis | The basis and reference conditions are reviewed |
| Diesel mass and equipment | How kilograms map to stationary and mobile methods, by equipment | End use is known and a factor is reviewed |
| Pakistan location-based electricity | Which publication, year, region, and boundary fit the existing selector | A verified row is approved. F.2 does not insert one |
| Chemical and gas properties | Which properties a future carbon balance or off-gas method would cite | Properties are reviewed. They are not coded in F.2 |
| PTA off-gas | Whether a measurement method can work without dedicated outlet flow, and where the release boundary sits | That method and the release boundaries are validated. No PTA calculation is in F.2 |

Purchased cooling and market-based electricity remain deferred.

### F.2 acceptance

| Task | Accepted when |
| --- | --- |
| F.2A | An organization can record equipment, more than one status, and more than one meter. A second organization cannot read them. Process tags can be registered with transmitter state. No fuel, production, or emission row is required. |
| F.2B | PTA and the raw materials can be stored for a facility and month, with more than one movement in that month. A broken stock identity remains visible on the reported numbers. |
| F.2C | Fuel keeps volume, calorific value, and energy. Purchased electricity keeps the monthly total and the registers. Generated electricity is a different role. UTL-01 and UTL-06 are not merged. The January 2026 value is unchanged and flagged. |
| F.2D | Preview precedes commit. Original text and provenance are stored. A dash stays unresolved. An unchanged re-import adds no row. A changed cell does not replace an accepted value without an authorized correction. |

### Recommendation

GO for F.2A as an independent development task. It uses the existing organization and facility model, and it does not import quantities, interpret dashes, merge gas series, correct electricity, approve a factor, or calculate emissions.

NO-GO for starting F.2C before F.2A, for starting F.2D before F.2A–F.2C, and for any calculator, PTA method, AR6 activation, or Pakistan factor approval inside F.2.

## Phase F.2A — equipment and meter register, implemented locally 9 December 2026

F.2A is built on the local checkpoints frontend `199a549` and backend `a011f33`. It is not deployed. The F.0B statement that no operational tables exist is now historical for equipment and meters only. Fuel and electricity tables are still absent. Production and material records are in the F.2B section below.

| Item | Implementation |
| --- | --- |
| Migration | `0029_industrial_register.sql`, with `0029_industrial_register_rollback.sql`. Rollback refuses to drop the tables while any row exists. |
| Tables | `industrial_equipment`, `industrial_equipment_status`, `industrial_meters`, `industrial_process_streams`. No quantity columns. |
| Security | Forced RLS. `app.membership_can_edit` allows an editor or user with `can_edit_activities` and refuses a viewer. No delete policy succeeds: a before-delete trigger keeps the row. Composite facility and equipment keys stay inside the organization. |
| Module | `industrial_operations`. Active, no methods, not reporting-eligible. Recommendations do not grant it. |
| API | `GET`/`POST /api/v1/operations/equipment`, `.../equipment/{id}/status`, `.../meters`, `.../streams`. Delete returns 405. |
| Screen | `/workspace/operations`, shown only when the module is entitled. Equipment, meters, status history, site filter, and equipment links. Loading, empty, error, and not-enabled states are present. |
| Tests | Backend register and disposable PostgreSQL tests passed. Frontend register rules and workspace navigation tests passed. No new TypeScript diagnostics beyond the existing TS5103 baseline. |
| Browser | Synthetic Plant Ltd on disposable PostgreSQL: boiler created, steam meter `SYN-STEAM` linked to it, status history kept operating and offline, the other site showed neither row, and a viewer could read without an add action. Emission activity count stayed 0. |

An absent transmitter is recorded on a process stream and does not receive a fabricated meter identifier or a zero flow. The measurement unit is required and is not replaced with a default. The literal unit `unknown` is stored only when the client sends it.

The older plan sentence that said this work would not add tables is superseded for the F.2A register tables, the F.2B production and material tables, the F.2C fuel and electricity tables, and the F.2D import tables in the section below. That sentence is not superseded for calculator tables.

## Phase F.2B — production and materials register, implemented locally 10 December 2026

F.2B continues from the uncommitted F.2A register. It is not deployed and has not been applied outside disposable local PostgreSQL.

| Item | Implementation |
| --- | --- |
| Migration | `0030_industrial_production_materials.sql`, with `0030_industrial_production_materials_rollback.sql`. Rollback refuses while any production or material row exists and does not drop the equipment tables or the functions owned by 0029. |
| Tables | `industrial_products`, `industrial_materials`, `industrial_production_records`, `industrial_material_movements`, `industrial_operational_notes`. Many production rows and movements may share one facility and month. One selected production row is allowed for a product, facility, and period. |
| Quantities | Reported values keep their original unit. Explicit zero stores 0 with a unit. Missing, unknown, and not applicable store no number. Fresh, recycled, and unknown quantities are not added into one feed. |
| Reconciliation | Computed on read for one facility, period, inventory boundary, and compatible unit. Opening + receipts − consumption = closing, with transfers and adjustments. A difference is flagged. Reported numbers are not rewritten. Reported consumption is not replaced by inferred consumption. Losses are not treated as emissions. |
| Security | Same `industrial_operations` entitlement and forced RLS. Editors with `can_edit_activities` write. Viewers read. Product, material, facility, and record references must belong to the current organization. Delete returns 405 and the retention trigger keeps the row. Quality, remark, and selected changes are appended to `industrial_operational_notes`. |
| API | `GET`/`POST /api/v1/operations/products`, `.../materials`, `.../production`, `.../material-movements`, `GET /api/v1/operations/reconciliation`, `PATCH` on a production row or movement for quality, remark, and, for production, the selected flag. History is `GET .../history`. Delete returns 405. |
| Screen | `/workspace/operations` gains Production and materials beside the equipment view. It has product and material registers, production records, movements, stock status, and facility and month filters. Loading, empty, error, and not-enabled states stay. No customer product or material is hardcoded. |
| Tests | `tests/test_phase_f2b_register.py` and `tests/test_phase_f2b_postgres.py` passed, including the retained F.2A register tests. Frontend `operations/rules.test.ts` and `workspaceConfig.test.ts` passed (10 tests). The existing TS5103 baseline is unchanged. The touched frontend files added no further diagnostics under a temporary `--ignoreDeprecations 5.0` check. |
| Browser | Synthetic Operations Ltd on disposable PostgreSQL: product `SYN-RESIN`, production `12.50 t` for February 2026, material `SYN-FEED`, two receipts plus opening, consumption, and a closing stock of 11 kg. The screen flagged a discrepancy and left 11 unchanged against an expected closing of 13. Site B showed neither the production row nor the movements. A viewer could read them and had no add action. `app.emission_activities` stayed at 0. |

F.2B does not calculate a carbon balance or emissions intensity, write an emission activity, approve a factor, activate AR6, or add a Pakistan electricity factor. Fuel and electricity quantities are the F.2C section below. Workbook import is the F.2D section below.

## Phase F.2C — fuel and electricity records, implemented locally 10 December 2026

F.2C continues from the uncommitted F.2A and F.2B registers. It is not deployed and has not been applied outside disposable local PostgreSQL.

| Item | Implementation |
| --- | --- |
| Migration | `0031_industrial_fuel_electricity.sql`, with `0031_industrial_fuel_electricity_rollback.sql`. Rollback refuses while any fuel, electricity, reading, or operating row exists, and while notes use the new subject kinds. It does not drop the F.2A or F.2B tables. |
| Tables | `industrial_fuel_records`, `industrial_electricity_records`, `industrial_meter_readings`, `industrial_operating_records`. Notes may now refer to `fuel`, `electricity`, `meter_reading`, and `operating`. |
| Fuel | Volume, mass, calorific value, and energy are separate. Each can be reported, explicit zero, missing, unknown, not applicable, confirmed no operation, or an unresolved token. A dash is rejected. HHV/GCV, NCV, and unknown are explicit. Diesel mass and volume are both kept. No conversion factor is applied. |
| Electricity | Purchased, on-site generated, and export are different roles. Monthly totals are not cumulative readings. On Peak and Off Peak are different bands. A blank or unknown unit is not stored as kWh. |
| Reconciliation | Read-only. Source series are never added together. Equal quantities on two series are suspected overlap, not one total and not two independent totals. A compatible register change is compared with one monthly total and a difference is flagged. Reported values stay as entered. |
| Security | Same `industrial_operations` entitlement and forced RLS. Editors with `can_edit_activities` write. Viewers read. Cross-organization and cross-facility equipment or meter links are rejected. Delete returns 405. |
| API | `GET`/`POST /api/v1/operations/fuel`, `.../electricity`, `.../meter-readings`, `.../operating-records`, and `GET /api/v1/operations/energy-checks`. `PATCH` changes quality and remark only. History is `GET .../history`. Delete returns 405. |
| Screen | `/workspace/operations` gains Utilities and energy. Fuel, purchased electricity, on-site generation, exports, meter readings, steam and operating hours, and the checks above. Facility, equipment, meter, and month filters. Loading, empty, error, and not-enabled states stay. |
| Tests | `tests/test_phase_f2c_register.py` and `tests/test_phase_f2c_postgres.py` passed with the F.2A and F.2B register tests (11). Frontend rules and workspace navigation tests passed (10). The TS5103 baseline is unchanged. The new utilities file added no further diagnostics after the string replacement was aligned with the existing TypeScript target. |
| Browser | Synthetic Operations Ltd on disposable PostgreSQL. Gas volume 10 m3, calorific value 2 MJ/m3, and energy 7 MJ stayed separate. A second series with volume 10 stayed on screen and was marked suspected overlap. Purchased 55 and generated 40 stayed separate. Readings 100 and 140 were flagged against 55, and 140 stayed 140. Steam 3 t was stored. Site B showed none of those rows. A viewer could read them and had no add action. `app.emission_activities` stayed at 0. |

F.2C does not calculate emissions, write an emission activity, approve a factor, activate AR6, add a Pakistan electricity factor, or draw a map. Workbook import is the F.2D section below. F.7A site-wise reporting and F.7B the global emissions map are recorded in the implementation plan and are not built.

## Phase F.2D — operational Excel import, implemented locally 10 December 2026

F.2D continues from the uncommitted F.2A, F.2B, and F.2C registers. It is not deployed and has not been applied outside disposable local PostgreSQL. It does not import the confidential Noventra workbook and does not ingest DCS time series.

| Item | Implementation |
| --- | --- |
| Migration | `0032_industrial_import.sql`, with `0032_industrial_import_rollback.sql`. Rollback refuses while any import, provenance, or review row exists. It does not drop operational records, F.2A–F.2C tables, or the functions owned by 0029. `0029` adds `user_organizations.permissions` when the historical upgrade baseline lacks it. 0032 inserts nothing. |
| Tables | `industrial_import_files`, `industrial_import_mappings`, `industrial_import_batches`, `industrial_source_values`, `industrial_import_revisions`. Workbook bytes are in `content` under forced RLS. There is no object store. `record_id` has no foreign key into an operational table. |
| Mapping | Configuration, not Noventra-specific code. Name, record type, worksheet, header row, and field-to-column letter or header. Record types: equipment, meter, production, material movement, fuel, electricity, meter reading, operating. |
| Provenance | File identifier, content hash, filename, worksheet, cell reference, original text, parsed value and unit, mapping version, import time, user, organization, and facility. Formula text is separate from a cached value. An uncached formula stays null. |
| Values | Explicit zero, missing, unknown, not applicable, and token unresolved stay distinct. A dash is unresolved and is not zero. The importer never sets confirmed no operation. Invalid values are not rewritten. Production and material dashes stay as source rows because those tables do not allow `token_unresolved`. |
| Identity | Superseded by F.2E. F.2D used organization, facility, mapping name, record type, worksheet, cell reference, and field. A cell coordinate is provenance and is not the accepted identity. |
| Review | An editor accepts or rejects with a reason of at least 8 characters. Reviewer, time, and reason are stored. Reject leaves the accepted value. Identical quantities do not merge two records. |
| Security | `.xlsx` only, sanitized basename, 1,048,576 byte file, 8,388,608 byte uncompressed zip, 12 sheets, 2,000 rows, 20,000 cells. Encrypted, malformed, macro, and external-link workbooks are rejected. Formulas are not executed. Forced RLS, organization isolation, editor writes, viewer reads. Delete returns 405. Concurrent duplicates use a process lock, a PostgreSQL advisory lock, and the unique identity. A conflict returns 409 and rolls back. |
| API | `GET /api/v1/operations/imports/fields`, `POST .../files`, `POST .../preview`, `POST .../commit`, `GET .../imports`, `GET .../revisions`, `POST .../revisions/{id}/accept`, `POST .../revisions/{id}/reject`, `GET .../files/{id}`. Delete returns 405. |
| Screen | `/workspace/operations` gains Import and review: upload, facility and worksheet, column mapping, preview, confirmation, history, and pending revision review. |
| Tests | `tests/test_phase_f2d_register.py` (4) and `tests/test_phase_f2d_postgres.py` (1) passed. F.2A–F.2D register and disposable PostgreSQL tests passed together (16). `tests/test_phase_e1_migration.py` passed (3). Frontend operations tests passed (2 files, 4 tests). The TS5103 baseline is unchanged. The touched frontend files added no diagnostics under a temporary `--ignoreDeprecations 5.0` check. |
| Browser | Synthetic Operations Ltd on disposable PostgreSQL. Preview reported accepted writes 0. Confirm saved one production row. The same file again saved 0 accepted and 5 unchanged. A revised quantity opened a pending revision from 40 t to 55 t and left 40 stored until the editor accepted it with a reason. `app.emission_activities` stayed at 0. |

Synthetic cases covered by the tests: two identical natural-gas series stay separate and are flagged as suspected overlap; an anomalous electricity register stays unchanged and is flagged; a missing diesel month stays missing; gross-store and fresh-store quantities stay separate; a monthly production quantity is not treated as a cumulative figure.

Limitations: workbook evidence is the RLS bytea column; a cached formula value is read, not recalculated; there is no malware scanner beyond the structure checks; authorized members can see their own cell values in preview. The pre-commit preview shows quality and reconciliation flags. Old and new values for a changed cell appear on the pending revision, and the accepted value does not change until that review. The cell-coordinate identity in the row above is superseded by the F.2E section. F.7A, F.7B, calculators, the PTA method, AR6, a Pakistan electricity factor, purchased cooling, market-based electricity, DCS ingestion, and the confidential workbook import remain unbuilt.

## Phase F.2E — operational foundation acceptance, 10 December 2026

F.2E accepts the local industrial operations foundation after a confirmed identity defect in F.2D. It is not deployed. It does not connect the register to an emission calculator, write `app.emission_activities`, approve a factor, activate AR6, add a Pakistan electricity factor, calculate PTA, import DCS time series, add purchased cooling or market-based electricity, or draw a map. The confidential Noventra M1 workbook was inspected in read-only mode and was not loaded into the database, test fixtures, or logs.

| Item | Finding |
| --- | --- |
| Confirmed defect | F.2D matched an imported row by cell coordinate. Inserting or reordering a worksheet row made the new occupant of a cell a pending revision of the previous operational record. Accepting that revision would have replaced the wrong accepted quantity. |
| Fix | Migration `0033_industrial_import_identity.sql` adds `industrial_source_values.row_key` and `industrial_import_revisions.effect` (`replace` or `unlinked`). Existing source rows are backfilled as `row:` plus the original row number. The unique identity is organization, facility, mapping name, record type, worksheet, row key, and field. The cell reference remains provenance. |
| Matching | One existing linked group and one incoming row with the same business key match even when the cell moves. An unchanged value is skipped and does not replace the stored file or cell reference. A changed value opens a replace revision and leaves the accepted quantity in place. Several legitimate batches with the same key stay separate on the first import. A later sheet matches duplicate batches only by a unique full-value signature. A count mismatch, a non-unique change, a renamed mapping, or a revised mapping whose key does not match an existing source is ambiguous. |
| Ambiguous review | An ambiguous row is stored with `record_id` null and one pending revision whose effect is `unlinked`. Preview reports it and writes nothing. Accepting it adds a separate operational record and does not change an existing quantity. Rejecting it leaves `record_id` null. |
| Referential check | `record_id` still has no database foreign key, so import rollback cannot cascade into operational rows. Accept of a replace revision returns 409 when the linked operational row is missing or belongs to a different facility, and it does not change a quantity. |
| Rollback | `0033_industrial_import_identity_rollback.sql` refuses with `import cell identity is ambiguous; refusing to drop row keys` when two source rows would share the old cell identity. Otherwise it restores the F.2D constraint. It does not delete source rows, revisions, or operational records. Migration 0029 still adds `user_organizations.permissions` only when the historical baseline lacks it, and its rollback does not drop that column. |
| Security | Forced RLS under `rethink_app` remains. Cross-organization workbook retrieval returns 404. Viewers cannot upload, preview, or confirm. Direct unauthorized requests stay rejected. Upload limits, macro rejection, external-link rejection, and malformed or encrypted workbook rejection are unchanged. There is no comprehensive malware scanner. That absence is a production-readiness consideration. Workbook bytes remain in the RLS `bytea` column, so a database backup includes workbook content. Download stays limited to the current organization. No object store was added. |
| M1 layout | The local M1 workbook has 10 worksheets. Each sheet in this file is one table with a title row and headers on row 2, which is inside the importer header-row limit of 20. Sheet names are PRO-01, PRO-04 PX, PRO-04 AA, PRO-05, PRO-10, UTL-01, UTL-02, UTL-03, UTL-04, and UTL-06. Formulas in this file have cached results. The importer can read a cache and does not calculate a formula. A workbook saved without that cache would leave those cells `formula_uncached`. |
| M1 mapping limits | Superseded by F.2F. F.2E could not supply a fixed value, limit a worksheet to one table, or apply more than one mapping to a wide row. |
| Tests | `tests/test_phase_f2e_acceptance.py` and `tests/test_phase_f2d_register.py` passed together (7). F.2A–F.2E in-memory register tests passed together (15). Disposable PostgreSQL tests for F.2A, F.2B, F.2C, F.2D, and `tests/test_phase_e1_migration.py` passed together (7), with `0033_industrial_import_identity.sql` on the historical upgrade chain. Frontend operations and workspace configuration tests passed (3 files, 11 tests). `npm run build` succeeded. `tsc -p tsconfig.app.json` still exits 2 with the existing TS5103 baseline. A temporary `--ignoreDeprecations 5.0` check found no new diagnostics in the operations files. |
| Browser | Synthetic Operations Ltd on disposable PostgreSQL. The editor saved equipment, a gas meter, a January production quantity of 12.50 t, a material movement, and a fuel volume. A synthetic workbook previewed with accepted writes 0, then saved one production row of 40 t. The same file again saved 0 accepted and 5 unchanged. A revised file opened a pending revision from 40 t to 55 t while the stored quantity stayed 40. Accepting it with a reason stored 55 and left 12.50 in place. `app.emission_activities` stayed at 0. |

Recommendation: GO to accept the operational foundation locally, including migration 0033, and not to deploy it. The mapping block recorded above is addressed by F.2F. NO-GO for connecting this register to an emission calculation engine. F.7A site-wise reporting and F.7B the global emissions map remain future work and are not built.

## Phase F.2F — operational workbook mapping completion, 10 December 2026

F.2F extends the existing importer. It does not add a migration. Fixed values and row ranges are stored in the mapping definition. The business-key identity from migration 0033 is unchanged. No confidential Noventra quantity was imported, logged, or copied into a fixture.

| Item | Implementation |
| --- | --- |
| Fixed values | A field comes from an Excel column or from a user-configured constant. The same field cannot use both. A constant is validated with the same quantity, date, and choice rules as a cell. Its provenance is `origin: constant` and cell reference `constant:{field}`. A worksheet cell keeps `origin: cell` and its coordinate. Units, categories, roles, and transmitter state are not inferred from a header. |
| Ranges | Each mapping has a header row, a starting row, and an ending row. The header may be any row through 2,000. Rows outside that range are ignored, including a title and a footnote. A repeated copy of the header row inside the range is ignored. |
| Multiple mappings | One preview and one commit can carry up to 24 mappings. Each mapping has its own name. Two mappings can read different measure columns, or different row ranges, on the same worksheet. A second mapping that would create the same business key is held for review and does not add a second operational record. An unchanged repeat adds no operational row. A moved row still matches by business key. A changed quantity opens a revision and leaves the accepted quantity in place. |
| Screen | Import and review can add mappings, choose a column or a fixed value for each field, set the row range, and show each mapping's preview, fixed fields, and validation messages. |
| Tests | `tests/test_phase_f2f_mapping.py` passed (3). F.2A–F.2F in-memory register tests passed together (18). Disposable PostgreSQL `tests/test_phase_f2d_postgres.py` and `tests/test_phase_e1_migration.py` passed together (5). A repeated constant cell reference makes the 0033 cell-identity rollback refuse, and the source rows stay. Frontend operations and workspace configuration tests passed (3 files, 12 tests). |
| Browser | Synthetic Operations Ltd on disposable PostgreSQL. Two mappings on one synthetic sheet used header row 2, data row 4, and fixed material, movement, and unit values. The preview showed accepted writes 0, the cell period, and the fixed values. Confirm saved a receipt of 8 and a consumption of 3. The repeated header and the footnote were not imported. The same mappings again saved 0 accepted and 18 unchanged. `app.emission_activities` stayed at 0. |
| M1 compatibility | Read-only inspection of the local M1 workbook confirms the structural patterns. PRO-01, PRO-04, PRO-05, UTL-01, UTL-02, UTL-03, UTL-04, and UTL-06 are title, header, then monthly rows. Measure columns such as receipts, consumption, off-peak, on-peak, volume, calorific value, energy, running hours, and steam are separate mappings with a fixed code, movement, unit, family, or role. UTL-03 in this file stays a monthly table for its whole used range; off-peak and on-peak are columns, and a register section would use a second row range. UTL-04 later rows are dash tokens, which stay unresolved. Month cells that are cached formulas can be read. A workbook saved without that cache stays unresolved. PRO-10 is a tag and description list. It can be mapped as meters with fixed medium, measurement type, unit, and transmitter state. It is not DCS history. |

Recommendation: GO for M1 workbook mapping compatibility. A customer mapping can represent these worksheets without restructuring the workbook. NO-GO for importing the confidential workbook in this phase, for DCS time-series ingestion, and for connecting the register to an emission engine. The absence of a malware scanner and the storage of workbook bytes in the row-level-security bytea column remain production-readiness considerations. F.7A and F.7B remain unbuilt.
