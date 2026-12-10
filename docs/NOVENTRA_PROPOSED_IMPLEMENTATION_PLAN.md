# Noventra proposed implementation plan

Discovery date: 1 December 2026. Planning only. The 1 December instruction not to add tables is superseded for the operational register: F.2A adds equipment, status, meter, and process-stream tables, F.2B adds product, material, production, movement, and note tables, F.2C adds fuel, electricity, meter-reading, and operating-record tables, and F.2D adds workbook, mapping, provenance, and review tables. F.2E adds the business-key identity columns on those import tables. None of these import factors or change calculators.

9 December 2026: F.0C is the current build sequence. F.2A–F.2D record operational data and do not change the calculators below. 10 December 2026: F.2E accepts that local foundation after correcting import identity. F.2F completes the workbook mapping so the M1 layouts can be configured. Phases 1–7 remain the later calculator plan. The requirements matrix, data model, import rules, and screens are in `docs/NOVENTRA_REQUIREMENTS_GAP_MATRIX.md`.

The EPA inventory already has a reportable shape: server calculation, `app.emission_activities`, organization checks, a reporting year, and `buildReportingTotals`. Noventra work should add methods and factors inside that shape. It should not replace `emission_activities`, split Fuel EPA into a new store, or revive the legacy Scope 1 tables.

Out of scope for every phase: Scope 3 category calculators, PCAF, facilitated emissions, Use of Proceeds, securitization, CBECS, ICE, and the motor-vehicle efficiency sheets.

## Principles

1. Keep `calculate_stationary_combustion`, `calculate_mobile_combustion`, `calculate_refrigerant_leakage`, `calculate_location_electricity`, and `calculate_purchased_heat_steam` as the authorities for the sources they already cover.
2. Keep AR5 (CO2 1, CH4 28, N2O 265, and the existing HFC allowlist) unless Noventra’s reporting basis explicitly requires another edition. A second edition is a new `GWP_SETS` key, not a silent replacement.
3. Store any new Pakistan factor as `ref.factor_rows` with the same verification fields the electricity selector already requires. Do not put 0.425 back into `EmissionFactors.ts`.
4. A new source gets its own `legacy_source` accounting version and a line in `verifiedScope1Lines` or the Scope 2 block. Writing only a legacy table will not enter the dashboard.
5. Do not calculate from `IPCC 1` or `IPCC 2 Industrial` until the column names and the `NA` / `n 4` cells are repaired. Those sheets are not the PTA method anyway.
6. Missing data stays missing. The screening banner already says that.

## Phase 0 — Client data, no product change

Collect the items in `docs/NOVENTRA_REQUIREMENTS_GAP_MATRIX.md` under “Client data that changes the status”.

Decisions that must be written down before build:

- Which fuels are burned on site, and the meter unit for each.
- Whether steam is raised on site, purchased, or both.
- Which grid region and which factor publication Noventra will accept for electricity. No Pakistan factor is in the database.
- Whether process CO2 will be a carbon balance or a measured off-gas method.
- Whether anaerobic wastewater and biogas exist.
- Which refrigerants, fire agents, and SF6 equipment are on site.

Until those answers exist, Phases 3 through 6 stay specified and unbuilt.

## Phase 1 — Stationary combustion for plant meters

**Reuse.** `calculate_stationary_combustion`, `factors_for_row`, `save_epa_stationary_record`, `StationaryCombustionSection`, Fuel EPA 1/2/3.

**Add in front of the existing function, on the server.** Conversions into a unit the engine already accepts:

- litres of liquid fuel → US gallon, using the same 3.78541 factor already in `mobile_combustion._LITERS_PER_GALLON`;
- metric tonne → short ton (2,204.62 lb, declared next to the existing gallon factor);
- Sm3 or Nm3 of gas → MMSCF only when the Fuel EPA row already has an HHV, which is the path `factors_for_row` uses today.

The converted quantity, the original quantity, and the conversion factor go into `raw`. The emission math stays in `calculate_stationary_combustion`. Do not accept a client emission factor.

**Validate, do not import a new library yet.** Map Noventra’s fuel names onto the 63 Fuel EPA names. Natural gas is on Fuel EPA 2. Distillate and residual oils are on Fuel EPA 3. If a fuel has no complete CO2, CH4, and N2O triple, the engine already fails. Leave that failure in place.

**Do not.** Point stationary combustion at `IPCC 1`. Recalculate historical `scope1_fuel_entries` (4 rows) automatically. Those stay excluded, which is what `UNRECONCILED_STATIONARY_KEYS` already does.

**Done when.** A litre or metric-tonne quantity for a mapped fuel returns the same CO2e as the equivalent gallon or short ton, biogenic fuels still exclude CO2, and the record’s `legacy_source` remains `epa_stationary`.

## Phase 2 — Mobile equipment that is actually on site

