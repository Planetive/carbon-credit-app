# Phase E scientific infrastructure

Date: 7 December 2026. Both repositories stay on `phase-c-enterprise-security`. Nothing in this phase was committed, pushed, or deployed. No command used the production database. No migration was added or applied. No factor file was imported. Pytest is the machine Python 3.14 installation.

Phase E puts one scientific gate in front of the calculation engines that already exist. It does not add a Noventra calculator, does not change a formula, and does not recalculate a stored result. Purchased cooling and market-based electricity stay deferred. Use of Proceeds and securitization reportable saves stay off. The Phase C.1 and Phase D production limits stay in place.

## Architecture

The corporate and financial engines remain the calculators. Stationary combustion, mobile combustion, refrigerants, location-based electricity, purchased heat, Scope 3, and the PCAF engines keep their formulas and their factor lookups.

`fastapi_app/science` is the shared gate those engines consult for the global-warming library. It also answers the checks a future method has to pass before it can save: edition, units, factor approval, methodology version, reproducibility, and reporting boundary. It does not contain a second stationary or electricity formula.

```text
saved result
  pinned GWP edition + methodology version + factor reference + inputs
        |
        v
science gate
  AR5 only for a new save
  AR6 named, with no values, and not selectable
  approved factor library (existing matcher)
  dimensional unit check
  official-total boundary from the module registry
        |
        v
existing engine
  Fuel EPA, mobile sheets, refrigerant GWP, UK location electricity, purchased heat
  formula unchanged
```

A new calculation may use only the AR5 library. AR6 is registered so the edition has a name, and it has no gas values. Asking for AR6 raises an error. A stored row carries `gwp_version`. Recalculation with a different edition is refused, and the stored total is left as it was.

Factor approval is the existing `ref.factor_library_entries` matcher. A row is usable only when its status is `approved`, and only when country, activity, year, and unit match the query. A draft row is skipped. Two approved matches are rejected instead of picking the first. No geography or year is substituted. This phase does not insert a row.

## Implemented components

| Piece | Where | What it does |
| --- | --- | --- |
| GWP libraries | `fastapi_app/science/gwp.py` | AR5 values CO2 1, CH4 28, N2O 265. AR6 is unapproved and empty. |
| Engine pin | stationary, mobile, and purchased-heat modules | Those three read the same AR5 values. Their formulas are unchanged. |
| Units | `fastapi_app/science/units.py` | Converts only literals already used in the engines. Rejects a cross-dimension pair and an unknown unit. |
| Fuel energy | `fuel_energy` | Multiplies a quantity by a supplied heating value. A missing heating value is refused. |
| Properties | `fastapi_app/science/properties.py` | Preview molar masses stay on the flaring constants. They are refused for a reportable save. Carbon mass fractions are missing, not filled in. |
| Methodologies | `fastapi_app/science/methodologies.py` | Known version strings. A new reportable save can use only a selectable version. Older versions remain valid as a pin on a stored row. |
| Factors | `fastapi_app/science/factors.py` | Calls the existing approved-library matcher. |
| Reproducibility | `fastapi_app/science/reproducibility.py` | Requires methodology version, GWP edition, factor reference, factor value, quantity, unit, and a conversion list. It does not recompute. |
| Boundaries | `fastapi_app/science/boundaries.py` | Official totals follow the module registry. The same physical quantity cannot be counted twice. |
| Open requirements | `fastapi_app/science/gaps.py` | Names the registers that are still missing. It stores no factor numbers. |

`0027` and the earlier enterprise migrations are unchanged. There is no `0028`.

The local workspace flag and the email allowlist are unchanged. `VITE_ENTERPRISE_MODULE_GATE` stays unset.

## Scientific references

These are the sources the current engines already use. This phase did not import a new table.

