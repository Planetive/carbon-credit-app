# Noventra existing platform audit — Scope 1 and Scope 2

Discovery date: 1 December 2026. No application code, migration, factor import, or production row was changed.

Noventra is the former Lotte Chemical Pakistan PTA site. This audit covers the corporate GHG calculators that would be reused for that site. Scope 3, PCAF financed emissions, facilitated emissions, Use of Proceeds, and securitization were not redesigned and are mentioned only where they share a factor table.

## How evidence was gathered

| Source | What it proves |
| --- | --- |
| Frontend `carbon-credit-app-main` | Which screens are mounted, which inputs they send, and which totals the results screen accepts |
| Backend `carbon-credit-backend` | Formulas, factor selection, save rules, and GWP versions |
| Live Postgres, read-only transaction (`SET default_transaction_read_only = on`) | Physical `ref` sheets, `ref.factor_datasets` / `ref.factor_rows`, and aggregate Scope 1/2 activity counts |

The configured database is PostgreSQL 18.6. The host is not printed here. The inactive Supabase project `carbon-credit-app` (`yhticndmpvzczquivpfb`) did not answer (`ENOTFOUND`) and is not the inventory below.

Aggregate activity counts are platform-wide. No organization name, user, quantity, or emission total was read.

Two calculators are mounted:

- EPA / activity inventory: `/emission-calculator-epa` (`src/features/emission-calculator/methodologies/epa-ipcc/EpaCalculatorScreen.tsx`). `/emission-calculator-ipcc` redirects there.
- UK / DESNZ-style inventory: `/emission-calculator-uk` (`src/features/emission-calculator/methodologies/uk/UKCalculatorScreen.tsx`).

Noventra should use the EPA inventory. The UK inventory is a separate country workflow and is not a Pakistan factor set.

## 1. Calculators that can enter the verified annual total

These engines recalculate on the server, ignore a client-supplied factor or total, write `app.emission_activities`, and are summed by `buildReportingTotals` in `src/features/emission-calculator/results/reportingTotals.ts`. The dashboard reads that same function through `src/features/dashboard/dashboardEmissions.ts`.

The formula version and the `legacy_source` stored on `app.emission_activities` are not always the same string. Stationary and mobile keep a short `legacy_source` and put the biogenic accounting version inside `raw`.

| Calculator | Accounting version inside the result | `legacy_source` on the row | Backend function | Report |
| --- | --- | --- | --- | --- |
| Stationary combustion | `epa_stationary_biogenic_v1` | `epa_stationary` | `calculate_stationary_combustion` | Yes, verified stationary line |
| Mobile combustion | `epa_mobile_biogenic_v1` | `epa_mobile_v1` | `calculate_mobile_combustion` | Yes, verified mobile line |
| Refrigerant leakage | `epa_refrigerant_v1` | `epa_refrigerant_v1` | `calculate_refrigerant_leakage` | Yes, verified refrigerant line |
| Purchased electricity (EPA screen) | `scope2_location_electricity_v1` | `scope2_location_electricity_v1` | `calculate_location_electricity` | Yes, when a verified factor exists |
| Purchased heat and steam (EPA screen) | `scope2_purchased_heat_steam_v1` | `scope2_purchased_heat_steam_v1` | `calculate_purchased_heat_steam` | Yes |

Routes are registered from `fastapi_app/main.py` as `/api/v1` plus the paths in `fastapi_app/routers/calc.py`.

### 1.1 Industrial and other stationary combustion

**Mounted.** `EpaCalculatorScreen` renders `StationaryCombustionSection` when Scope 1 screening marks stationary combustion applicable.

**Inputs.** Category and fuel come from the Fuel EPA sheets. Quantity and one physical unit. Equipment type is required on save: generator, boiler, heater, furnace, cooking, or other stationary (`STATIONARY_EQUIPMENT_OPTIONS` in `src/features/emission-calculator/scope1/activity-based/types.ts`). Optional site and equipment id. Period is `YYYY-MM` and must match the assessment reporting year (`_require_same_year` in `fastapi_app/ghg_calc/stationary_records.py`).

**Units accepted by the engine.** `mmBtu`, `short ton`, US `gallon`, `MMSCF`. Aliases are normalized in `canonical_consumption_unit`. Litres, metric tonnes, kg, GJ, and Sm3 are rejected. MMSCF is derived from the mmBtu factors times the row HHV times 1,000,000 when the HHV unit contains `scf`.

