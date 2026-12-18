# PGT.9A — Methodology validation (first seven)

**Sources (authoritative for this phase):**

- Frozen methodology: `pgt-methodology-2025.2a` (`carbon-credit-backend/fastapi_app/pgt/data/methodology-2025.2a.json`)
- Decision rules: `pgt-decision-rules-2025.2a-candidate.3` (`docs/pgt/PGT_5A_RULE_CANDIDATE_3.json`)
- Printed page references carried on each activity card in the freeze (official PGT PDF page numbers)

**Principle:** Record unresolved interpretations; do not invent thresholds. Candidate.3 `evaluation_mode` governs engine scoring. Runtime packages may retain joined display text but restore candidate scoring flags so structural parents are not pretended to be independently scorable.

**Shared framework:** Generic DNSH (13) + entity-level MSS (20 questions) reused unchanged from `PGT_5B1_SHARED_DNSH_MSS.json`.

---

## E10 — Energy storage (Energy, pp. 77)

| Topic | Validation |
|-------|------------|
| Description / eligibility | Storage activities linked to Taxonomy-eligible activities; card present in freeze |
| Green | Direct eligibility for storage from Taxonomy-eligible activities (`green:001`, manual judgement) |
| Amber | Printed N.A. / non-question |
| Red / exclusion | Printed N.A. / non-question |
| Quantitative | None mandatory for green |
| DNSH (activity) | Circular economy; WEEE/batteries disposal (mandatory); illustrative storage >5 t chemical safety |
| MSS | Shared entity-level set |
| Evidence | Technology / use-case tied to eligible generation or network; waste/WEEE handling where applicable |
| Unresolved | Exact list of “Taxonomy-eligible” parent activities left to reviewer confirmation against printed cards |

## E11 — Low-carbon hydrogen production (Energy, pp. 77–78)

| Topic | Validation |
|-------|------------|
| Green | Lifecycle GHG ≤ **3 tCO2e per tonne H₂** (mandatory) |
| Amber | N.A. |
| Red | Hydrogen from fossil fuels including natural gas — not eligible |
| Quantitative | Threshold disclosed for reviewed measurement context (wizard profile); not assumed auto-calculated for classification unless pilot allowlisted |
| DNSH | Circular economy; manufacturing waste/sub-products |
| Unresolved | Lifecycle boundary methodology details beyond printed card (ISO / certification pathway) — reviewer evidence |

## E12 — Production of heating and cooling using waste heat (Energy, p. 78)

| Topic | Validation |
|-------|------------|
| Green | All heat/cooling from waste heat directly eligible |
| Amber / Red | N.A. |
| DNSH | Pollution prevention — pumps/equipment top-class energy label where relevant |
| Fragment note | `specific_dnsh:001` is structural in candidate.3; scorable criterion is `specific_dnsh:002` (continuation). Package keeps joined display text; scoring uses candidate flags |
| Unresolved | “Where relevant” energy-label applicability — conditional reviewer judgement |

## T2 — Micromobility (Transport, pp. 59–60)

| Topic | Validation |
|-------|------------|
| Green | Freight or passenger micromobility fleet/system with **direct zero** exhaust emissions |
| Amber / Red | N.A. |
| DNSH | Circular economy; waste management by type |
| Evidence | Fleet/system description confirming zero direct emissions |

## T8 — Passenger cars and light commercial vehicles (Transport, p. 66)

| Topic | Validation |
|-------|------------|
| Green | Light transport vehicles with **zero direct (tailpipe) emissions** |
| Amber | Plug-in hybrid vehicles eligible **until 2030** |
| Red | Vehicles that do not meet Green or Amber |
| DNSH | Air/noise pollution compliance; hybrid emission limits; circular economy items as printed |
| Unresolved | Exact regulatory citation for “permissible limits” — follow PEPA / applicable vehicle standards as printed; do not invent numeric limits in software |

## M7 — Manufacture of renewable energy technologies (Manufacturing, p. 48)

| Topic | Validation |
|-------|------------|
| Green | Manufacture of listed RE components/products/equipment (multi-row list; logic all / listed alternatives per card) |
| Amber / Red | N.A. |
| DNSH | Circular economy suite (reuse, design for durability, waste, water) — one structural continuation restored to candidate child scoring |
| Evidence | Product scope matching printed list |

## W2 — Biowaste composting (Water and waste, pp. 89–90)

| Topic | Validation |
|-------|------------|
| Green | Segregated organic waste; well aerated; compost used as fertiliser / soil improvement (parent `green:001` structural; children scored) |
| Amber | Unsegregated waste sorted on-site + operations avoid methane |
| Red | No segregation/pre-sort; no proper aeration; poor compost quality |
| DNSH | PEPA 1997 hazardous principles; efficient equipment; other printed circular / pollution items |
| Unresolved | “Sustainable system” wording on parent — treated as structural heading per candidate.3 |

---

## Cross-cutting unresolved items (phase)

1. **Official PDF binary** was not re-parsed in this environment; page numbers and titles come from the frozen methodology that was previously reconciled to the official PGT PDF.
2. **Fragment joins** in package build can mis-assign `counts_as_question` onto structural parents. Phase 9A restores candidate.3 scoring flags after build (see implementation note).
3. **W5 / M2** remain incomplete / restricted — not validated for positive classification.
4. All positive outcomes are **proposed internal / local pilot only** — official taxonomy alignment stays `not_determined`.