**Reuse.** `calculate_mobile_combustion` and `VehiclesMobileSection`.

**Validate.** Match forklifts, loaders, and trucks to `non_road_vehicle` or the on-road vehicle type. Diesel Fuel, Motor Gasoline, LPG, and CNG already have CO2 rows. Litres already convert.

**Add only if a name is missing.** A new equipment row belongs in the existing non-road dataset, with CH4 and N2O in grams per gallon, not in a parallel calculator. If the site has no model year for an on-road vehicle, the current year matcher already fails closed. Do not default a year.

**Do not.** Switch mobile CO2 to the IPCC 3 vehicle sheets. Do not treat biogas blends as biodiesel (100%).

## Phase 3 — Purchased electricity for Pakistan

**Reuse.** `resolve_location_factor` and `calculate_location_electricity`. The selector is the product. The missing piece is the row.

**Add one verified `factor_rows` record** after the source document is chosen (utility factor or a published national generation or consumption factor). Required attributes, because `_candidate_failure` rejects anything less:

- category `purchased_electricity`;
- `verification = verified`;
- `method = location_based`;
- boundary `consumption` or `purchased_electricity` (the UK row’s `electricity_generated` will not match);
- country and grid region spelled the way the form will send them;
- `reporting_year`, `publication_year`, `source_document`, `gas_coverage`;
- unit `kg CO2e/kWh` or `kg CO2/kWh`;
- publisher other than blank, `legacy`, `placeholder`, or `unverified`;
- dataset `effective_from` / `effective_to` covering that year.

If two published factors exist for the same country, region, and year, the function returns an error. That is the right behavior. Do not average them in the calculator.

**Also reuse the library approval step** in `ref.factor_library_entries` the way the two GB 2026 rows were approved, after the catalog row exists. Scope 2 calculation reads `factor_rows`, not the library, so the catalog row is the one that unblocks the form.

**Do not.** Use the DESNZ 0.13096 factor, the legacy 0.425 constant, or a UAE factor. Do not deduct renewable kWh. The current function already keeps contractual renewables out of the location total.

**Done when.** A Pakistan kWh quantity for the chosen year saves `scope2_location_electricity_v1` and appears in `buildReportingTotals`, and a year with no row still saves nothing.

## Phase 4 — Purchased steam, and cooling only if it exists

**First question.** If the boilers are inside Noventra’s boundary, the fuel is Phase 1. Purchased steam stays empty. The heat function already returns `onsite_combustion` for on-site wording.

**If steam is purchased.** Keep `calculate_purchased_heat_steam` for the US Table 7 case. For a supplier-specific factor, add a sibling resolver next to `resolve_location_factor`, not a change to the UK heat function. Store the supplier factor as a verified row with its own unit. Convert GJ or tonne of steam to the row’s unit in that resolver. Keep AR5 when the row is split into CO2, CH4, and N2O. If the supplier publishes only kg CO2e, store gas coverage as CO2e and do not invent a CH4 split.

The current constants (66.33 / 1.250 / 0.125 per mmBtu) match `ref."heat and steam EBT"` but assume natural gas at 80 percent efficiency. They are the wrong default for a residual-oil or coal supplier. Leave them as the explicit US method. Do not apply them silently to Noventra.

**Cooling.** There is no function. Add one only after the client confirms purchased cooling. A purchased-cooling kWh factor can use the same electricity selector if the client agrees it is grid electricity driving the chillers. A refrigerant leak from Noventra-owned chillers stays in Phase 6’s refrigerant path and must not also be counted as purchased cooling.

**Do not.** Point Pakistan steam at DESNZ 0.17529 kg CO2e/kWh.

## Phase 5 — PTA process CO2

**New method, same table.** A new module beside `stationary_combustion.py`, for example a process-balance function, saving with a new `legacy_source` such as `pta_process_v1` through the same organization, assessment-year, and `emission_activities` pattern as `save_epa_stationary_record`. Register it in `routers/calc.py`. Add one line in `verifiedScope1Lines`.

**Method, after the client data arrives.** Prefer a carbon balance: carbon in p-xylene and net acetic acid, carbon in PTA and measured by-products, difference as process CO2. Stoichiometric constants belong in code next to the flare molar masses, with the source equation named, not in an IPCC combustion sheet. If the site has a stack measurement instead, store the measured CO2 and the test reference; do not multiply it by an IPCC 2 Industrial CH4 factor.

**Off-gas and oxidizers.** If the balance already includes reactor CO2, a second oxidizer calculation double-counts. Supplemental fuel fired in a thermal oxidizer is stationary combustion (Phase 1) when the fuel is metered. Destruction efficiency is a process term only for VOC carbon that is not already in the balance. Do not extend `calculate_ipcc_flaring` for this. Its CH4 multiplier of 28 and its oil-and-gas component list are the wrong model, and its result is outside the verified total for a reason.

