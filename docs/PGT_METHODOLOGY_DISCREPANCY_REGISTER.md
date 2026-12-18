# PGT.1A — Methodology Discrepancy Register

**Date:** 2026-12-14  
**Status:** Open items only. Nothing in this register is corrected, averaged, or preferred.  
**Sources:** Text layer of `PGT 2025.pdf` and `PGT FAQ.pdf`, plus the rendered page of SH&SFD Circular No. 06. See [PGT Official Source Register](PGT_OFFICIAL_SOURCE_REGISTER.md).

Verification status values:

| Status | Meaning |
|---|---|
| Open | Both statements are in the sources. No issuer clarification is in the folder. |
| Confirmed internally | The two statements were re-read in the text layer and agree with each other. Not a defect. Listed only where a reader might think they conflict. |
| Not a count conflict | The numbers measure different units. |

## PGT-DISC-01 — Adaptation count 77 versus 76

| Field | Record |
|---|---|
| Status | Open on the FAQ count. The card that makes 77 is now identified |
| Source A | PGT-SRC-01, pages 15 and 20: “77 activities or measures for climate change adaptation were identified” |
| Source B | PGT-SRC-02, pages 8–9. Sector counts: Water 21, Transport 5, ICT 9, Construction 12, Disaster Risk Management 11, Manufacturing 7, Energy 6, Waste 5. Sum = 76 |
| Source C | PGT-SRC-01, page 126. Card **WAS3**. Implementation of early warning and leakage detection systems. Sector: Waste, under climate change adaptation. Criteria: “Automatically eligible.” Description: technologies and processes that identify and alert communities to potential hazards or infrastructure failures (for example, methane leaks in biogas plants) |
| Source D | PGT-SRC-09 Compass export. Waste row, code WAS3, SDGs 3 and 13, climate-adaptation column marked. This is not code WSA3 |
| Card total | WA1–WA21, TA1–TA5, ICTA1–ICTA9, CA1–CA12, DRA1–DRA11, MA1–MA7, EA1–EA6, WSA1–WSA5, and WAS3. Sum = 77, matching the prose |
| What remains open | The FAQ still lists waste adaptation as 5. That matches WSA1–WSA5 and omits WAS3, so the FAQ sum stays 76. The FAQ figure was not changed |
| What was not done | WAS3 was not invented. It is printed on the activity card and repeated in the Compass. WSA3, plastic waste entering the marine environment, stays a separate activity |

The mitigation total does not have this problem. M1–M15, T1–T9, E1–E14, B1–B4, W1–W11, and ICT1–ICT2 sum to 55, matching pages 15 and 20 and the FAQ.

## PGT-DISC-02 — Basic chemicals, cement, and aluminium sunset dates

Footnote 4, PGT-SRC-01 page 23, one sentence:

> The Amber criteria have a sunset date to ensure movement towards green. The sunset dates are aligned with Pakistan's NDC (2030), except for the following activities that are very hard to abate: manufacturing of basic chemicals, cement, aluminum (2035), and construction of water collection and treatment systems (2028, 2030, and 2035).

The footnote spells “aluminum”. The activity title spells “aluminium”.

| Activity | Card text | Page | Against the footnote |
|---|---|---|---|
| M1 Manufacture of basic chemicals | “Amber category is applicable until 2030; all eligible decarbonisation measures must be implemented before then.” | 42 | Conflict. Footnote says 2035. Card says 2030 |
| M2 Manufacture of cement | “Eligible decarbonisation measures or retrofitting activities (capital investments) must be implemented before 2035” | 42 | Card matches the footnote’s 2035 |
| M4 Manufacture of aluminium | “Amber category is applicable until 2030; all eligible decarbonisation measures must be implemented before 2030.” | 45 | Conflict. Footnote says 2035. Card says 2030 |
| M3 Manufacture of iron and steel | Facility designed to meet Green criteria by 2030 | 44 | Steel is not in the footnote’s exception list. 2030 matches the default. Not treated as a conflict |
| W7 Water collection, distribution, and treatment | Amber net energy consumption equal to or less than 1.5 kWh/m³ by 2028, 0.7 kWh/m³ by 2030, and 0.5 kWh/m³ by 2035 | 96 | The three years appear as successive intensity thresholds, which is the list in the footnote. They are not recorded as a second, contradictory sunset |