**Formula.** `calculate_stationary_combustion` in `fastapi_app/ghg_calc/stationary_combustion.py`:

- CO2 kg = quantity × sheet CO2 factor (already kg).
- CH4 kg = quantity × sheet CH4 factor ÷ 1,000 (sheet value is grams).
- N2O kg = quantity × sheet N2O factor ÷ 1,000.
- CO2e kg = CO2×1 + CH4×28 + N2O×265.
- Stored tonnes = CO2e kg ÷ 1,000.

`gwp_version` must be `AR5`. `GWP_SETS` contains no other edition. Arguments named `factor`, `emissions`, or `total_*` are discarded.

**Factor source.** `POST /api/v1/calc/epa/stationary` loads dataset codes `fuel_epa_1`, `fuel_epa_2`, and `fuel_epa_3` (`_stationary_factor_sheets` in `routers/calc.py`). Those codes are the live sheets `ref."Fuel EPA 1"` (17 rows), `ref."Fuel EPA 2"` (7), and `ref."Fuel EPA 3"` (39). The engine matches category + fuel and requires all three gases for the chosen unit. A fuel that matches more than one category is refused until the category is sent.

**Biogenic rule.** `classify_stationary_fuel` keeps peat CO2 in Scope 1. Named biomass rows (wood, agricultural byproducts, landfill gas, other biomass gases, biodiesel 100%, ethanol 100%, bagasse, black liquor, rendered animal fat, vegetable oil, and the listed aliases) report CO2 outside Scope 1 and keep CH4 and N2O in Scope 1. Municipal solid waste and percentage blends return `needs_review` and are not saved.

**Save and report.** `POST /api/v1/calc/epa/stationary/records` and `PATCH .../records/{activity_id}`. Category `stationary_combustion`, method and `legacy_source` `epa_stationary`. `factor_dataset_id` and `factor_row_id` are stored when the sheet row has them. `raw` holds gases, factors, accounting version, and biogenic tonnes. `buildReportingTotals` adds the Scope 1 kg and keeps biogenic CO2 out of the total.

**Backend-authoritative.** Yes. The form in `stationaryEntry.ts` will not save unless the current inputs match the backend response.

**Limitations.** US EPA Hub factors and US customary units. No Pakistan grid or fuel publication is attached. `ref."Stationary Combustion"` (64 rows, CO2 only) is not this engine. The older `POST /api/v1/calc/epa/fuel` and `ghg_calc/epa_fuel.py` still implement quantity × one selected factor and are not the screen Noventra would use. Live `app.emission_activities` contained 1 row with `legacy_source = epa_stationary` and 4 rows still tagged `scope1_fuel_entries`.

### 1.2 Mobile combustion

**Mounted.** `VehiclesMobileSection` calls `calcEpaMobile` and `createEpaMobileRecord` (`src/features/emission-calculator/scope1/activity-based/components/VehiclesMobileSection.tsx`).

**Inputs.** `road_class` `on_road` or `non_road`, `vehicle_type`, `fuel_type`, `fuel_quantity`, `fuel_unit`, and for on-road also `distance`, `distance_unit`, and optional `model_year`.

**Units.** CO2 factor unit on the sheet is US gallon or scf. The engine accepts gallon aliases and converts litres with 3.78541 L/US gallon (`_fuel_activity`). Distance accepts miles or km (× 0.621371). Non-road CH4 and N2O are per gallon only; an scf fuel cannot use them.

**Formula.** `calculate_mobile_combustion` in `fastapi_app/ghg_calc/mobile_combustion.py`:

- CO2 kg = activity in the factor’s unit × `kg CO2 per unit` from dataset `mobile_combustion`.
- On-road CH4 and N2O kg = miles × g/vehicle-mile ÷ 1,000, from `on_road_gasoline` or `on_road_diesel_alt_fuel`, matched on vehicle and, for diesel/alt fuel, fuel, then model year.
- Non-road CH4 and N2O kg = gallons × g/gallon ÷ 1,000 from `non_road_vehicle`.
- Same AR5 multipliers as stationary. Biodiesel (100%) and ethanol (100%) CO2 are outside Scope 1. Blends and unspecified biogas names return `needs_review` and are not saved.

**Factor source.** Live counts: `ref."Mobile Combustion"` 10 rows, `ref."On-Road Gasoline"` 115, `ref."On-Road Diesel & Alt Fuel"` 34, `ref."Non-Road Vehicle"` 40. Dataset `publisher` on these four codes is `legacy` because the ETL labels a publisher from the table name, and these names do not contain “EPA”. `version_label` is `imported_from_sheet`. Effective dates are null. The mobile accounting block stores `publication_year: null` on purpose.