**Do not.** Mount `calculate_ipcc_industry`. Do not clean the IPCC 2 Industrial sheet and then call it a PTA factor.

## Phase 6 — Wastewater, biogas, refrigerants, fire suppression, SF6

**Wastewater CH4 and N2O.** New functions, IPCC 2019 industrial wastewater, only after COD/BOD, treatment path, and discharge are known. Reuse `GWP_SETS["AR5"]`. Do not read `ref.waste`. Save as its own `legacy_source` values so CH4 and N2O can be withheld independently when a parameter is missing.

**Biogas.** If biogas is burned in a boiler, map it to Landfill Gas or Other Biomass Gases only when the composition supports that EPA row; otherwise keep the current `needs_review` refusal. Metered combustion uses Phase 1. A recovery credit is not an emission reduction in Scope 1 unless the reporting basis says so. Do not invent an avoided-emission line.

**Refrigerants.** Keep `calculate_refrigerant_leakage`. Confirm the site’s gases against the Table 12 allowlist and `_PURE_SPECS`. A user leak rate stays labeled `user_assumption`.

**Fire suppression and SF6.** New activity types that reuse the mass × GWP structure, with their own allowlists. SF6 at 23,500 is already the number the refrigerant module refuses to apply. Put that GWP on an SF6 nameplate method (nameplate kg × user leak rate, or measured top-up), not by deleting SF6 from `_EXCLUDED`. Fire-suppression releases are measured kg × the agent GWP. Ammonia and CO2 extinguishers need an explicit decision; CO2 as a refrigerant is refused today.

## Phase 7 — Provenance, duplicates, and the annual total

Do this with the first new save path, not as a separate rewrite.

| Existing hook | Change |
| --- | --- |
| `emission_activities.raw` | Already stores the calculation. Add original unit, conversion, and source document id there |
| `factor_dataset_id`, `factor_row_id` | Keep writing them. Pure-HFC rows will still have a null dataset id; that is documented in `refrigerant_leakage.py` |
| `scope3_records.activity_input_fingerprint` | Copy this pattern into the stationary, mobile, electricity, and any new saver so a repeated POST does not double-count |
| `buildReportingTotals` / `dashboardEmissions.ts` / `resultsExport.ts` | Add each new verified line once. Keep legacy keys excluded. Keep biogenic CO2 and, until built, purchased cooling outside the total |
| Evidence files | No GHG attachment table exists. A file can wait. The factor row id and the methodology string should ship with the first record |

Organization isolation stays `require_org_context` plus the assessment and counterparty checks in `stationary_records.py`. New savers should call those helpers rather than a new tenancy model.

## Suggested order

F.2A, F.2B, F.2C, and F.2D come before Phase 1. The table below is the calculator sequence after those operational tasks are accepted. Phase 1 does not start from an unconfirmed gas boundary. Phase 3 does not start without an approved Pakistan factor. Phase 5 stays blocked on outlet-flow method and release boundaries. Purchased cooling and market-based electricity stay deferred.

| Order | Phase | Why this order |
| --- | --- | --- |
| 1 | F.2A–F.2D operational records | Gives the calculators a validated source. Specified in the F.0C section below |
| 2 | Phase 1 stationary units and fuel map | Largest likely Scope 1 source, engine already verified |
| 3 | Phase 2 mobile name check | Small, same engine |
| 4 | Phase 3 Pakistan electricity row | Unblocks Scope 2 without a new formula |
| 5 | Phase 4 steam decision | On-site boiler fuel stays in Phase 1 |
| 6 | Phase 5 PTA balance | Needs process data and a new method |
| 7 | Phase 6 wastewater, biogas, SF6, fire suppression | Each is its own method and its own client dataset |
| 8 | Phase 7 fingerprint | Ship with the first saver that Noventra will use twice |

## F.0C — F.2 before any calculator change

F.2 stores organization-owned operational records on the existing facility model. It does not write `app.emission_activities`, approve a factor, or change a formula. Acceptance for each task is in the gap matrix. The required order is F.2A before F.2C, and F.2A, F.2B, and F.2C before F.2D. F.2B can be built beside F.2A because production and materials attach to a facility, not to a meter.

| Task | Builds | Does not build |
| --- | --- | --- |
| F.2A | Equipment, status history, meters and data-source identifiers, including process-stream tags with transmitter state | Fuel quantities, production values, Excel import, emission rows |
| F.2B | Products, monthly production, materials, consumption and stock movements | A carbon-balance calculation, or a rule that one product has only one row per month |
| F.2C | Fuel volume, calorific value and energy as supplied; purchased electricity and on-site generation, with register readings kept separate | A merge of UTL-01 and UTL-06, a correction of the January 2026 electricity cell, a Scope 2 save |
| F.2D | Mapped Excel preview, provenance, quality flags, authorized corrections, safe re-import | Silent replacement of source values, and reading a dash as confirmed no operation |
| F.2E | Acceptance of the local register, including a business-key import identity | A calculator connection, and a malware scanner or object store |
| F.2F | Fixed values, worksheet row ranges, and multiple mappings on one workbook | Inferring a unit or classification from a header, DCS time series, and an emission calculation |