Status: **Open** for M1 and M4. Cement is recorded so it is not “corrected” toward 2030. Water is recorded so the three years are not collapsed into one deadline.

Implication: an Amber chemicals or aluminium assessment cannot store a single sunset year until the issuer confirms which date governs. Using 2030 makes the footnote wrong. Using 2035 makes the activity card wrong.

## PGT-DISC-03 — Direction of U-value thresholds for windows and doors

| Field | Record |
|---|---|
| Status | Open |
| Location | Activity M9, Manufacture of energy-efficient equipment for buildings, page 50 |

Card text for the Green class:

- High-efficiency windows (U-value > 0.7 W/m²K)
- High-efficiency doors (U-value > 1.2 W/m²K)
- Insulation products with low thermal conductivity (lambda < 0.045 W/mK)
- External cladding with a U-value less than 0.5 W/m²K and roofing systems with a U-value less than 0.3 W/m²K

The same edition, Annex 5:

- Page 169: “lower U-values (better insulation)”.
- Page 170: “The lower the U-value, the better the insulation.”
- Table 7, page 171: comparison values are labelled “maximum” (for example exterior walls 0.57 W/m²K maximum). The table header spells “ASRAE”; the annex body spells “ASHRAE”.

The windows and doors test is a greater-than inequality. Cladding, roof, lambda, and Annex 5 treat a lower U-value as the more efficient direction, and Table 7 states maxima.

Implication: encoding `U > 0.7` would admit higher heat-transfer values and exclude lower ones. Encoding `U < 0.7` would reverse the printed inequality. Neither encoding is authorised by this register.

The spelling “ASRAE” in the Table 7 title is a document defect. It does not change the numeric conflict.

## PGT-DISC-04 — “Eligible” means listed, and Red means “not eligible”

| Field | Record |
|---|---|
| Status | Open |
| Source A | Page 36 and Annex 3, page 162: eligible when the sector and activity are listed. Aligned only after substantial contribution, DNSH, and MSS |
| Source B | Page 23 and Figure 1, page 36: Red activities are “Not eligible under the Taxonomy”. Figure 3 uses the same Red wording |

Implication: a listed activity with a Red result can be described as eligible and as not eligible, depending on which sentence is used. A data model that stores only one Boolean will hide one of the official sentences.

This register does not rename Red to “not aligned”, and it does not drop Red activities from the list.

## PGT-DISC-05 — Figure cross-references to table numbers

| Figure | What the figure says | What the list of tables says | Page |
|---|---|---|---|
| Figure 2 | Generic DNSH requirements are in Table 5 | Table 1 is generic DNSH (page 24). Table 5 is “National Plans and Regulations Associated with Sustainable Fishing or Aquaculture” (page 146) | 37 |
| Figure 3 | Generic DNSH in Table 5; social matters in Table 6 | Table 2 is Minimum Social Safeguards (page 26). Table 6 is “Guide for Tourism Sector—Ecotourism Investments” (page 151) | 37 |

Status: **Open**. The fishing cards’ own instruction to use Table 5 for applicable fishing regulations matches the list of tables. That correct citation is separate from the figure’s generic-DNSH citation.

Implication: implementing “Table 5” from the figure as the generic DNSH test would load the fishing regulations as if they were generic DNSH.

## PGT-DISC-06 — “Other five” environmental objectives

| Field | Record |
|---|---|
| Status | Open |
| Source A | Page 14 lists seven environmental objectives. The FAQ page 8 lists the same seven |
| Source B | Page 23: an activity must “adhere to the principle of causing no significant harm to any of the other five environmental objectives” |
| Source C | Table 1, pages 24–25, has a DNSH row for adaptation, water, ecosystems and biodiversity, pollution, circular economy, sustainable land management, and mitigation |