**Save and report.** `POST/PATCH /api/v1/calc/epa/mobile/records`. `legacy_source` is `epa_mobile_v1` (`mobile_records.py`). The biogenic formula version stays inside the payload. Included in the verified mobile line. Legacy screens `MobileFuelEmissions`, `OnRoadGasolineEmissions`, `OnRoadDieselAltFuelEmissions`, and `NonRoadVehicleEmissions` still exist and are excluded from the annual headline (`LEGACY_MOBILE_KEYS` in `reportingTotals.ts`).

**Backend-authoritative.** Yes for the mounted EPA form. Caller `factor` and totals are discarded.

**Limitations.** Vehicle and equipment names must match the US EPA sheets. There is no Pakistan fleet factor. CNG is scf, not Sm3. No live `epa_mobile` activity row was present in the aggregate count.

### 1.3 Refrigerant leakage

**Mounted.** `LeaksReleasesSection` renders `EpaRefrigerantEmissions`.

**Inputs.** Method `leakage_record` (leaked kg) or `estimated_leakage` (charge kg × user leakage rate percent). Gas name. Optional equipment type on the estimate path. Period `YYYY-MM`.

**Formula.** `calculate_refrigerant_leakage` in `fastapi_app/ghg_calc/refrigerant_leakage.py`:

- Measured: leaked kg × GWP ÷ 1,000 = tCO2e.
- Estimated: charge kg × rate ÷ 100, then the same conversion. The rate is stored as `user_assumption`. A missing rate is not treated as zero. The server does not insert an EPA default rate.

**GWP.** Edition string is IPCC AR5 100-year as republished in the EPA Hub tables dated in code as last modified 5 June 2024.

- Blends: only the Table 12 allowlist, read from dataset `epa_refrigerant_gwp`, attribute `100-year GWP`. `kg_co2e` is not used as a GWP. UK refrigerant factors are not read.
- Pure HFCs: Table 11 allowlist hardcoded in `_PURE_SPECS` (for example HFC-134a 1300, HFC-32 677, HFC-125 3170). Those numbers are not `factor_rows`.

**Refused names.** CO2, CH4, N2O, SF6, NF3, pure PFCs, R-22, R-12, R-502, HCFC/CFC blends, and zero-GWP blends. The UI copy in `LeaksReleasesSection.tsx` says fire-suppression gases and other industrial fluorinated gases are not covered. Tests assert SF6 is not offered.

**Save and report.** `POST/PATCH /api/v1/calc/epa/refrigerant-leakage/records`. Included in the verified refrigerant line. Legacy `scope1_refrigerant_entries` stay out (`LEGACY_REFRIGERANT_KEYS`). Live aggregate count: 2 legacy refrigerant rows, 0 `epa_refrigerant_v1` rows.

**Backend-authoritative.** Yes. Caller `gwp` and totals are discarded.

### 1.4 Purchased electricity on the EPA screen

**Mounted.** `EpaCalculatorScreen` passes `authoritativeInventory` into `ElectricityEmissions`, which then renders `LocationBasedElectricity` and does not render the legacy UAE/Pakistan form.

**Inputs.** Month inside the reporting year, country, grid region (default `national`), quantity, unit `kWh` or `MWh` (× 1,000). Renewable kWh can be stored and are not deducted.

**Formula.** `calculate_location_electricity` in `fastapi_app/ghg_calc/scope2_electricity.py`. Quantity in kWh × one stored kg CO2e/kWh or kg CO2/kWh. The client cannot send the factor. A row is usable only when all of the following are true: category `purchased_electricity`, `verification = verified`, `method = location_based`, boundary `consumption` or `purchased_electricity`, publisher not blank/legacy/placeholder, source document, gas coverage, publication year, reporting year, country, and grid region. Dataset effective dates must cover the year. Zero rows or more than one row both fail closed.

**What the database actually contains.** The only `purchased_electricity` row found is DESNZ 2026, United Kingdom, national grid, boundary `electricity_generated`, 0.13096 kg CO2e/kWh. That boundary is rejected by this EPA engine. The UK engine (`scope2_uk_electricity.py`) accepts `electricity_generated` and also rejects the hardcoded Pakistan value 0.425. No `factor_rows` country or label contained Pakistan.