- IPCC Fifth Assessment Report, 100-year global warming potential, without climate-carbon feedback: CO2 1, CH4 28, N2O 265. This is the library behind stationary combustion, mobile combustion, and purchased heat.
- US EPA Emission Factors for Greenhouse Gas Inventories. Stationary combustion reads Fuel EPA 1, 2, and 3. Mobile combustion reads its fuel, on-road, and non-road sheets. Purchased heat uses the Table 7 steam constants already in code. The refrigerant engine reads `epa_refrigerant_gwp` and its existing pure-HFC table.
- DESNZ 2026 conversion factors remain the UK location-based electricity and district-heat sources. They are not treated as a Pakistan factor.
- The Noventra factor inventory and the Noventra implementation plan are requirements references. Draft or unverified rows in those notes are not approved factors.
- IPCC Sixth Assessment Report is cited only as a future library. No AR6 number is stored.
- IPCC 2019 industrial wastewater is cited only as a missing method. No wastewater factor is stored.
- Flaring and venting molar masses stay in `ipcc_common` as preview constants. The preview screen was not rewired, so those results are unchanged. A reportable calculation cannot select them through the science gate.

The gallon-to-litre factor 3.78541, the short-ton-to-kilogram factor 907.18474, and the mile and kilometre factors are the literals already in the unit and freight code. They were not replaced with a new physical constant. Mile-to-kilometre and kilometre-to-mile are not forced to be exact inverses, because changing either one would change an existing engine.

## Duplicate prevention and reporting boundaries

An official total includes a method only when the module registry marks that method reportable and the module is active. These stay out:

- `activity_data`, the unverified legacy import.
- Use of Proceeds methods `uop-separate-lookthrough`, `uop-integrated-lookthrough`, and `uop-issuer-reported`.
- Securitization methods `ssp-lookthrough` and `ssp-reported-pool`.
- Market-based electricity and purchased cooling, which have no reportable method.
- Preview flaring, planned PTA, planned wastewater, and planned SF6, which have no reportable method.

Well-to-tank fuel beside stationary combustion is allowed. Those are different boundaries. Location-based electricity beside market-based electricity is a conflict when both name the same source. On-site fuel beside purchased heat is a conflict when both name the same source. Own-operations fuel beside leased-asset fuel is a conflict when both name the same source. Equal quantities are not that identity. A known conflicting pair with no source identity is flagged for review and is not deleted or excluded.

## Remaining factor requirements

Nothing in this list was loaded or approved.

| Code | Still required |
| --- | --- |
| `pakistan_grid_electricity` | An approved location-based Pakistan grid factor. A legacy screen constant is not that factor. |
| `ar6_gwp` | Verified AR6 100-year values, reviewed before the edition can be selected. |
| `pta_process` | An approved PTA process factor. The module stays planned. |
| `industrial_wastewater` | Approved industrial wastewater factors, including the activity data those methods need. |
| `pakistan_fuel_composition` | An approved furnace-oil grade or site gas analysis. EPA fuel names are not a Pakistan official factor. |
| `carbon_mass_fractions` | Approved carbon mass fractions for natural gas, furnace oil, naphtha, and fuel oil. |
| `sf6_nameplate` | An approved SF6 nameplate method. The refrigerant engine still refuses SF6. |
| `purchased_cooling` | Deferred. No factor is activated. |
| `market_based_electricity` | Deferred. Location-based electricity remains the reportable method. |

## Test results

Backend unit, from `carbon-credit-backend`. The count includes `tests/test_phase_e_science.py`.

```text
python -m pytest tests -q --tb=line --ignore-glob=*postgres*
717 passed, 4327 warnings in 53.36s
```

Disposable PostgreSQL. No Phase E schema was added, so this is the existing disposable suite, including Phase D.

```text
python -m pytest tests -q --tb=line -k postgres
64 passed, 717 deselected, 950 warnings in 161.99s
```

Frontend, from `carbon-credit-app-main`. This phase does not change the frontend.

```text
npm test
Test Files  55 passed (55)
Tests       472 passed (472)
Duration    11.95s
```

The Phase E file checks the natural-gas case that was already golden: 100 mmBtu of natural gas is 5311.45 kg CO2e on AR5, with dataset `fuel_epa_2`, factor 53.06, and methodology `epa_stationary_biogenic_v1`. The same call with AR6 returns no total. A stored AR5 total is unchanged when AR6 is requested.