Implication: the sentence “five” does not match a remainder of six, and it does not match the seven rows in Table 1. Table 1 was not trimmed to five rows.

## PGT-DISC-07 — Lifecycle wording limited to Scope 1 and Scope 2

| Field | Record |
|---|---|
| Status | Open |
| Source A | PGT-SRC-02, page 10: unless specified otherwise, thresholds are Scope 1 and Scope 2. If a lifecycle assessment is specified, the boundary extends beyond Scope 1 and Scope 2 |
| Source B | M1, page 41: organic chemicals from renewable raw materials must have lower lifecycle GHG emissions than fossil equivalents, and “GHG emissions (scope 1 and 2) are calculated using (ISO) 14067:2018 or 14064-1:2018” |
| Source C | M5, page 46: lifecycle GHG emissions are calculated using ISO 14067:2018 or ISO 14064-1:2018. The fuel-feedstock note then says quantified lifecycle GHG emissions “(scopes 1 and 2)” are verified by an independent third party |

ISO 14067 is a product carbon-footprint standard. ISO 14064-1 is an organisational inventory standard. The cards name both for the same calculation. The FAQ says a required lifecycle assessment goes beyond Scope 1 and Scope 2. The same cards also say Scope 1 and Scope 2.

Implication: a calculator must not silently drop Scope 3 from a lifecycle test, and it must not silently add Scope 3 to a test the card limits to Scope 1 and Scope 2. The activity stays unresolved until the card and the FAQ are read together by the issuer.

## PGT-DISC-08 — Hydropower activity description lists non-hydro technologies

| Field | Record |
|---|---|
| Status | Open |
| Source | Activity E3, Electricity generation from hydropower, pages 70–71 |
| Statement | The description includes operation of facilities that produce electricity “including thermal, nuclear, hydroelectric, gas turbine, diesel, and renewable”, and transmission, distribution, and sale |
| Contrasting statement | The activity title is hydropower. The Green criteria that follow address run-of-the-river facilities, reservoir power density, and pumped storage |

Implication: the description reads like a general electricity class pasted under a hydropower title. Thermal, nuclear, gas, and diesel are not given Green criteria on this card. They are also not expressly excluded by the description. No eligibility was inferred from the description.

## PGT-DISC-09 — WA4 DNSH sentence on high-carbon-stock land

| Field | Record |
|---|---|
| Status | Open |
| Source | WA4, Nature-based systems for prevention of and protection against drought or flooding, PDF page 107 |
| Text | “The activity does degrade the terrestrial and marine environment with high carbon stocks (climate change mitigation). This must be checked through an environmental impact assessment or similar study.” |
| Nearby text | The next bullet says the activity “is not detrimental” to protected species and habitats |

The words “does degrade” are in the text layer. A missing “not” would reverse the test. This register does not insert “not”.

Implication: the sentence cannot be encoded as a pass rule or a fail rule. The assessment can record that an environmental impact assessment is required and that the pass condition is ambiguous.

## PGT-DISC-10 — Cement particulate limit and a recommended tighter limit

| Field | Record |
|---|---|
| Status | Open as a dual threshold with different force. Not merged |
| Source | M2 DNSH, page 43 |
| Statement | The Pakistan Environmental Protection Agency and national or provincial environmental quality standards set an overall particulate-matter limit of 300 mg/Nm³ for cement plants. The same bullet says it is recommendable that the limit be less than 30 mg/Nm³. Footnote 13 attributes 30 mg/Nm³ to a recommendation of the Engineering Development Board and cites other jurisdictions at 10 mg/Nm³ and 50 mg/Nm³ |

Implication: 300 mg/Nm³ is printed as the applicable standard. 30 mg/Nm³ is printed as recommendable. A later screen must not replace 300 with 30, and must not ignore the recommendation. Both stay attached to the evidence record, with the edition’s own labels.

## PGT-DISC-11 — ISIC name

| Field | Record |
|---|---|
| Status | Open, low consequence for classification |
| Source A | Glossary, page 10: “International Standard Industrial Classification of All Economic Activities” |
| Source B | Pages 15 and 19: “International Standard Classification of International Activities (ISIC)” |

