# Noventra proposed implementation plan

Discovery date: 1 December 2026. Planning only. This plan does not add tables, import factors, or change calculators.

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

| Order | Phase | Why this order |
| --- | --- | --- |
| 1 | Phase 0 data request | Unblocks every factor choice |
| 2 | Phase 1 stationary units and fuel map | Largest likely Scope 1 source, engine already verified |
| 3 | Phase 2 mobile name check | Small, same engine |
| 4 | Phase 3 Pakistan electricity row | Unblocks Scope 2 without a new formula |
| 5 | Phase 4 steam decision | Often zero if boilers are on site |
| 6 | Phase 5 PTA balance | Needs process data and a new method |
| 7 | Phase 6 wastewater, biogas, SF6, fire suppression | Each is its own method and its own client dataset |
| 8 | Phase 7 fingerprint | Ship with the first saver that Noventra will use twice |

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