**Legacy path still in the repo.** `src/components/emissions/shared/EmissionFactors.ts` has `GridCountries.Pakistan = 0.425`. `LegacyElectricityEmissions` uses it only when `authoritativeInventory` is false. The EPA screen does not take that branch. Those legacy rows, if saved, use `scope2_electricity_main` / `scope2_electricity_subanswers`. Live aggregate counts: 5 and 10 rows on those legacy sources, and 0 rows on `scope2_location_electricity_v1`.

**Save and report.** `POST/PATCH /api/v1/calc/scope2/electricity/records` when a factor resolves. `buildReportingTotals` can include it. For Pakistan today the calculate call returns `missing_factor` and nothing is saved.

**Backend-authoritative.** Yes. There is no Pakistan result to authorize until a verified row exists.

### 1.5 Purchased heat and steam on the EPA screen

**Mounted.** `PurchasedHeatSteam` under Scope 2, not under Scope 1.

**Inputs.** `purchased_heat` or `purchased_steam`, quantity, unit, period `YYYY-MM`, optional supplier name. On-site wording is refused and the user is told to use stationary combustion.

**Units.** mmBtu only. No kWh, GJ, or tonne of steam conversion.

**Formula.** `calculate_purchased_heat_steam` in `fastapi_app/ghg_calc/scope2_heat_steam.py` does not read `ref.factor_rows` at calculation time. Constants in the module are CO2 66.33 kg/mmBtu, CH4 1.250 g/mmBtu, N2O 0.125 g/mmBtu, then AR5 (28 and 265). The module cites EPA Hub Table 7, steam and heat, natural gas at 80 percent thermal efficiency, not supplier-specific. Client factors are deleted before the math.

**Database cross-check.** `ref."heat and steam EBT"` has 1 row: CO2 66.33, CH4 1.25, column `N20` = 0.125. Activity and unit text include a trailing newline. Dataset `heat_and_steam_ebt` is publisher `legacy`, not `US EPA`. The numbers match the code. The code path does not depend on that row.

**Save and report.** `POST/PATCH /api/v1/calc/scope2/heat-steam/records`. One live row used `legacy_source = scope2_purchased_heat_steam_v1`. Results copy states purchased cooling is not included (`resultsExport.ts`, `reportingTotals.ts`).

**Backend-authoritative.** Yes, against constants in code, not against a selected Pakistan supplier factor.

### 1.6 UK electricity and UK heat (not the Noventra path)

`UkPurchasedElectricity` and `UkPurchasedHeatSteam` call:

- `POST /api/v1/calc/scope2/uk/electricity` and `.../records` — `calculate_uk_location_electricity`, version `scope2_uk_location_electricity_v1`.
- `POST /api/v1/calc/scope2/uk/heat-steam` and `.../records` — `calculate_uk_purchased_heat_steam`, version `scope2_uk_purchased_heat_steam_v1`.

Both read `ref.factor_rows` and refuse a missing row. Code comments name the UK 2025/2026 DESNZ checks (electricity generated 0.17700 for 2025 and 0.13096 for 2026; district heat 0.17529 kg CO2e/kWh, held for 2026). The live table contains the 2026 electricity and heat rows only, both United Kingdom. Pakistan, the placeholder 0.425, and the EPA mmBtu steam factors are rejected by the UK heat and electricity modules. Units are kWh or MWh.

These records are a UK reporting line. They are the wrong factor geography for a Karachi or Port Qasim PTA plant.

## 2. Legacy and partial calculators

These still have code and, for several, database tables. They are not the verified Noventra headline.

### 2.1 IPCC flaring and venting

**Mounted inside the EPA inventory**, and only as flaring or venting. `IndustrialOtherSection` sets `forcedCategory` to `flaring` or `venting` on `IpccCalculatorScreen`. The rest of that screen’s sidebar (IPCC stationary, kitchen, power, heating, energy industries, road transport) is not shown in embedded mode. The standalone route `/emission-calculator-ipcc` redirects to the EPA calculator.

**Formula.** `calculate_ipcc_flaring` and `calculate_ipcc_venting` (`ghg_calc/ipcc_flaring.py`, `ipcc_venting.py`, constants in `ipcc_common.py`).