The codes on the activity cards are unaffected. The expanded name should be stored as printed in the glossary when a screen shows the expansion, and the body-text variant should remain visible as a source difference rather than be overwritten.

## Items checked and not treated as conflicts

| Topic | Result |
|---|---|
| Mitigation activity count | 55 in the summary, the FAQ, and the coded cards. Confirmed internally |
| Tourism count | Seven in the summary, the FAQ, and TO1–TO7. Confirmed internally |
| Land-use 101 versus FAQ 2 + 3 + 2 | The edition’s 101 is a practice count. The FAQ’s seven are activity groups. Different units. The practice recount is PGT-DISC-14 |
| Iron and steel Amber year | 2030 on the card, and steel is outside footnote 4’s exception list |
| W7 years 2028, 2030, 2035 | Present as a declining kWh/m³ schedule, consistent with the years named in footnote 4 |
| Hydropower above 5 W/m² exempt from lifecycle assessment, and below 5 W/m² required to show under 100 gCO2e/kWh | Printed as one rule with two branches (page 71), not as two competing thresholds |

## Unresolved questions that block threshold encoding

1. The 77th adaptation card is WAS3. The FAQ still says waste adaptation is 5. Which count should a report use until the FAQ is revised?
2. For basic chemicals and aluminium, which Amber end date governs: the card (2030) or footnote 4 (2035)?
3. Are the window and door U-value inequalities printed in the intended direction?
4. Does Red mean “not listed”, or “listed but not meeting substantial contribution”?
5. For M1 and M5, does “lifecycle” include more than Scope 1 and Scope 2?
6. Is the WA4 high-carbon-stock sentence missing a negation?
7. The circular’s web-based navigation tool (Annexure-III) is not in the folder. It may resolve some of these presentation issues. It was not available to check.
8. Which printed practice items make up the stated 101, given 104 catalogue entries (PGT-DISC-14)?

## PGT-DISC-12 — Index wording versus activity-card wording

| Field | Record |
|---|---|
| Status | Open. The catalogue uses the activity card, not the index line |
| Source | Sector index lists, pages 14–15, 17, and 19, compared with the activity cards |

| Code | Index line | Activity card |
|---|---|---|
| M5 | Manufacture of plastics | Manufacture of plastics in primary form |
| M9 | Manufacture of energy efficiency equipment for buildings | Manufacture of energy-efficient equipment for buildings |
| M13 | Research and development—professional services | Research and development and professional services |
| T1 | Urban public transport (passenger) | Urban public transport (passengers) |
| T2 | Micromobility (other passenger land transport) | Micromobility (other land transport) |
| Forestry | F1. Sustainable forest management | F.1 Sustainable forest management |

Tourism criteria that say F1 are kept as the printed reference F1. The card code F.1 carries alias F1. The two strings are not two activities.

## PGT-DISC-13 — Animal-production objective line

| Field | Record |
|---|---|
| Status | Open. The printed line is stored as printed |
| Source | A2 card, page 136 |
| Comparison | A1, page 132, lists mitigation, adaptation and resilience, water, ecosystems, pollution prevention, circular economy, and sustainable land management |

The A2 objective line reads: “Climate change mitigation, climate change, adaptation, and resilience, sustainable use and protection of water resources, protection of healthy ecosystems and biodiversity, pollution prevention and control.” It repeats “climate change” and stops at pollution prevention and control. Circular economy and sustainable land management were not copied onto A2 from A1.

FA2, read on page 148, lists mitigation, adaptation and resilience, water, ecosystems, and pollution prevention, and does not continue into circular economy or sustainable land management. That line is stored as printed. It is the same class of gap as A2.

## PGT-DISC-14 — 101 practices versus 104 catalogue entries

| Field | Record |
|---|---|
| Status | Open. No practice was added or removed to force 101 |
| Stated count | 101, page 16 |
| Extracted entries | 104 |

Each named practice paragraph is one entry. A bullet list under “additional eligible”, “transitional”, or “ineligible” is one entry for that list, not one entry per bullet, except where a bullet is itself a labelled practice. Several lists are marked non-exhaustive. Counting every bullet would move further from 101. The edition does not publish the rule that produces 101, so the difference stays open.

