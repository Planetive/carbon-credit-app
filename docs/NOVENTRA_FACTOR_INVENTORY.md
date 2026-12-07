# Noventra factor inventory — Scope 1 and Scope 2 reference data

Discovery date: 1 December 2026. Read-only. No factor was imported, updated, or deleted.

This file separates what was read from PostgreSQL from what was read from the repository. Customer activity quantities were not read. The companion audit is `docs/NOVENTRA_EXISTING_PLATFORM_AUDIT.md`.

## Query boundary

| Item | Result |
| --- | --- |
| Database | PostgreSQL 18.6, transaction forced read-only |
| Supabase project `yhticndmpvzczquivpfb` | Inactive. The query tool returned `ENOTFOUND`. Not used for the counts below |
| Schemas counted | `ref` base tables, then `ref.factor_datasets` joined to `ref.factor_rows` |
| `ref` base tables | 42 |
| `ref.factor_datasets` | 43 |
| `ref.factor_rows` | 6,352 |
| `ref.factor_library_entries` | 2, both `approved` |
| `ref.factor_library_audit` | 4 |

`ref.factor_rows` is larger than the combustion sheets because it also holds motor-vehicle efficiency (3,951 make/model rows), CBECS building intensity (269), ICE embodied carbon (391), and the DESNZ 2026 set (74). Those last groups are not Scope 1 stationary factors. ICE is an educational embodied-carbon file for purchased goods, not a PTA process factor. Motor-vehicle and CBECS rows serve PCAF-style screens.

Public compatibility views from migration `db/migrations/0006_phase2b_move_ref_factor_tables.sql` were not re-counted. The physical tables are in `ref`.

## 1. Physical sheets requested for this review

Row counts are `SELECT COUNT(*)` on the `ref` table. Dataset rows are `ref.factor_rows` for the ETL code. For every sheet below, the physical count equals the dataset count, so the Phase 2C copy is still aligned with the sheet. Publisher and `version_label` come from `ref.factor_datasets`, not from a citation column on the sheet.

| Physical table | Rows | Dataset code | Publisher stored | Version stored | Effective dates |
| --- | ---: | --- | --- | --- | --- |
| `ref."IPCC 1"` | 53 | `ipcc_1` | IPCC | `imported_from_sheet` | null |
| `ref."IPCC 2"` | 15 | `ipcc_2` | IPCC | `imported_from_sheet` | null |
| `ref."IPCC 2 Energy"` | 91 | `ipcc_2_energy` | IPCC | `imported_from_sheet` | null |
| `ref."IPCC 2 Industrial"` | 18 | `ipcc_2_industrial` | IPCC | `imported_from_sheet` | null |
| `ref."IPCC 2 Manufacturing"` | 53 | `ipcc_2_manufacturing` | IPCC | `imported_from_sheet` | null |
| `ref."IPCC 2 Utility Sources"` | 21 | `ipcc_2_utility_sources` | IPCC | `imported_from_sheet` | null |
| `ref."Fuel EPA 1"` | 17 | `fuel_epa_1` | EPA | `imported_from_sheet` | null |
| `ref."Fuel EPA 2"` | 7 | `fuel_epa_2` | EPA | `imported_from_sheet` | null |
| `ref."Fuel EPA 3"` | 39 | `fuel_epa_3` | EPA | `imported_from_sheet` | null |
| `ref."EPA Refrigerant GWP"` | 30 | `epa_refrigerant_gwp` | EPA | `imported_from_sheet` | null |
| `ref."Mobile Combustion"` | 10 | `mobile_combustion` | legacy | `imported_from_sheet` | null |
| `ref."On-Road Gasoline"` | 115 | `on_road_gasoline` | legacy | `imported_from_sheet` | null |
| `ref."On-Road Diesel & Alt Fuel"` | 34 | `on_road_diesel_alt_fuel` | legacy | `imported_from_sheet` | null |
| `ref."Non-Road Vehicle"` | 40 | `non_road_vehicle` | legacy | `imported_from_sheet` | null |
| `ref."UK_Fuel_Factors"` | 169 | `uk_fuel_factors` | UK | `imported_from_sheet` | null |
| `ref."heat and steam EBT"` | 1 | `heat_and_steam_ebt` | legacy | `imported_from_sheet` | null |