- Volume m3 = MMSCF × 28,316.8466, or the entered volume.
- Moles use 22.414 and a temperature correction 273.15/288.71.
- Flaring kg uses component molar mass × a multiplier (CH4 multiplier 28, so this is a GWP-style CO2e, not a pure mass balance). Composition must sum to 100 percent.
- Venting uses `VENTING_GWP`: CO2 1, CH4 28, ethane 5.5, propane 3, C4–C6 4, nitrogen 0.

**Endpoints.** `POST /api/v1/calc/ipcc/flaring` and `/ipcc/venting` in `routers/calc_extended.py`. The factor is not looked up. The client sends composition.

**Persistence.** Older tables `ipcc_scope1_flaring_entries` and `ipcc_scope1_venting_entries` still exist in migrations. `buildReportingTotals` does not add a flaring or venting key. `verifiedScope1Lines` is only stationary, mobile, and refrigerant. The industrial section itself says process emissions, wastewater, and agriculture are not covered.

**Not backend-authoritative in the EPA sense.** The API checks composition arithmetic. It does not select an emission factor, and the verified annual total ignores the result. The method is an oil-and-gas composition screen, not PTA off-gas monitoring and not EPA Subpart W.

### 2.2 Other IPCC quantity × factor routes

`ghg_calc/ipcc_stationary.py` and `ipcc_road.py` implement `emissions_kg = quantity × factor`. `calculate_ipcc_industry` picks one of `ef_co2`, `ef_ch4`, or `ef_n2o` from the request and multiplies. It does not add the three gases, does not apply a documented GWP, and does not reject a client factor.

Endpoints: `/api/v1/calc/ipcc/stationary`, `vehicular`, `kitchen`, `power`, `heating`, `road`, `road-vehicle`, `usa-vehicles`, `alt-fuel`, `industry`.

`ipcc_operational.py` falls back to hardcoded defaults if the client omits a factor: vehicular diesel 2.7 and petrol 2.32; kitchen LPG 1.51 and natural gas CO2 53.06; the same defaults for power and heating. Those defaults have no dataset id.

The chapter 1 and chapter 2 sheets behind the unmounted IPCC UI are real database tables (see the factor inventory). They are not consumed by `calculate_stationary_combustion`.

### 2.3 UK Scope 1 fuel, vehicles, and refrigerants

The UK screen still mounts `FuelEmissions`, `RefrigerantEmissions`, and `PassengerVehicleEmissions`. Backend helpers:

- `POST /api/v1/calc/uk/fuel` → `uk_fuel.py`, quantity × one selected basis (total, CO2, CH4, or N2O) from `UK_Fuel_Factors` (169 rows).
- `POST /api/v1/calc/uk/passenger` and `/uk/delivery`.
- `POST /api/v1/calc/uk/refrigerant`.

`calcConnection.ts` can still compute locally and fall back to local math if the API errors. That is not the pattern used by the EPA stationary, mobile, and refrigerant forms. UK fuel factors are DESNZ-style kg CO2e per activity unit. They are United Kingdom factors. Live legacy activity tags still include `scope1_passenger_vehicle_entries` (4) and `scope1_delivery_vehicle_entries` (2).

### 2.4 Older EPA single-gas routes

Still registered, and not what `StationaryCombustionSection` or `VehiclesMobileSection` call:

- `POST /api/v1/calc/epa/fuel`
- `POST /api/v1/calc/epa/mobile-fuel`
- `POST /api/v1/calc/epa/on-road-gasoline`
- `POST /api/v1/calc/epa/on-road-diesel`
- `POST /api/v1/calc/epa/non-road`
- `POST /api/v1/calc/heat-steam` (older heat helper in `ghg_calc/heat_steam.py`)
- `POST /api/v1/calc/epa/refrigerant` in `calc_extended.py`

`Scope2Shell.tsx` duplicates electricity logic and is not the component the EPA or UK screens import.

## 3. Shared infrastructure