## PGT-DISC-15 — Compass index wording

| Field | Record |
|---|---|
| Status | Open, non-blocking editorial |
| Source | PGT-SRC-09 compared with the activity cards in PGT-SRC-01 |

The Compass pathway marks agree with the four pathways: 55 mitigation, 77 adaptation including WAS3, and 17 multiple-objective rows. SDG numbers are stored from the Compass where a code is printed. Tourism rows are coded N.A. and do not print SDG numbers.

Wording that differs from the card, and is not used in place of the card title:

| Code | Compass | Card |
|---|---|---|
| M5 | Manufacture of plastics | Manufacture of plastics in primary form |
| M13, E14, W6, W11 | Research and development—professional services | Research and development and professional services |
| T1–T6 | “transportation” in several titles | “transport” on the card |

These sit with PGT-DISC-12. They do not block extraction of the card’s criteria.

## PGT-DISC-16 — Recommended monitoring and required safeguards

| Field | Record |
|---|---|
| Status | Open. Expert interpretation. Not resolved |
| Source A | Page 25: “It is recommended that projects validate and monitor these criteria throughout the implementation phase.” |
| Source B | Annex 3, page 162: alignment includes minimum social safeguards. Page 25 also says entities are required to enforce mandatory human rights due diligence and impact assessments |

The monitoring sentence is stored as recommended. The pillar criteria and the due-diligence sentence are stored as mandatory. The recommended sentence is not used to waive the pillars.

## PGT-DISC-17 — Annex 6 guide and Table 8 compliance title

| Field | Record |
|---|---|
| Status | Open. Expert interpretation. Not resolved |
| Source A | Page 172, before Table 8: “Following is a guide to measures … that may be part of environmental management plans.” |
| Source B | Table 8 title: “Preventive Compliance Requirements for Resource Protection (DNSH—Do No Significant Harm)—Land Use Sectors.” |

Both sentences are kept. The Table 8 cells are not treated as optional, and the word “may” is not deleted.

## PGT-DISC-18 — Annex 6 plan is both required and voluntary

| Field | Record |
|---|---|
| Status | Open. Expert interpretation. Not resolved |
| Source A | Page 172: the environmental management plan’s minimum information “must include” the listed contents |
| Source B | FA1 DNSH, page 148: “Annex 6 presents a voluntary scheme” for that plan, applying mainly to medium and large producers |
| Source C | Table 1 sends agriculture, forestry, and fishing DNSH to Annex 6 |

The contents list is kept. The word “voluntary” is kept. A missing plan is not scored as a fail, and it is not scored as a pass.

## PGT-DISC-19 — Transport-infrastructure waste floor and a rising schedule

| Field | Record |
|---|---|
| Status | Open. Expert interpretation. Not resolved |
| Source | T4 DNSH, page 62 |
| Statement | “Ensure that at least 20 percent (by weight)” of non-hazardous construction and demolition waste is prepared for reuse, recycling, or other recovery. The next sentence says rates “should” increase to 40 percent by 2025, 60 percent by 2028, and 70 percent by 2030 |

The 20 percent sentence uses “ensure”. The later years use “should”. The schedule is not substituted for the 20 percent floor, and the floor is not ignored.

## PGT-DISC-20 — Figure 4 and Box 3 on national strategies

| Field | Record |
|---|---|
| Status | Open. Both sentences kept. Not resolved |
| Source A | Figure 4, page 38: “Demonstrate alignment with National strategies and deforestation and habitat destruction requirements for tourism projects.” |
| Source B | Box 3, page 151: deforestation and habitat destruction “must be demonstrated.” Strategy alignment “should” follow initiatives “such as” the National Conservation Strategy, the Mountain Architecture Guidelines, the Ecotourism Society Pakistan, and the Sustainable Tourism Foundation Pakistan |

Deforestation stays mandatory. The four strategy names stay examples under “such as.” The figure’s “demonstrate alignment” sentence is not deleted and is not turned into a closed list of four mandatory strategies.