DESNZ is not one of those physical sheets. It exists only as dataset `desnz_ghg_conversion_factors_2026`.

The ETL in `db/migrations/0007_phase2c_factor_datasets_rows_etl.sql` sets publisher from the table name (`uk` → UK, name containing `epa` → EPA, name starting with `ipcc` → IPCC, otherwise `legacy`), `version_label = imported_from_sheet`, and `source_notes = ETL from ref.<table>`. That is why mobile and heat sheets are publisher `legacy` even when the application code treats them as EPA Hub tables. The database does not store a publication year on those rows.

### 1.1 IPCC 1

**Database columns.** `Fuel type English description` (text), `Sub Type` (text), `CO emission factor` (text), `Unit` (text).

**Contents.** 53 rows. Every unit is `kg/TJ`. Zero of 53 `CO emission factor` values matched a plain decimal (`^-?[0-9]+(\.[0-9]+)?$`). The strings themselves were not exported. `factor_rows.label` is empty for all 53 rows because the ETL looks for `Fuel` or `Fuel Type`, and this sheet uses `Fuel type English description`. `kg_co2`, `kg_ch4`, `kg_n2o`, and `kg_co2e` are all null. `unit` is populated (53).

**Repository use.** `IpccCalculatorScreen` loads this sheet only for the unmounted category `stationaryFuelCombustion`, looking up the column `CO emission factor`. The EPA stationary engine does not read `ipcc_1`. The column is named CO, not CO2. Until the text values are parsed and compared with IPCC 2006 Volume 2 default CO2 factors, this sheet must not be treated as a verified CO2 factor library.

### 1.2 IPCC 2, IPCC 2 Industrial, IPCC 2 Utility Sources, kilns

These sheets are technology CH4 / N2O-style tables, not CO2 combustion factors and not chemical-process factors.

| Table | Rows | Columns (database) |
| --- | ---: | --- |
| `IPCC 2` | 15 | `Type`, `Basic technology`, `Configuration` (text); `CH 4` (text); `NO 2` (float) |
| `IPCC 2 Industrial` | 18 | `Type`, `Basic technology`, `Configuration` (text); `CH 4` (float); `NO 2` (text) |
| `IPCC 2 Utility Sources` | 21 | same pattern; both `CH 4` and `NO 2` are text |
| `IPCC 2 KILNS, OVENS, AND DRYERS` | 7 | `Industry`, `Source` (text); `CH 4` (float); `NO 2` (text) |

`factor_rows` numeric gas columns are empty for all four. Labels are empty for industrial, utility, kilns, and `ipcc_2`.

**Industrial rows actually stored** (type, technology, configuration, `CH 4`, `NO 2`):

| Type | Technology | Configuration | CH 4 | NO 2 column |
| --- | --- | --- | --- | --- |
| Biomass | Wood/Wood Waste Boilers4 | | 11 | 7 |
| Liquid Fuels | Gas/Diesel Oil Boilers | | 0.2 | 0.4 |
| Liquid Fuels | Large Stationary Diesel Oil Engines >600hp (447 kW) | | 4 | NA |
| Liquid Fuels | Liquefied Petroleum Gases Boilers | | 0.9 | n 4 |
| Liquid Fuels | Residual Fuel Oil Boilers | | 3 | 0.3 |
| Natural Gas | Boilers | | 1 | 1 |
| Natural Gas | Gas-Fired Gas Turbines2 >3MW | | 4 | 1 |
| Natural Gas | Natural Gas-fired Reciprocating Engines3 | 2-Stroke Lean Burn | 693 | NA |
| Natural Gas | Natural Gas-fired Reciprocating Engines4 | 4-Stroke Lean Burn | 597 | NA |
| Natural Gas | Natural Gas-fired Reciprocating Engines5 | 4-Stroke Rich Burn | 110 | NA |
| Solid Fuels | Other Bituminous / sub-bituminous stokers, fluidised beds, pulverised | several | 0.7 to 14 | 0.5, 0.7, 1.4, or 61 |

Defects that are visible without guessing a source edition:

- The gas column is `NO 2`, which is the label for nitrogen dioxide, on a table whose companion column is methane. IPCC stationary technology tables publish N2O. The name on the column is wrong for N2O.
- `NO 2` is text on the industrial sheet. One cell is `NA`. One cell is `n 4`, which is not a number.
- Technology names still carry footnote digits (`Boilers4`, `Turbines2`, `Engines3`).
- CH4 and the N-gas column use different PostgreSQL types on different IPCC 2 sheets (text vs float vs bigint). A value such as `0.2` cannot survive a bigint column.

**Repository use.** The embedded EPA industrial screen does not calculate from these rows. `calculate_ipcc_industry` multiplies a client-supplied factor. No Scope 1 service selects `ipcc_2_industrial` by code. The rows are reference data with no calculator bound to them.

They are not a PTA carbon mass balance. They do not mention terephthalic acid, acetic acid, p-xylene, or an oxidation reactor.

### 1.3 IPCC 2 Energy and IPCC 2 Manufacturing

| Table | Rows | Columns |
| --- | ---: | --- |
| `IPCC 2 Energy` | 91 | `Fuel`, `Sub Type` (text); `EF CO2` (text); `EF CH4` (bigint); `EF NO2` (float) |
| `IPCC 2 Manufacturing` | 53 | same types |
| `IPCC_2_Commercial_Institutional` | 53 | same family; not in the Noventra request list, counted because it sits beside the others |
| `IPCC_2_RESIDENTIAL_AND_AGRICULTURE_FORESTRY_FISHING_FISHING_FAR` | 53 | same; the table name is truncated |
| `IPCC Residential` | 19 | separate residential sheet |

`ipcc_2_energy` has 37 distinct labels and 91 rows, so fuels repeat across subtypes. `kg_co2`, `kg_ch4`, and `kg_n2o` are null. `EF CO2` being text and `EF CH4` being bigint is a column-type defect: CH4 factors that are not whole numbers cannot be stored faithfully, and CO2 factors that contain spaces or footnotes will not land in `kg_co2`.

**Repository use.** `IpccCalculatorScreen` has an “Energy Industries” category that tries these table names. That category is outside the embedded flaring/venting panel. `calculate_stationary_combustion` does not load them.

### 1.4 IPCC transport and mobile machinery

All of these are `imported_from_sheet`, publisher IPCC, effective dates null, and `kg_co2e` / gas columns empty unless noted.

| Table | Rows | Distinct labels | Unit populated |
| --- | ---: | ---: | ---: |
| `IPCC 3` | 3 | 0 | 3 |
| `IPCC 3  CO2` (two spaces) | 10 | 7 | 10 |
| `IPCC 3 ROAD TRANSPORT` | 7 | 7 | 7 |
| `IPCC 3 Road Transport with Vehicle Type` | 8 | 8 | 8 |
| `IPCC 3 USA GASOLINE AND DIESEL VEHICLES` | 26 | 7 | 26 |
| `IPCC 3 ALTERNATIVE FUEL VEHICLES` | 12 | 5 | 12 |
| `IPCC 3 EUROPEAN GASOLINE AND DIESEL VEHICLES` | 33 | 4 | 33 |
| `IPCC 3 OFF-ROAD MOBILE SOURCES AND MACHINERY` | 12 | 3 | 12 |

The frontend still knows these names (`IpccCalculatorScreen` table candidate lists) and the API still has `calculate_ipcc_road`, `calculate_ipcc_road_vehicle`, `calculate_ipcc_usa_vehicles`, and `calculate_ipcc_alt_fuel`. Each is quantity × a factor taken from the request, or one of CH4 / N2O chosen by `selected_factor`. The column picker also accepts `NO 2` as N2O (`pickFirst` includes both `NO 2` and `N2O`). That alias hides the labeling problem rather than correcting it.

The verified mobile engine does not read these tables. It reads the EPA mobile sheets.

Duplicate labels are expected where one fuel has many vehicle or year rows. Examples from `factor_rows`: `ipcc_3_european_gasoline_and_diesel_vehicles` and `ipcc_3_usa_gasoline_and_diesel_vehicles` repeat labels. They were not deduplicated.