F.2A is implemented locally in migration `0029_industrial_register.sql`. F.2B is implemented locally in migration `0030_industrial_production_materials.sql`. F.2C is implemented locally in migration `0031_industrial_fuel_electricity.sql`. F.2D is implemented locally in migration `0032_industrial_import.sql`. F.2E corrects import identity in migration `0033_industrial_import_identity.sql`. F.2F adds no migration. Calculator Phases 1–7 wait for the scientific tasks named in the gap matrix. The local operational foundation is accepted. The M1 worksheet layouts can be represented by configured mappings. The register is not deployed and is not connected to an emission engine. No task in F.2 activates AR6 or approves a Pakistan grid factor.

### F.2A local implementation, 9 December 2026

Migration `0029` adds `industrial_equipment`, `industrial_equipment_status`, `industrial_meters`, and `industrial_process_streams`. Rows are organization-owned, facility ownership is checked, and deletion is refused while a row is referenced. An absent transmitter is a process stream with no meter identifier. A unit has no default; the text `unknown` is stored only when it is sent.

The module code is `industrial_operations`. It is active, has no calculation methods, and is not reporting-eligible. A questionnaire answer or an industry selection does not grant it. An enforced organization needs a platform-administrator grant. Editors with `can_edit_activities` can write. Viewers can read. Customer users cannot change their own grants.

API, all under `/api/v1` and all requiring the module:

- `GET` and `POST /operations/equipment`
- `GET` and `POST /operations/equipment/{equipment_id}/status`
- `GET` and `POST /operations/meters`
- `GET` and `POST /operations/streams`
- `DELETE` on equipment, meters, and streams returns 405

The workspace route is `/workspace/operations`. The equipment view shows the equipment register, meter and tag register, status history, facility filter, and equipment-to-meter links. It does not store fuel or emission results. Production and materials are the F.2B view on the same route.

Targeted checks: `tests/test_phase_f2a_register.py` and `tests/test_phase_f2a_postgres.py` passed on disposable PostgreSQL. Frontend `operations/rules.test.ts` and `workspaceConfig.test.ts` passed. The existing `tsc -p tsconfig.app.json` failure remains TS5103 from `ignoreDeprecations: "6.0"`; the F.2A files added no further diagnostics. A local browser pass created a synthetic boiler, registered meter `SYN-STEAM`, kept both operating and offline status events, hid that site’s rows when the other site was selected, and showed a viewer the register without an add action. `app.emission_activities` stayed at zero.

The F.2A sentence that production and material tables were still absent is superseded by the F.2B section below. The sentence that Excel import was unbuilt is superseded by the F.2D section below. Emission calculation changes, scientific factor approval, AR6, a Pakistan electricity factor, and the PTA calculator remain unbuilt. Migration 0029 has not been applied outside disposable local PostgreSQL and has not been deployed. Migration 0029 also adds `user_organizations.permissions` when that column is absent, so `app.membership_can_edit` can be created on the historical upgrade baseline. Current schemas already have the column. The 0029 rollback does not drop it.

### F.2B local implementation, 10 December 2026

Migration `0030` adds `industrial_products`, `industrial_materials`, `industrial_production_records`, `industrial_material_movements`, and `industrial_operational_notes`. Products and materials are organization catalogs. Production and movements belong to a facility and a reporting period, and more than one row may share that month. Original quantities and units stay as reported. Missing, explicit zero, unknown, and not applicable stay distinct. Fresh, recycled, and unknown quantities are not combined into one feed.

Stock reconciliation is calculated when the register is read. It compares opening stock, receipts, consumption, transfers, and adjustments with closing stock for the same facility, period, inventory boundary, and compatible unit. A broken identity is flagged. Reported values are not rewritten, and a loss is not stored as an emission. Inferred consumption is shown separately from reported consumption.

The module remains `industrial_operations`. Editors with `can_edit_activities` can add records and change quality, remark, and the selected production flag. Viewers can read. A reference to another organization's product, material, or facility is rejected. Rows are retained, and a quality or selection change is appended to the notes table.

API, all under `/api/v1` and all requiring the module:

- `GET` and `POST /operations/products`
- `GET` and `POST /operations/materials`
- `GET` and `POST /operations/production`, plus `PATCH /operations/production/{record_id}` and `GET /operations/production/{record_id}/history`
- `GET` and `POST /operations/material-movements`, plus `PATCH /operations/material-movements/{movement_id}` and `GET /operations/material-movements/{movement_id}/history`
- `GET /operations/reconciliation`
- `DELETE` on products, materials, production, and movements returns 405