## PGT.1E classification of each entry

Nothing below picks a side of an open conflict. “Verified” means the two statements were re-read and the implementation consequence is fixed. It does not mean the official text was changed.

| ID | Class | What may proceed |
|---|---|---|
| PGT-DISC-01 | Requires authoritative clarification for which count a report prints. Does not block a named card | WAS3 stays a listed adaptation card. The FAQ waste count of 5 stays printed |
| PGT-DISC-02 | Blocks automated assessment of the M1 and M4 Amber end date only | M2’s 2035 and W7’s 2028 / 2030 / 2035 schedule were re-read and are not this conflict. Page 96 shows the three W7 intensities as successive Amber thresholds |
| PGT-DISC-03 | Blocks automated assessment of the M9 window and door inequalities only | Lambda and the cladding and roof “less than” tests are unaffected. Page 169 confirms that a lower U-value is the better-insulation direction in Annex 5. The card’s greater-than sign is not reversed |
| PGT-DISC-04 | Non-blocking if listed, class, and alignment are stored separately. Blocks a single eligible/not-eligible Boolean | Annex 3, page 162, keeps Step 1 (listed) separate from Step 2 (alignment) |
| PGT-DISC-05 | Non-blocking editorial, once generic DNSH is taken from Table 1 | Table 5 remains the fishing-regulation table. The figure’s citation is not rewritten |
| PGT-DISC-06 | Non-blocking editorial | All seven Table 1 rows stay in the generic library |
| PGT-DISC-07 | Blocks automated assessment of the M1 and M5 lifecycle sentences | Page 46 shows M5 printing both lifecycle and “scopes 1 and 2” in one note. Other M5 bullets are not this conflict |
| PGT-DISC-08 | Requires expert interpretation of the class description. Does not block the hydropower tests | Page 68 prints the broad generation list on E1. Page 71 prints the hydropower tests. Thermal, nuclear, gas, and diesel are not Green criteria |
| PGT-DISC-09 | Blocks automated assessment of the one WA4 sentence | The following “is not detrimental” bullet stays separately assessable |
| PGT-DISC-10 | Requires expert interpretation. Does not block the rest of M2 | 300 mg/Nm³ stays the applicable limit. 30 mg/Nm³ stays recommendable |
| PGT-DISC-11 | Non-blocking editorial | Glossary expansion is the one to display. The body-text expansion stays visible as a difference |
| PGT-DISC-12 | Non-blocking editorial | The activity card is the title. Page 58 prints T9 with an em dash, which is already the stored title |
| PGT-DISC-13 | Non-blocking editorial | A2 and FA2 objective lines stay as printed. A1 on page 132 lists all seven objectives |
| PGT-DISC-14 | Requires expert interpretation of which items make 101. Does not block a named practice | 104 entries stay. None were added or removed to force 101 |
| PGT-DISC-15 | Non-blocking editorial | Compass wording is not copied over card titles |
| PGT-DISC-16 | Requires expert interpretation. Does not waive the pillars | Monitoring stays recommended. Due diligence and the pillar criteria stay mandatory |
| PGT-DISC-17 | Requires expert interpretation. Blocks an automatic pass or fail on Table 8 | The Annex 6 contents list and the Table 8 cells both stay |
| PGT-DISC-18 | Requires expert interpretation. Blocks an automatic pass or fail on whether the Annex 6 plan is mandatory | See the entry above |
| PGT-DISC-19 | Requires expert interpretation. Does not block the T4 20 percent “ensure” test | The later-year “should” schedule stays recommended |
| PGT-DISC-20 | Requires authoritative clarification before strategy alignment is a pass or fail. Does not block the deforestation test | Figure 4 and Box 3 are both kept. The four strategy names are not a closed mandatory set |

## Catalogue corrections made in PGT.1E

These were extraction errors, confirmed on the rendered page. They are not resolutions of official conflicts.

