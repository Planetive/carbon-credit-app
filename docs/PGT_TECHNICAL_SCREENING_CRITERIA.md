# PGT technical screening criteria

**Methodology:** Pakistan Green Taxonomy, 2025 Edition (`PGT-SRC-01`).
**Verification index:** Taxonomy Compass (`PGT-SRC-09`), export dated 2026-12-14, and the portal inspected the same day.
**Phase:** PGT.1C. These records quote published requirements. They are not an executable classifier, and they are not full taxonomy alignment.

Machine-readable extract: `docs/pgt/pgt-2025-screening-criteria.json`.

Substantial contribution is recorded separately from specific DNSH. Generic DNSH (Table 1) and minimum social safeguards (Table 2) are not copied onto each activity. A missing Red test is stored as not applicable. It is not treated as Green. Direct or automatic eligibility is a substantial-contribution mode. It does not by itself prove alignment. PCAF financed emissions are not an input to these records. A blank field is not compliance.

## What a criterion record holds

| Field | Meaning |
|---|---|
| `id` | Stable id under the parent activity, practice, or subactivity |
| `source_requirement` | The printed requirement, including source typos such as “Lifecyle” and “does degrade” |
| `classification` | Green, Amber, Red, specific DNSH, automatic eligibility, adaptation mode, practice class, or tourism green-investment category |
| `obligation` | Mandatory, recommended, illustrative, not specified, or not applicable |
| `threshold` | Printed number, unit, and comparison. `operator_source` is `preceding_printed_statement` when a bullet inherits “lower than” or “less than” from the sentence above it. Inequalities are not reversed |
| `emissions_boundary` | Scope 1 and Scope 2, lifecycle, both when both are printed, or not specified |
| `logic` | All or any, when the card says so |
| `transition` | Printed deadlines. Conflicting dates are kept and marked blocked |
| `implementation_readiness` | `research_record`, `expert_interpretation_required`, or `blocked_pending_clarification` |

## Catalogue corrections made before this extract

| Item | Result |
|---|---|
| WAS3 | Added from page 126. Code WAS3, waste, adaptation, “Automatically eligible.” The Compass marks the same row, SDGs 3 and 13. It is not WSA3 |
| M11 codes | Included codes C1311–C1520 are separate from the excluded list that begins “The activity does not include” |
| F2 and F3 | Card titles kept: F2 Forestry plantation; F3 Conservation, restoration, and maintenance of natural, pristine forests. The 1B validation note had these swapped and is corrected |
| “Same as above” | E4–E8 keep that phrase. Each points at the previous card. The stated description they share is E3. The text is not copied onto E4–E8 |
| Sector references | TO1 forestry, TO2 construction and forestry, TO3 waste, energy, and water, TO4 transport |
| Tourism subactivities | TO2 has construction and timber. TO3 has waste, energy (100 gCO2/kWh), and water. Parents are not duplicated |
| Practice pages | Each practice page is the page where its text was found. Grouped lists stay one practice and list `assessable_conditions` |
| CA10 | “low-lying” is rejoined. A line break had split the word |

Activity count is 146. Adaptation is 77 on the cards and in the Compass adaptation column. The FAQ still says waste adaptation is 5, so its sum stays 76 (PGT-DISC-01).

## Compass and the portal

Portal `https://pgt.sbp.org.pk/Compass/Index`, accessed 2026-12-14, showed the dashboard headings and empty Green, Amber, Red, and DNSH sections. The rows are loaded dynamically and were not in the static page. They were not reconstructed from the portal.

The eight-page PDF export is the index that was checked. It agrees on 55 mitigation marks, 77 adaptation marks, and 17 multiple-objective rows. It does not contain the technical tests. Title differences that remain editorial are in PGT-DISC-15. The activity card is the title used in the catalogue.

## Coverage by batch

Every one of the 146 activities has at least one extracted requirement. None are missing. Six activities were checked on a rendered page for the whole card: M1, WA3, WA4, WAS3, WSA4, and WSA5. The other 140 are extracted from the text layer. Sample pages 41, 42, 50, 107, and 126 were read as rendered pages for thresholds, the WA4 sentence, and WAS3.

| Batch | Activities | Coverage |
|---|---|---|
| Manufacturing M1–M15 | 15 | M1 verified on the rendered card. M9 window and door inequalities extracted and blocked. The rest extracted |
| Transport T1–T9 | 9 | Extracted |
| Energy E1–E14 | 14 | Extracted. E4–E8 descriptions remain “Same as above” |
| Construction B1–B4 | 4 | Extracted |
| Water and waste W1–W11 | 11 | Extracted |
| ICT ICT1–ICT2 | 2 | Extracted |
| Adaptation, including WAS3 | 77 | WA3, WA4, WAS3, WSA4, and WSA5 verified on the rendered page. The rest extracted |
| Land use A1, A2, F.1, F2, F3, FA1, FA2 | 7 groups, 104 practices | Practices extracted with their class. Eleven grouped entries keep one record and list assessable conditions |
| Tourism TO1–TO7 | 7, plus TO2 and TO3 subactivities | Extracted from the three-column table on pages 151–153. Criteria are not copied in from B1–B4, F3, or the energy threshold |

The file holds 1,434 requirement records after PGT.1E removed 41 sector-introduction paragraphs that had been stored on the previous card. It still holds activity tests, the remaining specific DNSH bullets, practice entries, grouped-practice conditions, and two transversal adaptation criteria from page 126. Of these, 373 are specific DNSH and 1,061 are substantial contribution.

## Rules held back from automated use

These are stored as printed and marked `blocked_pending_clarification`.

| Code | Printed requirement | Why it is blocked |
|---|---|---|
| M1 | Amber until 2030 | Footnote 4 on page 23 says 2035 for basic chemicals (PGT-DISC-02) |
| M4 | Amber until 2030 | Footnote 4 says 2035 for aluminium (PGT-DISC-02) |
| M9 | Windows U-value > 0.7 W/m²K | Printed greater-than. Annex 5 treats a lower U-value as better insulation. The symbol is not reversed (PGT-DISC-03) |
| M9 | Doors U-value > 1.2 W/m²K | Same conflict. Not reversed |
| M1 | Lifecycle comparison, with GHG emissions calculated as scope 1 and 2 | Both boundaries are printed in one requirement (PGT-DISC-07) |
| M5 | Lifecycle GHG emissions, and the note that quantifies scopes 1 and 2 | Both boundaries are printed (PGT-DISC-07) |
| WA4 | “The activity does degrade the terrestrial and marine environment with high carbon stocks” | The negation is not inserted. The next bullet, “is not detrimental”, stays a separate requirement (PGT-DISC-09) |

M2’s cement date is before 2035, which matches footnote 4, so that date is not blocked. M2’s DNSH paragraph keeps the applicable 300 mg/Nm³ and the recommendable “less than 30 mg/Nm³” in the same printed paragraph. The less-than wording is not applied to 300 (PGT-DISC-10). W7’s 2028, 2030, and 2035 figures stay a declining schedule, not one sunset.

Cladding and roof U-values on M9 are printed as “less than” and are not folded into the window and door conflict.

## Land-use practices

Each of the 104 practice entries is a substantial-contribution record under its parent. Basic, intermediate, and advanced stay separate from transitional and ineligible. Lists the card calls non-exhaustive stay non-exhaustive. The stated count of 101 is still open (PGT-DISC-14). Practice pages are the page of the practice text, not the whole parent span.

Stop here for review. No classification engine, migration, API, or questionnaire was added.