### 1.5 EPA fuel sheets used by stationary combustion

**Database fuel names.**

- Fuel EPA 1 (17): Agricultural Byproducts, Anthracite, Bituminous, Coal Coke, Lignite, Mixed (Commercial Sector), Mixed (Electric Power Sector), Mixed (Industrial Coking), Mixed (Industrial Sector), Municipal Solid Waste, Peat, Petroleum Coke (Solid), Plastics, Solid Byproducts, Sub-bituminous, Tires, Wood and Wood Residuals.
- Fuel EPA 2 (7): Blast Furnace Gas, Coke Oven Gas, Fuel Gas, Landfill Gas, Natural Gas, Other Biomass Gases, Propane Gas.
- Fuel EPA 3 (39): the stored names include Distillate Fuel Oil No. 1, No. 2, and No. 4, Residual Fuel Oil No. 5 and No. 6, Liquefied Petroleum Gases (LPG), Motor Gasoline, Biodiesel (100%), Ethanol (100%), Crude Oil, Used Oil, Naphtha (`Naphtha (<401 deg F)`), Petrochemical Feedstocks, and Bagasse. There is no row named Diesel. The mobile sheet is the table that uses the name Diesel Fuel. The stationary engine matches the fuel string exactly, so a label of “diesel” does not select Distillate Fuel Oil No. 2 by itself.

Natural gas, fuel oil, LPG, and naphtha are present as US EPA fuel names. There is no row named PTA off-gas, fuel oil (Pakistan grade), or furnace oil.

**Column types on `Fuel EPA 1`, confirmed in `information_schema`.**

| Column | Type |
| --- | --- |
| `Category`, `Fuel Type` | text |
| `Heat Content (HHV)` | double precision |
| `HIV Unit` | text (column name says HIV, not HHV) |
| `CO2 Factor`, `CH4 Factor`, `N2O Factor` | double precision |
| `CO2 Unit`, `CH4 Unit` | text |
| `N20 Unit` | text (digit zero, not the letter O) |
| `CO2 Factor_1`, `CO2 Unit_1`, `CH4 Factor_1`, `CH4 Unit_1` | text |
| `N2O Factor_1` | bigint |
| `N2O Unit` | text |

Fuel EPA 2 and Fuel EPA 3 follow the same family. The engine in `factors_for_row` reads both the per-mmBtu columns and the `_1` columns and strips commas from text. A bigint `N2O Factor_1` cannot hold a decimal gram factor. The code comment in `EPA_AUDIT_05_FACTOR_VALIDATION.md` already recorded comma-formatted text such as `" 2,602 "` on Fuel EPA 1. This inventory re-confirmed the types, not every cell.

**`factor_rows` gas columns are not the calculation source.** For `fuel_epa_1`, `kg_co2` is populated on 1 of 17 rows and `kg_ch4` on 16 of 17. `kg_n2o` and `kg_co2e` are 0. The ETL copies a column whose header contains `CH4 Factor` into `kg_ch4` whenever the text looks numeric. Those CH4 sheet values are grams, so `kg_ch4` is mislabeled. `calculate_stationary_combustion` does not read `kg_ch4`. It reads the attribute JSON and divides grams by 1,000 itself.

**Actively consumed.** Yes, by `POST /api/v1/calc/epa/stationary` and by the record save that calls the same function.

### 1.6 EPA mobile sheets

`ref."Mobile Combustion"` columns: `Fuel Type` (text), `kg CO2 per unit` (double precision), `Unit` (text). Ten fuels, all CO2 only:

| Fuel | Unit | kg CO2 per unit |
| --- | --- | ---: |
| Aviation Gasoline | gallon | 8.31 |
| Biodiesel (100%) | gallon | 9.45 |
| Compressed Natural Gas (CNG) | scf | 0.05444 |
| Diesel Fuel | gallon | 10.21 |
| Ethanol (100%) | gallon | 5.75 |
| Kerosene-Type Jet Fuel | gallon | 9.75 |
| Liquefied Natural Gas (LNG) | gallon | 4.5 |
| Liquefied Petroleum Gases (LPG) | gallon | 5.68 |
| Motor Gasoline | gallon | 8.78 |
| Residual Fuel Oil | gallon | 11.27 |