The same `/workspace/operations` screen adds the product register, production records, material register, movements, stock status, and a reporting-month filter.

Targeted checks: `tests/test_phase_f2b_register.py` and `tests/test_phase_f2b_postgres.py` passed on disposable PostgreSQL, and the F.2A register tests still passed. Frontend `operations/rules.test.ts` and `workspaceConfig.test.ts` passed. The existing `tsc -p tsconfig.app.json` failure remains TS5103 from `ignoreDeprecations: "6.0"`; the F.2B files added no further diagnostics. A local browser pass created synthetic product `SYN-RESIN` and production `12.50 t`, recorded synthetic feed movements, flagged closing stock 11 against an expected 13 without changing 11, hid those rows on the other site, and showed a viewer the records without an add action. `app.emission_activities` stayed at zero.

The F.2B sentence that fuel and electricity quantities were still absent is superseded by the F.2C section below. The sentence that Excel import was unbuilt is superseded by the F.2D section below. Emission calculation changes, scientific factor approval, AR6, a Pakistan electricity factor, and the PTA calculator remain unbuilt. This migration has not been applied outside disposable local PostgreSQL and has not been deployed.

### F.2C local implementation, 10 December 2026

Migration `0031` adds `industrial_fuel_records`, `industrial_electricity_records`, `industrial_meter_readings`, and `industrial_operating_records`. It extends `industrial_operational_notes` so a quality or remark change on these rows can be appended. Volume, mass, calorific value, and energy are stored as separate measurements. The register does not multiply volume by calorific value, convert diesel kilograms, or treat a blank unit as kWh. HHV/GCV, NCV, and unknown are stored as the reported energy basis.

Fuel rows may repeat for the same equipment, meter, and month. `source_series` keeps one reported series apart from another. Equal quantities on two series are marked suspected overlap and are not added into a consumption total. Different quantities stay an unconfirmed boundary and are not added either. A dash is rejected. Explicit zero, missing, unknown, not applicable, confirmed no operation, and an unresolved token stay distinct. Confirmed no operation is stored only when that state is chosen.

Purchased electricity, on-site generation, and exports are separate roles and are not added together. Monthly totals stay in a different table from cumulative meter readings. On Peak and Off Peak stay separate bands. Where a later cumulative reading and one monthly total share a meter, series, band, and unit, the register compares the reading change with that monthly total and flags a difference. The reported reading is not rewritten. A falling register is flagged. Steam generation and operating hours are operational rows, not purchased-heat activities.

The module remains `industrial_operations`. Editors with `can_edit_activities` write. Viewers read. Facility, equipment, and meter references must belong to the current organization and the same facility. Delete returns 405. Forced row-level security applies to the four new tables.

API, all under `/api/v1` and all requiring the module:

- `GET` and `POST /operations/fuel`, plus `PATCH /operations/fuel/{record_id}` and `GET /operations/fuel/{record_id}/history`
- `GET` and `POST /operations/electricity`, plus `PATCH /operations/electricity/{record_id}` and `GET /operations/electricity/{record_id}/history`
- `GET` and `POST /operations/meter-readings`, plus `PATCH /operations/meter-readings/{record_id}` and `GET /operations/meter-readings/{record_id}/history`
- `GET` and `POST /operations/operating-records`, plus `PATCH /operations/operating-records/{record_id}` and `GET /operations/operating-records/{record_id}/history`
- `GET /operations/energy-checks`
- `DELETE` on fuel, electricity, meter readings, and operating records returns 405

`/workspace/operations` adds Utilities and energy beside the equipment and production views. It lists fuel, purchased electricity, on-site generation, exports, meter readings, and steam or operating hours, with facility, equipment, meter, and month filters and the read-only checks above. No customer equipment, supplier, or workbook mapping is hardcoded.

Targeted checks: `tests/test_phase_f2c_register.py` and `tests/test_phase_f2c_postgres.py` passed on disposable PostgreSQL, and the F.2A and F.2B register tests still passed (11 tests together). Frontend `operations/rules.test.ts` and `workspaceConfig.test.ts` passed (10 tests). The existing `tsc -p tsconfig.app.json` failure remains TS5103 from `ignoreDeprecations: "6.0"`; a temporary `--ignoreDeprecations 5.0` check found no new diagnostics in the touched operations files after `replaceAll` was replaced. A local browser pass on disposable PostgreSQL saved synthetic gas volume 10 m3, calorific value 2 MJ/m3, and energy 7 MJ, kept a second series with the same volume as suspected overlap, saved purchased 55 and on-site generation 40 as separate roles, flagged register readings 100 then 140 against the purchased 55 without changing 140, saved steam 3 t, showed none of those rows on the other site, and showed a viewer the records without an add action. `app.emission_activities` stayed at zero.