The isolated CI allow-list includes `tests/test_phase_e_science.py`. That workflow was not executed, because this branch was not pushed.

## Remaining limitations

Everything still open in `docs/ARCHITECTURE_PHASE_C1_VERIFICATION.md` and `docs/ARCHITECTURE_PHASE_D_IMPLEMENTATION.md` remains open. In particular, production still uses the current role, no customer grant was written, the email allowlist remains the production navigation control, and `VITE_ENTERPRISE_MODULE_GATE` stays unset.

Phase E adds these limits:

- AR6 cannot be selected. No verified AR6 values are in the repository.
- Pakistan electricity, PTA, wastewater, SF6, furnace oil, and carbon mass fractions are named gaps. They are not calculators.
- Preview flaring molar masses are not approved for a reportable save, and the preview screen itself was not modified.
- The science gate does not rewrite historical rows and is not called from every older save path. Stationary, mobile, and purchased heat now share the AR5 numbers. Other engines already embed the same AR5 figures in their own modules and were left in place so their formulas would not move.
- Use of Proceeds and securitization reportable saves stay disabled. Purchased cooling and market-based electricity stay deferred.
- No production migration was prepared in this phase.

## Recommendation

**GO** for a Phase F.0 requirements review. That review is analysis only. Noventra has supplied additional operational data that must be read before any calculator work. A later method still needs an approved factor, the AR5 library, a selectable methodology version, and a reproducibility record. Synthetic data and disposable PostgreSQL only.

**NO-GO** for Phase F calculator implementation until that requirements review is finished. No new Noventra method was added in E.1.

**NO-GO** for production deployment, production migrations, activating AR6, importing an unverified factor, and treating a draft register as approved.

Phase F was not started.

## 8 December 2026 — shared gate coverage

No formula, factor, or stored total was changed. AR6 stays unavailable. The stationary golden result remains 5311.45 kg CO2e.

| Path | Scientific check | Reporting |
| --- | --- | --- |
| Stationary combustion | Shared AR5 gas library, selectable methodology, reproducibility record, approved factor already used by the engine | Reportable. A new save now runs the boundary review. |
| Mobile combustion | Shared AR5 gas library and its own methodology version | Reportable. A new save now runs the same boundary review, using equipment identity. It was not added to the corporate conflict pairs. |
| Refrigerants | Per-gas AR5 GWP from the EPA factor row. SF6 stays refused. The shared CO2, CH4, and N2O library is not forced onto it. | Reportable for approved gases. A new save runs the boundary review with equipment identity. The per-gas GWP was not changed. |
| Purchased electricity | Approved location factor, already aggregated as CO2e. Pakistan grid remains an open requirement. | Reportable only for a verified location factor. Market-based stays deferred. |
| Purchased heat and steam | Shared AR5 gas library | Reportable. A new save now runs the boundary review. |
| UK purchased electricity and heat | Existing UK factors. Electricity is aggregated CO2e. Heat uses the heat engine. | A new save now runs the boundary review. |
| Implemented Scope 3 | Existing method and factor. Upstream fuel beside direct combustion stays allowed. | Verified saves now run the boundary review. Planned categories stay non-reportable. |
| PCAF financed and facilitated | Attribution of an already aggregated tCO2e figure. Not the gas library. Corporate activity pairs are not applied. | The same financing instance updates one row. Different instance ids both count, including more than one loan to the same counterparty. A matching counterparty and formula does not establish a duplicate. A missing instance id is unresolved identity and is not dropped for that reason alone. |
| Use of Proceeds and securitization | Methodology versions are not selectable. Reportable-save flags stay off. | Draft rows stay out of official totals. |

A hard overlap is refused only when both activities share a source identity. A missing or repeated source identity stores a review hold on the new payload. The record stays in storage and is left out of the official total until a distinct source identity is saved. That hold keeps the inventory partial. Mobile and refrigerant saves use this review and are not part of the corporate conflict pairs. PCAF uses financing instance identity and does not use those pairs. Connecting the gas library to aggregated CO2e methods would be a formula change and was not done.