On-road gasoline and diesel sheets add `Vehicle Type`, `Model Year` (text on the diesel sheet), `CH4 Factor`, and `N2O Factor` as double precision, in grams per vehicle-mile. Non-road rows are grams per gallon. `kg_co2` / `kg_ch4` / `kg_n2o` on `factor_rows` are empty for all four mobile datasets; the engine uses attributes.

**Actively consumed.** Yes, by `calculate_mobile_combustion`. Publication year is null in both the dataset and the accounting result.

### 1.7 EPA Refrigerant GWP

**Database columns.** `ASHRAE #` (text), `100-year GWP` (text), `Blend Composition` (text). 30 rows. `factor_rows.label` is empty (the ETL does not look for `ASHRAE #`). `kg_co2e` is null on all 30 rows. The GWP lives in the JSON attribute `100-year GWP`.

**Repository rule, which matches this shape.** `refrigerant_leakage.py` reads only that attribute, rejects a missing, duplicate, zero, or non-numeric value, and will not use `kg_co2e`. The blend allowlist is shorter than the sheet: HCFC/CFC blends and zero-GWP blends on the sheet are refused even if present. Pure HFC GWPs are not in this table; they are the Table 11 list in code. UK refrigerant factors (166 rows, dataset `uk_refrigerant_factors`) are a different library and are not read by this function.

**Actively consumed.** Yes, for blends only, by `POST /api/v1/calc/epa/refrigerant-leakage`.

The sheet does not contain an AR5 label or a publication date. The AR5 claim is in the Python module, tied to EPA Hub Tables 11 and 12.

### 1.8 DEFRA / DESNZ

**Database, dataset `desnz_ghg_conversion_factors_2026`.**

| Field | Stored value |
| --- | --- |
| Publisher | Department for Energy Security and Net Zero (DESNZ) |
| Title | Greenhouse gas reporting: conversion factors 2026 |
| Version | `2026 full set and revised flat file` |
| Effective | 2026-01-01 through 2026-12-31 |
| Rows | 74 |
| `kg_co2e` populated | 74 |
| `kg_co2`, `kg_ch4`, `kg_n2o` | 0 |
| Country on every grouped row | United Kingdom |
| Reporting year | 2026 |
| Verification | verified |

Source note on the dataset: full set published 11 June 2026; revised flat file dated 31 July 2026; the July correction did not change the electricity-generated or district-heat cells loaded here. The note is truncated in the query at 180 characters. It is a database note, not a re-check of the DESNZ spreadsheet in this pass.

| Category | Boundary | Unit | Rows | kg CO2e range |
| --- | --- | --- | ---: | --- |
| `purchased_electricity` | `electricity_generated` | kg CO2e/kWh | 1 | 0.13096 |
| `purchased_heat_steam` | `district_heat` | kg CO2e/kWh | 1 | 0.17529 |
| `fuel_energy_wtt_electricity` | `wtt_electricity_generation` | kg CO2e/kWh | 1 | 0.03682 |
| `fuel_energy_wtt_electricity` | `wtt_electricity_td` | kg CO2e/kWh | 1 | 0.00359 |
| `fuel_energy_wtt_heat` | `wtt_heat_steam` | kg CO2e/kWh | 2 | 0.03341 |
| `fuel_energy_wtt_heat` | `wtt_heat_distribution` | kg CO2e/kWh | 1 | 0.00176 |
| `fuel_energy_td_losses` | `transmission_and_distribution` | kg CO2e/kWh | 2 | 0.00945 to 0.01299 |
| `fuel_energy_wtt_fuels` | `wtt_fuels` | kg CO2e/kWh Gross CV | 17 | 0.02519 to 0.06512 |
| `fuel_energy_wtt_fuels` | `wtt_fuels` | kg CO2e/kWh Net CV | 17 | 0.02736 to 0.07214 |
| `fuel_energy_wtt_fuels` | `wtt_fuels` | kg CO2e/litres | 12 | 0.09289 to 0.69539 |
| `fuel_energy_wtt_fuels` | `wtt_fuels` | kg CO2e/tonnes | 17 | 344.30947 to 912.22817 |
| `fuel_energy_wtt_fuels` | `wtt_fuels` | kg CO2e/cubic metres | 2 | 0.33660 |