The F.2C sentence that Excel import was unbuilt is superseded by the F.2D section below. Emission calculation changes, scientific factor approval, AR6, a Pakistan electricity factor, the PTA calculator, and the F.7A and F.7B reporting and map work below remain unbuilt. Migration 0031 has not been applied outside disposable local PostgreSQL and has not been deployed.

### F.2D local implementation, 10 December 2026

Migration `0032` adds `industrial_import_files`, `industrial_import_mappings`, `industrial_import_batches`, `industrial_source_values`, and `industrial_import_revisions`. Workbook bytes are stored in `industrial_import_files.content`. No separate object store exists in this application, so the file evidence stays in that bytea column under forced row-level security. `record_id` on a source value is a logical identifier and has no foreign key into an operational table, so dropping the import tables cannot cascade into accepted production, material, fuel, or electricity rows.

The importer lives in the existing `industrial_operations` module. A mapping is configuration: a name, a record type, a worksheet, a header row, and a column map from field name to a column letter or header text. Record types are equipment, meter, production, material movement, fuel, electricity, meter reading, and operating record. Noventra sheet names and equipment codes are not hardcoded. Historical DCS time series are not imported.

Preview reads the stored workbook and the mapping sent with the request. It shows the worksheets, the selected facility and periods, mapped and unmapped columns, parsed quantities with their original units, missing and invalid cells, suspected duplicates, and the existing stock and electricity reconciliation flags. It writes no batch and no accepted operational row. Users can change the mapping and preview again before commit.

Each imported cell keeps the file identifier and content hash, original filename, worksheet, cell reference, original cell text, parsed value and unit, mapping version, import time, importing user, organization, and facility. A formula is stored as formula text. A cached value, when the workbook already contains one, is stored separately and is not recalculated. A formula with no cached value is `formula_uncached`, its quantity stays null, and it is not stored as zero. The importer does not execute formulas, macros, external links, or embedded scripts.

Empty is missing. Numeric zero is explicit zero. The word unknown stays unknown. `n/a` is not applicable. A dash is token unresolved and does not become zero or confirmed no operation. Confirmed no operation is never set by the importer. An invalid value or an uncached formula blocks the operational row for that sheet row. A dash on production or material is kept as source provenance and does not become an operational quantity, because those tables do not allow `token_unresolved`. Fuel and electricity can store `token_unresolved` on the measurement. A blank production quantity can be stored as missing. Suspicious values are not rewritten.

The F.2D source identity below is superseded by the F.2E section. F.2D used organization, facility, mapping name, record type, worksheet, cell reference, and field. The mapping version and the file hash are not part of that identity. The hash identifies which file version was uploaded. An unchanged re-import adds no operational row. A changed cell opens one pending revision, keeps the accepted original, and shows the old and new values. An editor accepts or rejects it with a reason of at least 8 characters. The reviewer, time, and reason are stored. Identical quantities do not make two records the same physical consumption. Two natural-gas series stay separate. Gross-store and fresh-store material quantities stay separate through `inventory_boundary`. A monthly production value stays a monthly quantity. A synthetic anomalous electricity register is stored unchanged and flagged by the existing electricity reconciliation.

Commit holds an in-process lock for the organization, facility, mapping, and record type, and takes a PostgreSQL transaction advisory lock when the database is PostgreSQL. The unique source identity rejects a concurrent duplicate. An integrity error rolls the commit back and returns 409. A failed commit does not leave a partial operational row.

Upload accepts only a sanitized `.xlsx` basename. The file must be at most 1,048,576 bytes. The uncompressed zip must be at most 8,388,608 bytes. A workbook may have at most 12 worksheets, 2,000 rows, and 20,000 cells. Original text is limited to about 2,000 characters. Malformed, encrypted, macro-enabled, and externally linked workbooks are rejected. Rejection text uses the cell reference and does not include the cell value. Download of the stored workbook is limited to the current organization.

API, all under `/api/v1` and all requiring the module:

- `GET /operations/imports/fields`
- `POST /operations/imports/files`
- `POST /operations/imports/preview`
- `POST /operations/imports/commit`
- `GET /operations/imports`
- `GET /operations/imports/revisions`
- `POST /operations/imports/revisions/{id}/accept`
- `POST /operations/imports/revisions/{id}/reject`
- `GET /operations/imports/files/{id}`
- `DELETE` on an import file or a revision returns 405

`/workspace/operations` adds Import and review. An editor can upload a workbook, choose the facility and worksheet, map columns, preview, confirm, read import history, and accept or reject a pending revision. A viewer can read history and cannot upload, preview, or confirm. The screen does not calculate emissions.