| Capability | What exists | Gap for a PTA plant |
| --- | --- | --- |
| Gas and chemical properties | Flare/vent molar masses and multipliers in `ipcc_common.py` only (N2, CO2, CH4, C2–C6) | No p-xylene, acetic acid, or terephthalic acid properties. No oxidation efficiency |
| GWP versioning | AR5 only, in `GWP_SETS` and the refrigerant allowlist. `gwp_version` other than AR5 fails stationary and mobile | No AR4/AR6 switch. `ref.factor_library_entries` has no `gwp_version` column |
| Unit conversions | Stationary: four US units, plus MMSCF via HHV. Mobile: litre→gallon and km→mile in the backend. Frontend `scope1/activity-based/calc/units.ts` repeats litre and km factors and an AR5 constant | Stationary rejects litres, metric tonnes, GJ, and Sm3. Purchased steam rejects everything except mmBtu |
| Gas volume to mass | Ideal-gas divisor 22.414 in the IPCC flare/vent helpers. Stationary MMSCF uses HHV, not molar mass | Not a general plant off-gas converter |
| Factor selection | `factor_service.py` resolves dataset code or name. Electricity and UK heat select one verified row or fail. Stationary indexes Fuel EPA rows. Factor read API is `GET /api/v1/factors/...` and is documented read-only in `routers/factors.py` | No import API. Pakistan electricity has no verified row to select |
| Equipment and facility registers | Equipment type, equipment id, and site are optional or required fields inside `emission_activities.raw`. Screening is `emission_calculator_preferences.scope1_screening` | No equipment asset table, no meter register, no site hierarchy |
| Evidence attachments | Calculation payload in `raw`, plus `factor_dataset_id` and `factor_row_id` | No GHG evidence-file table was found on the activity model |
| Calculation provenance | Accounting version, methodology text, gas lines, factor source, and biogenic split on the verified engines | IPCC industry and legacy UK fuel do not store a dataset row id the same way. Pure-HFC refrigerant GWPs store a null dataset id by design |
| Reporting-year validation | `YYYY-MM` must match `app.emission_assessments.reporting_period` on the verified savers. Results use `reportingYear.ts` | Legacy Scope 2 tables are withheld from the annual total when they have no year |
| Organization isolation | `require_org_context`. Saves check `organization_id` on the assessment and counterparty (`stationary_records._org_assessment`, and the same pattern on mobile, refrigerant, and Scope 2 savers). `EmissionActivity.organization_id` is indexed | Not re-tested against a Noventra login in this pass |
| Dashboard and export | `dashboardEmissions.ts` and `resultsExport.ts` / `fullEmissionReportExport.ts` use `buildReportingTotals` when the verified loader succeeds | A new method that only writes a legacy table will not appear. Purchased cooling is hard-coded as excluded |
| Duplicate prevention | Scope 3 verified saves use `activity_input_fingerprint` (`scope3_records.py`). Scope 1 and Scope 2 verified saves create a new row unless the client sends an existing `activity_id` | No unique key on fuel + equipment + period. Two saves without an id double-count |

Verified rows live in:

- `app.emission_assessments` (`organization_id`, `reporting_period`, `framework`, `totals`)
- `app.emission_activities` (`scope`, `category`, `method`, `legacy_source`, `quantity`, `unit`, `factor_dataset_id`, `factor_row_id`, `emissions_tco2e`, `raw`, `counterparty_id`)

Models: `fastapi_app/ghg_models.py`.

## 4. Live Scope 1 and Scope 2 activity tags

Read-only aggregate on `app.emission_activities` where `scope in (1, 2)`:

| Scope | `legacy_source` | Rows |
| ---: | --- | ---: |
| 2 | `scope2_electricity_subanswers` | 10 |
| 2 | `scope2_electricity_main` | 5 |
| 1 | `scope1_passenger_vehicle_entries` | 4 |
| 2 | `scope2_heatsteam_entries` | 4 |
| 1 | `scope1_fuel_entries` | 4 |
| 1 | `scope1_refrigerant_entries` | 2 |
| 1 | `scope1_delivery_vehicle_entries` | 2 |
| 2 | `scope2_purchased_heat_steam_v1` | 1 |
| 1 | `epa_stationary` | 1 |

No rows were tagged `epa_mobile_v1`, `epa_refrigerant_v1`, or `scope2_location_electricity_v1`. Mobile does not store `epa_mobile_biogenic_v1` in `legacy_source`; that string is the formula version inside `raw`. The one stationary row is tagged `epa_stationary`, which is the saver’s `legacy_source`, not the biogenic formula version. The verified engines are mounted. They have barely been used on this database. Legacy rows remain and are excluded from the annual headline when the verified loader succeeds.

## 5. What this audit did not do

- No Noventra login, no browser pass, and no recalculation of a plant quantity.
- No sampling of customer quantities. The activity query was a count by `legacy_source` only.
- IPCC chapter 1 factor text was counted, not transcribed. Zero of 53 `IPCC 1` values matched a plain decimal; the raw strings were not copied into this file.
- Scope 3 category 3 can reuse stationary and DESNZ well-to-tank factors. That link was not changed and is not a Noventra Scope 1 method.