Gas coverage stored on the sampled rows: “CO2, CH4, and N2O, reported as kg CO2e”. The three gases are not stored separately.

**Older UK sheets, still present and still used by the UK Scope 1 screens.**

| Table | Rows | Notes from `factor_rows` |
| --- | ---: | --- |
| `UK_Fuel_Factors` | 169 | Columns `Activity`, `Fuel`, `Unit`, `kg CO2e`, `kg CO2e of CO2 per unit`, `kg CO2e of CH4 per unit`, `kg CO2e of N2O per unit` (all factors double precision). `kg_co2` populated on only 4 of 169 ETL rows. 52 labels |
| `UK_Passenger_factors` | 156 | `kg_co2e` on 26 rows. Label `cars (by market segment)` repeats 88 times because the ETL label is not unique per variant |
| `UK_delivery-factors` | 162 | HGV labels repeat (64 rows each for two HGV labels) |
| `UK_refrigerant_factors` | 166 | `kg_co2e` on 96 rows. Label `blends` repeats 84 times |

No DESNZ row is Pakistan. Well-to-tank and T&D rows are Scope 3 fuel-and-energy factors. The UK electricity engine rejects them for Scope 2. The EPA location engine also rejects `electricity_generated`.

**Approved library.** `ref.factor_library_entries` has two approved rows, both reproducing the DESNZ 2026 UK factors:

| Activity | Country | Year | Value | Unit | Gas | Boundary |
| --- | --- | ---: | ---: | --- | --- | --- |
| electricity | GB | 2026 | 0.13096 | kg CO2e/kWh | CO2e | `electricity_generated` |
| heat | GB | 2026 | 0.17529 | kg CO2e/kWh | CO2e | `district_heat` |

There is no `gwp_version` column. A query that selected one failed with `column "gwp_version" does not exist`. The model in `fastapi_app/factor_library_models.py` confirms the real columns: `gas`, `numerator_unit`, `denominator_unit`, `applicable_year`, `publication_year`, `emissions_boundary`. Scope 1 combustion does not read this library. It is the approval layer added in `db/migrations/0018_emission_factor_library.sql` and used by later financed-emission factor binding.

### 1.9 Heat and steam sheet versus the EPA constant

`ref."heat and steam"` has 2 rows. `ref."heat and steam EBT"` has 1 row.

The EBT row, including the stored whitespace: activity `Steam and Heat` plus a newline, unit `mmBtu` plus a newline, `kg CO2 / mmBtu` = 66.33, `CH4` = 1.25, column `N20` = 0.125. Those three numbers match `CO2_KG_PER_MMBTU`, `CH4_G_PER_MMBTU`, and `N2O_G_PER_MMBTU` in `scope2_heat_steam.py`. The calculator does not query the row. The column is spelled `N20`. Dataset publisher is `legacy`.

`kg_co2e` on both heat datasets is null.

## 2. Are the factors suitable for an industrial facility in Pakistan?