| Item | What the page shows | What was changed |
|---|---|---|
| T9, E14, W11, B4, W6 | The DNSH cell prints N.A. The following paragraphs are the next sector’s introduction |  Those paragraphs were removed from the card. The N.A. cell remains and is not an assessment question |
| M15 | Real DNSH covers amine waste and secondary aerosols. The next paragraphs are the transport-sector introduction | The transport introduction was removed. The two CCUS DNSH bullets remain |
| M2 Amber and Red bullets, E2, E8 Red, B3, W3, W7, F3 practice 12 | The requirement text is on the following printed page | `printed_pages` now cites that page |

41 screening records and the 41 library rows that pointed at them were removed. The screening file now has 1,434 records: 1,061 substantial contribution and 373 specific DNSH.

## Catalogue corrections made in PGT.1C

| Item | Class | What was done |
|---|---|---|
| M11 ISIC/PSIC | Extraction error | Included codes and the “does not include” list are now separate. No other card glues an exclusion sentence into the code list |
| F2 and F3 titles in the 1B validation note | Extraction error | The validation note had the titles swapped. The cards, the catalogue, and the Compass use F2 Forestry plantation and F3 Conservation, restoration, and maintenance of natural, pristine forests |
| CA10 title | Extraction error | A line break had split “low-lying”. The title is rejoined. The Compass prints the same word |
| E4–E8 “Same as above” | Preserved reference | The printed phrase stays. It resolves to E3’s description and is not copied onto those cards |

## PGT-DISC-9C-E8-GRID-AVERAGE-THRESHOLD — E8 Option 1(b) average factor

| Field | Record |
|---|---|
| Status | Open. Branch blocked in local pilot (`pgt-evaluation-package-2025.2a.4`) |
| Location | Activity E8, Transmission and distribution of electricity, page 74 |
| Statement | Option 1(b) requires the average emissions factor of the system grid to be below “the threshold value for the average for the last 5 years” without printing the numeric threshold |
| Runtime | `green:007` stamped `evaluation_mode=blocked`. Other green OR alternatives (including `green:005` &gt;67% capacity below 100 gCO₂e/kWh) remain evaluable |
| What was not done | No numeric threshold was invented |

## PGT-DISC-9C-W3-PEPA-INCOMPLETE — W3 green PEPA / Sindh EQS sentence

| Field | Record |
|---|---|
| Status | Open. Green pathway blocked in local pilot |
| Location | Activity W3, Biowaste anaerobic digestion, page 91 |
| Statement | Green digestate / PEPA quality sentence is truncated mid-phrase in the PDF text layer |
| Runtime | `green:006` blocked under green AND logic → green contribution undetermined / `methodology_blocked`. Amber remains evaluable via `pathway_groups` with nested_any digestate alternatives |
| What was not done | Truncated regulatory text was not completed in software |

## PGT-DISC-9C-W4-AMBER-FLARING-RED-OVERLAP — W4 amber flaring vs Red

| Field | Record |
|---|---|
| Status | Open. Amber pathway blocked in local pilot |
| Location | Activity W4, Landfill gas capture and use, page 92 |
| Statement | Amber permits flaring-only systems until 2030 with a transition window; Red excludes flare without use — printed overlap requires issuer interpretation |
| Runtime | `amber:001` blocked. Green capture-and-use path remains evaluable |
| What was not done | No preference was encoded between Amber flaring and Red exclusion |

## PGT.9C classification of new discrepancy entries

| ID | Class | What may proceed |
|---|---|---|
| PGT-DISC-9C-E8-GRID-AVERAGE-THRESHOLD | Blocks automated assessment of E8 Option 1(b) only | Other E8 green OR paths and amber remain |
| PGT-DISC-9C-W3-PEPA-INCOMPLETE | Blocks W3 green until the PEPA sentence is completed authoritatively | W3 amber pathway_groups remain |
| PGT-DISC-9C-W4-AMBER-FLARING-RED-OVERLAP | Blocks W4 amber flaring path | W4 green capture-and-use remains |
| PGT-DISC-03 (M7→M9 carry-forward) | Blocks M7 heat-pump / modular AC manufacture path only | Other M7 manufacture alternatives remain under OR |