Targeted checks: `tests/test_phase_f2d_register.py` (4) and `tests/test_phase_f2d_postgres.py` (1) passed. The F.2A–F.2D register and disposable PostgreSQL tests passed together (16). `tests/test_phase_e1_migration.py` passed (3) with `0032_industrial_import.sql` on the chain; 0032 inserts no rows. Frontend `operations` tests passed (2 files, 4 tests). `tsc -p tsconfig.app.json` still exits 2 with TS5103 from `ignoreDeprecations: "6.0"`. A temporary `--ignoreDeprecations 5.0` check found no diagnostics in the operations files, `UtilitiesEnergy`, `WorkspaceHome`, `workspaceConfig`, or `ModuleGuard`. A local browser pass on disposable PostgreSQL uploaded a synthetic workbook, previewed it with accepted writes 0, saved one production row, repeated the same file as 0 accepted and 5 unchanged, then imported a changed quantity as a pending revision from 40 t to 55 t. The stored quantity stayed 40 until an editor accepted the revision with a reason. `app.emission_activities` stayed at zero.

Evidence limitation: workbook bytes live in the RLS-protected bytea column because this application has no object store. A cached formula result is trusted as the cache already present in the file; it is not recalculated and it is not executed. There is no malware scanner beyond the structure, size, encryption, macro, and external-link checks. An authorized member can see that organization's cell values in preview and review. Logs and rejection messages do not include those values.

Still not built: DCS time-series ingestion, the confidential Noventra workbook import, emission calculations, emission activity writes, the PTA calculator, scientific factor approval, AR6, a Pakistan electricity factor, purchased cooling, market-based electricity, and the F.7A and F.7B work below. Migration 0032 has not been applied outside disposable local PostgreSQL and has not been deployed. The pre-commit preview shows quality and reconciliation flags. The old and new values for a changed cell are shown on the pending revision, and the accepted value is unchanged until that review. The cell-coordinate identity in this section is superseded by F.2E.

### F.2E local acceptance, 10 December 2026

F.2E is the acceptance check of the local industrial operations module. It does not add a calculator, write an emission activity, approve a factor, or import the confidential Noventra workbook.

The confirmed defect was the F.2D cell-coordinate identity. A later workbook that inserted or reordered a row could attach the new occupant of a cell to the operational record that previously occupied that cell. Migration `0033_industrial_import_identity.sql` adds `row_key` on `industrial_source_values` and `effect` on `industrial_import_revisions`. Existing source rows are grouped by their original row number. New rows use a business key: equipment code; meter source key; production product and period; material code, period, movement type, feed class, and inventory boundary; fuel series, fuel code, and period; electricity series, role, band, and period; meter source, series, band, and read date; or operating series, kind, and period. A missing identity field does not invent a key.

One matching linked record follows the row when its cell moves. An identical value is skipped, so the original file and cell reference stay as evidence. A changed value opens a replace revision and does not change the accepted quantity. Several batches that share a key remain separate. A later import pairs those batches only when each value signature is unique. A renamed mapping, a revised mapping with an unmatched key, or a changed duplicate that is not unique is held for review with effect `unlinked`. Accepting that review adds a new operational record. It does not update an existing quantity. If a replace revision points at a missing operational row or a different facility, accept returns 409 and changes nothing. `record_id` remains a logical identifier without a database foreign key.

The 0033 rollback refuses when dropping the row key would make two source rows share the old cell identity. It does not delete accepted operational records or source evidence. Migration 0029 still preserves membership permissions: it adds `user_organizations.permissions` only when the historical baseline lacks the column, and rolling 0029 back does not drop it.

The M1 workbook can be described as ten single-table worksheets with a title row and headers on row 2. Month columns in this file are cached formulas. The importer can read that cache and will not calculate a missing cache. Customer onboarding is blocked until mappings can supply constants that are not cells, represent several measures on one wide row, and split a sheet whose columns change from monthly totals to cumulative registers. PRO-10 remains a tag list. DCS history stays out of scope. Synthetic fixtures covered the structural cases. No confidential quantity was stored.

Workbook bytes stay in the RLS bytea column. A PostgreSQL backup therefore contains workbook content. Download remains limited to the current organization. Retention triggers still refuse deletion. There is no comprehensive malware scanner beyond the existing structure, size, encryption, macro, and external-link checks. That is a production-readiness consideration. No external storage was added.

Checks that passed: F.2E and F.2D in-memory import tests (7); F.2A–F.2E in-memory register tests (15); disposable PostgreSQL F.2A–F.2D plus the historical upgrade chain including 0033 (7); frontend operations and workspace configuration tests (3 files, 11 tests); and the frontend production build. The TypeScript TS5103 baseline is unchanged, and the operations files added no new diagnostics. A browser pass on disposable PostgreSQL saved equipment, a meter, production, a material movement, and fuel, then imported a synthetic workbook, repeated it without adding a row, held a changed quantity as a pending revision, and applied that quantity only after an authorized accept. `app.emission_activities` stayed at zero.