| Library | Suitable as Noventra’s default? | Why |
| --- | --- | --- |
| Fuel EPA 1/2/3 | Usable for a first stationary inventory if the plant can state US units or a documented conversion, and if each plant fuel is mapped to one EPA name. Not a Pakistan official factor. | Natural gas, distillate, residual oil, and LPG exist. Furnace-oil and gas-composition factors do not. HHV is the sheet HHV, not a Karachi gas analysis. Municipal solid waste and blends will not calculate. |
| EPA mobile sheets | Usable for company vehicles and some non-road equipment after the vehicle name is matched. | Factors are US gallon, scf, and g/mile. No Pakistan vehicle CH4/N2O table. |
| EPA refrigerant GWP | Suitable for the listed HFC blends and the Table 11 pure HFCs. | GWP is a gas property, not a country factor. SF6, fire-suppression agents outside the allowlist, and ammonia are not covered. The 100-year value is text and has no edition column. |
| IPCC 1 and IPCC 2 family | Not suitable to calculate from, in the current column state. | CO vs CO2 naming, NO2 vs N2O naming, text/bigint mix, footnote debris, and `n 4` / `NA` cells. No service selects them for the verified total. They are also combustion factors, not PTA process factors. |
| IPCC transport sheets | Not the verified mobile method. | Quantity × client factor. US and European vehicle tables, not a Pakistan fleet. |
| DESNZ 2026 and UK fuel sheets | Not for this site’s Scope 1 or Scope 2. | Every verified DESNZ geography in the table is United Kingdom. Well-to-tank rows are upstream of combustion. |
| Heat and steam EBT | The numbers match a US purchased-steam factor that assumes natural gas at 80 percent efficiency. | Wrong assumption if Noventra’s steam is raised on site (that is Scope 1 fuel) or bought from a residual-oil or coal boiler. |
| Pakistan grid | No row. | Queries on `attributes.country`, `label`, and category `purchased_electricity` returned only the UK DESNZ electricity row plus UK well-to-tank electricity and heat. The legacy constant 0.425 remains in `EmissionFactors.ts` and is not a `factor_rows` record. |

## 3. Duplicate and ambiguous records

Confirmed in the database:

- ETL `label` is null for IPCC 1, IPCC 2, IPCC 2 Industrial, utility sources, kilns, EPA refrigerant names, and `stationary_combustion`. Lookups that search `label` will miss them. Lookups that search attribute keys still work, which is what the EPA engines do.
- Repeated labels are real for UK passenger cars (88), UK refrigerant blends (84), UK HGV delivery rows (64), on-road gasoline and diesel year/vehicle rows, IPCC vehicle rows, and `ipcc_2_energy` (91 rows, 37 labels).
- Two heat rows exist on `ref."heat and steam"` and one on `heat and steam EBT`. The EPA Scope 2 function ignores both and uses code constants.
- `ref."Stationary Combustion"` (64 rows, CO2 factor and units only, 3 rows with `kg_co2`) is a second stationary library. The verified engine uses Fuel EPA 1/2/3 (63 fuels), not this table.
- Dataset codes `fuel_epa_1` and the physical name `Fuel EPA 1` are the same ETL. There is no second active Fuel EPA dataset with a different version.

Confirmed in the repository, and consistent with the column catalog:

- `N20 Unit` and heat-sheet `N20` are spelling defects. The stationary parser accepts `N20 Unit` as the N2O unit (`stationary_combustion.py` reads `N20 Unit` or `N2O Unit`).
- `HIV Unit` is the stored name for HHV unit.
- IPCC `NO 2` / `EF NO2` is the stored name where the methodology expects N2O.

## 4. What is actively consumed

| Dataset or sheet | Consumed by a verified Scope 1 or Scope 2 save? |
| --- | --- |
| `fuel_epa_1`, `fuel_epa_2`, `fuel_epa_3` | Yes. Stationary combustion |
| `mobile_combustion`, `on_road_gasoline`, `on_road_diesel_alt_fuel`, `non_road_vehicle` | Yes. Mobile combustion |
| `epa_refrigerant_gwp` | Yes, blends only |
| Table 11 pure-HFC numbers | Yes, from code, not from `factor_rows` |
| `desnz_ghg_conversion_factors_2026` purchased electricity and district heat | Yes, UK engines only, and only for United Kingdom |
| DESNZ well-to-tank and T&D rows | Scope 3 fuel-and-energy code, not Scope 1 or Scope 2 |
| `uk_fuel_factors`, UK passenger, UK delivery, UK refrigerant | UK screens and `POST /api/v1/calc/uk/...`. Not the EPA verified headline |
| `heat_and_steam_ebt` | Numbers match the EPA heat function. The function does not read the row |
| IPCC 1, IPCC 2 family, IPCC 3 family | Loaded by the unmounted or embedded-hidden IPCC UI, or accepted as a client factor. Not the verified annual total |
| `factor_library_entries` | Two UK Scope 2 approvals. Not read by stationary, mobile, or refrigerant |
| CBECS, ICE, motor-vehicle efficiency, PPP GDP, country sector intensity | Other products. Leave them alone for Noventra Scope 1 and Scope 2 |
