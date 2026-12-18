# PGT criteria extraction validation

**Date:** 2026-12-14.
**Primary source:** `PGT-SRC-01`, Pakistan Green Taxonomy, 2025 Edition.
**Verification source:** `PGT-SRC-09`, Taxonomy Compass PDF, and the portal at `https://pgt.sbp.org.pk/Compass/Index` on the same date.
**Extract:** `docs/pgt/pgt-2025-screening-criteria.json`.

The extract is a research record of published wording. It does not evaluate an activity.

## Result

| Check | Result |
|---|---|
| Activities with at least one requirement | 146 of 146 |
| Activities with no extracted requirement | 0 |
| Activities verified on a rendered page for the whole card | 6: M1, WA3, WA4, WAS3, WSA4, WSA5 |
| Activities extracted from the text layer | 140 |
| Requirement records at the end of PGT.1C | 1,473. PGT.1E later removed 41 sector-introduction rows. The file now holds 1,434 |
| Blocked pending clarification | 7 requirements. The rest of those cards is still extracted |
| Expert interpretation | M2 particulate wording, where an applicable limit and a recommendable limit are both printed |
| Portal criteria body | Not available. The static page had empty Green, Amber, Red, and DNSH sections. Nothing was filled in from memory |

Rendered pages read for this check: 41 and 42 (M1 and the start of M2), 50 (M9), 107 (WA3 and WA4), and 126 (WAS3, WSA4, WSA5).

On those pages the extracted numbers match the print: M1’s 0.693, 0.0072, 0.171, 0.419, 0.314, and 0.32 tCO2e/t under “lower than”; M1 Amber “until 2030”; M2 clinker less than 0.8 tCO2e/t and cement less than 0.6 tCO2e/t, Amber before 2035; M9 windows `>` 0.7 W/m²K and doors `>` 1.2 W/m²K; WA4 “does degrade”; WAS3 “Automatically eligible.”

## Coverage matrix

| Pathway | Sector | Activities | Verified | Extracted | Missing |
|---|---|---|---|---|---|
| Mitigation | Manufacturing | 15 | 1 | 14 | 0 |
| Mitigation | Transport | 9 | 0 | 9 | 0 |
| Mitigation | Energy | 14 | 0 | 14 | 0 |
| Mitigation | Construction | 4 | 0 | 4 | 0 |
| Mitigation | Water and waste | 11 | 0 | 11 | 0 |
| Mitigation | ICT | 2 | 0 | 2 | 0 |
| Adaptation | Water | 21 | 2 | 19 | 0 |
| Adaptation | Construction | 12 | 0 | 12 | 0 |
| Adaptation | Disaster risk management | 11 | 0 | 11 | 0 |
| Adaptation | ICT | 9 | 0 | 9 | 0 |
| Adaptation | Manufacturing | 7 | 0 | 7 | 0 |
| Adaptation | Energy | 6 | 0 | 6 | 0 |
| Adaptation | Transport | 5 | 0 | 5 | 0 |
| Adaptation | Waste | 6 | 3 | 3 | 0 |
| Land use | Agriculture, forestry, fishing and aquaculture | 7 | 0 | 7 | 0 |
| Tourism | Tourism | 7 | 0 | 7 | 0 |

Land-use practice criteria sit under the seven groups. Tourism subactivities sit under TO2 and TO3. They are not extra parents, so they do not add rows to this table.

“Extracted” means the text layer was parsed and the requirement is stored. It does not mean every table on that card was re-read as an image. Ambiguous layout was not given its own activity row: where a symbol conflicts with another part of the methodology, the requirement is extracted and marked blocked rather than dropped.

## WAS3

Page 126 prints WAS3, Implementation of early warning and leakage detection systems, with the description of hazard and leakage alerts and the criterion “Automatically eligible.” The Compass waste row uses the same code and title, SDGs 3 and 13, and the adaptation column. WSA3 remains the plastic-waste activity on page 125. Adding WAS3 brings the adaptation cards to 77, which matches the prose on pages 15 and 20 and the 77 adaptation marks in the Compass. The FAQ waste count of 5 does not include WAS3.

## Compass differences that were not copied over the cards

| Topic | Compass | Treatment |
|---|---|---|
| Technical tests | Not in the eight-page export | Taken from the activity cards |
| Tourism code | N.A. on each subactivity row | Parents stay TO1–TO7. Subactivities are nested |
| Tourism SDGs | Column marked; numbers not printed | Stored as not printed, not guessed |
| M5 title | Manufacture of plastics | Card title “in primary form” kept (PGT-DISC-12) |
| Several transport titles | “transportation” | Card wording “transport” kept |
| Research-and-development titles | Em dash | Card wording “and” kept |

## Scientific boundaries checked in the extract

- Four pathways remain separate. A tourism row that cites B1–B4 or F3 stores the citation. It does not paste those criteria.
- Automatic eligibility is labelled substantial contribution, not alignment.
- Scope language is stored only where the card prints it. “Scope 1 and 2” was recognised as well as “scope 1” and “scope 2” written out.
- Where one sentence prints both lifecycle and scope 1 and 2, the record is blocked (M1 and M5).
- Red “N.A.” stays not applicable.
- The WA4 high-carbon-stock sentence keeps “does degrade.”

## Files touched

| File | Change |
|---|---|
| `docs/pgt/pgt-2025-activities.json` | WAS3, SDGs, M11 included and excluded codes, description references, tourism subactivities, sector references |
| `docs/pgt/pgt-2025-land-use-practices.json` | Practice page and assessable conditions on grouped entries |
| `docs/pgt/pgt-2025-screening-criteria.json` | Requirement extract and coverage |
| `docs/pgt/pgt-2025-compass-index.json` | Parsed Compass rows used for the cross-check |
| `docs/PGT_OFFICIAL_SOURCE_REGISTER.md` | PGT-SRC-09 |
| `docs/PGT_METHODOLOGY_DISCREPANCY_REGISTER.md` | PGT-DISC-01 updated, PGT-DISC-15 added |
| `.gitignore` | `docs/pgt/sources/` and `src/pgt document/` |

`git check-ignore` confirms the taxonomy PDFs, the Compass PDF, and `src/pgt document/Doc1.pdf` are ignored. The identity document was not opened. Nothing under `src/` imports these research files. No product screen, API, migration, or classifier was added. Nothing was committed, pushed, or deployed.

Stop here for review.