Recommendation: GO for the local operational foundation, including migration 0033, with no deployment. The mapping limitations in this section are addressed by F.2F. NO-GO for connecting the register to an emission engine.

### F.2F local mapping completion, 10 December 2026

F.2F keeps the importer and the migration 0033 identity. A mapping field is either a column or a fixed value. Fixed values use the same validation as cells and are stored with constant provenance, separate from the worksheet coordinate. Each mapping sets its header, first data row, and last data row. Title rows, repeated headers, footnotes, and other sections outside that range are not imported. Several mappings can be previewed and committed together. Wide measure columns become separate operational records. A mapping that repeats a business key already accepted by another mapping is reviewed and does not create a duplicate. Reordered rows still match the accepted record. A changed value still waits for an authorized revision.

No schema migration was required. The 0033 rollback still refuses when constant provenance makes the old cell identity ambiguous, and it does not delete accepted rows or source evidence.

The local M1 workbook was inspected in read-only mode. Its monthly sheets can be mapped with one mapping per measure column and fixed values for the code, unit, movement, fuel family, electricity role, or similar field that is not a cell. UTL-03 in this file is one monthly table; off-peak and on-peak are separate mappings, and a cumulative-register section would be a second row range. UTL-04 dash rows stay unresolved. Cached month formulas can be read and are not calculated. PRO-10 can be mapped as a meter tag list with fixed meter fields. DCS history is still out of scope.

Checks that passed: F.2F mapping tests (3); F.2A–F.2F in-memory register tests (18); disposable PostgreSQL import and historical migration tests (5); frontend operations and workspace configuration tests (3 files, 12 tests). A browser pass saved two material movements from one synthetic sheet, skipped the repeated header and footnote, and repeated the import with no new operational row. `app.emission_activities` stayed at zero.

Recommendation: GO for M1 workbook mapping compatibility. NO-GO for importing the confidential workbook as part of this phase, for DCS ingestion, and for an emission-engine connection. Workbook bytes remain in the row-level-security bytea column. There is still no comprehensive malware scanner.

### F.7A — Site-wise emissions and consolidated reporting

Future work. Not part of F.2D, F.2E, or F.2F.

Support facility-level emission calculations, dashboards, historical trends, and emissions intensity where a denominator is already an accepted operational quantity. Support an individual facility report and a consolidated organization report.

Prevent the same emission from being counted twice when a facility report and the organization report are read together. Organization-level emissions that do not have a verified facility assignment stay visible as organization-level rows. Scope 3 emissions are not allocated to facilities by a default share.

### F.7B — Global Emissions Explorer

Future work. Not part of F.2D, F.2E, or F.2F, and no map is implemented.

Plan a reusable interactive geographical map of an organization's facilities, branches, offices, factories, and warehouses.

- Use a real geographical vector map with zoom and pan.
- Use English labels by default, and English transliteration where the tile source provides it.
- Allow optional map rotation and 3D tilt.
- Keep the styling consistent with the rest of Rethink Carbon.
- Show facility markers and cluster them when they overlap.
- Zoom automatically to the facilities that have coordinates.
- Use a white information panel on the right.
- Show site-level emissions, operational information, historical trends, and data completeness for the selected site.
- Filter by reporting period, country, and facility, and provide an organization-wide overview.
- Apply facility-level authorization.
- Reuse the existing facility records. Add coordinates only where a validated latitude and longitude are required.

During F.7B, evaluate MapLibre GL JS and suitable vector tile providers. The evaluation covers licensing, cost, English label availability, and privacy. That evaluation is not a decision to send facility coordinates to a tile service.

## Acceptance checks that do not require a new platform

- Stationary: 1 mmBtu of natural gas equals the Fuel EPA 2 natural-gas factors with AR5, peat CO2 stays in Scope 1, and biodiesel CO2 stays out.
- Mobile: 3.78541 litres of diesel equals 1 gallon of Diesel Fuel on `mobile_combustion`.
- Electricity: United Kingdom 2026 still resolves only in the UK engine. Pakistan without a row still returns `missing_factor`.
- Heat: an on-site boiler is still rejected by `calculate_purchased_heat_steam`.
- Reporting: legacy `scope1_fuel_entries` and `scope2_electricity_subanswers` stay out of `scope1Kg` and `scope2Kg`.
- Isolation: a record saved under one `organization_id` is not returned for another. The current filters already do this; a Noventra organization should use the same API.

## Explicitly not proposed

- Replacing Fuel EPA, the mobile sheets, or `emission_activities`.
- Loading IPCC 2 Industrial into the stationary engine.
- Treating flaring as PTA process emissions.
- Using DESNZ UK electricity or district heat for this plant.
- Restoring the Pakistan 0.425 shortcut.
- A market-based Scope 2 method. None exists, and contractual renewables are already stored without being deducted.
- Any edit to Scope 3, PCAF, or financed-emission factor binding beyond leaving their tables unread.
