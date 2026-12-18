# PGT activity extraction validation

**Methodology:** Pakistan Green Taxonomy, 2025 Edition (`PGT-SRC-01`).
**FAQ comparison:** `PGT-SRC-02`.
**Phase:** PGT.1B, corrected in PGT.1C. F2 and F3 titles below are the activity-card titles. WAS3 is included. The FAQ waste count of 5 is unchanged.

## Result

The catalogue is ready to identify an activity, its pathway, and whether a card specifies Green, Amber, Red, direct eligibility, or activity-specific DNSH. It is not ready to encode substantial-contribution tests. Open discrepancies PGT-DISC-01 through PGT-DISC-14 still block that step.

| Check | Result |
|---|---|
| Activity count | 146, including WAS3 |
| Official-code uniqueness | 146 unique codes. No duplicates |
| Titles | Present on every card |
| Printed pages | Present on every card |
| Descriptions | Present on 143 cards. WA7 and DRA5 have a title and automatic eligibility and no separate description. That is stored as `not_specified` |
| Adaptation 76 versus prose 77 | 77 coded cards once WAS3 is included. The FAQ waste count remains 5 (PGT-DISC-01) |
| FAQ sector counts | Match the table below |
| Parent groups | Seven land-use groups. Every practice points at one of them |
| Cross-references | Every stored activity code resolves to a card, with F1 resolving to F.1 |
| Land-use practices | 104 entries against a stated 101 (PGT-DISC-14) |

## Counts by pathway and sector

| Pathway | Sector | Count | FAQ |
|---|---|---|---|
| Climate change mitigation | Manufacturing | 15 | 15 |
| Climate change mitigation | Energy | 14 | 14 |
| Climate change mitigation | Water and waste | 11 | 11 |
| Climate change mitigation | Transport | 9 | 9 |
| Climate change mitigation | Construction | 4 | 4 |
| Climate change mitigation | Information and communications technology | 2 | 2 |
| Climate change mitigation | **Subtotal** | **55** | **55** |
| Climate change adaptation | Water | 21 | 21 |
| Climate change adaptation | Construction | 12 | 12 |
| Climate change adaptation | Disaster risk management | 11 | 11 |
| Climate change adaptation | Information and communications technology | 9 | 9 |
| Climate change adaptation | Manufacturing | 7 | 7 |
| Climate change adaptation | Energy | 6 | 6 |
| Climate change adaptation | Transport | 5 | 5 |
| Climate change adaptation | Waste | 6 | 5 |
| Climate change adaptation | **Subtotal** | **77** | **76** |
| Land use | Agriculture | 2 | 2 |
| Land use | Forestry | 3 | 3 |
| Land use | Fishing and aquaculture | 2 | 2 |
| Land use | **Subtotal (activity groups)** | **7** | **7** |
| Tourism | Tourism | 7 | 7 |
| | **All activities** | **145** | |

Water and waste is one mitigation sector. W1–W6 are Waste. W7–W11 are Water.

## Land-use practices

| Parent | Entries |
|---|---|
| A1 Perennial and non-perennial crops | 18 |
| A2 Animal production | 14 |
| F.1 Sustainable forest management | 15 |
| F2 Forestry plantation | 19 |
| F3 Conservation, restoration, and maintenance of natural, pristine forests | 12 |
| FA1 Sustainable aquaculture production | 14 |
| FA2 Sustainable fishing production | 12 |
| **Total** | **104** |

| Classification | Entries |
|---|---|
| Basic | 31 |
| Intermediate | 30 |
| Advanced | 31 |
| Additional eligible (one bullet list) | 1 |
| Transitional | 5 |
| Ineligible | 6 |

The edition states 101 practices on page 16 and describes several lists as non-exhaustive. This extraction stores one entry for each named practice paragraph and one entry for each additional-eligible, transitional, or ineligible bullet list. Splitting every bullet would move further from 101. No row was invented or deleted to close the gap (PGT-DISC-14). Practice page references are the parent card’s page span, not a separate page for each practice.

A2’s printed objective line is stored as printed. It repeats “climate change” and does not include circular economy or sustainable land management (PGT-DISC-13). Those two objectives were not copied from A1.

## Cross-references

Stored references, and the card they resolve to:

| From | Printed codes | Resolves to |
|---|---|---|
| M7 | M9 | M9 |
| T4 | T2 | T2 |
| E1 | W1 | W1 |
| B2, B3, B4 | B1, and B3 also B2 | Those construction cards |
| WA3 | WA6 | WA6 |
| CA12 | WA4 | WA4 |
| DRA11 | DRA2 | DRA2 |
| TO1 | F3 | F3 |
| TO2 | B1, B2, B3, B4, F1, F2 | B1–B4, F.1 (alias F1), F2 |

The string B100 on the T1 criteria is a biodiesel blend, not an activity code. It is not stored as a reference.

TO4 is titled Passenger Transport. Its description is the sentence on GHG emissions and air pollution from tourist transport. The criteria point at the transport sector without naming T1–T9, so `referenced_activity_codes` is empty. Those transport criteria were not copied onto TO4.

Tourism and adaptation stay on their own pathways. A reference does not merge the target card’s traffic light into the referring card.

## Source handling

Regulatory PDFs and the ESRM workbook used for this work are in `docs/pgt/sources/`. The source register records the new paths and the unchanged checksums.

These files remain in `src/pgt document/` and were not opened in this phase:

- `Doc1.pdf` — a national identity card. Remove it manually. No personal details are recorded here.
- `IPCC_AR6_WGI_Errata.pdf` — not a Pakistan Green Taxonomy source. Remove it if it should not stay in the tree.

## What this phase does not do

Threshold text, classification rules, questionnaires, database migrations, API routes, and screens were not added. PCAF, the GHG Inventory, Noventra, industrial operations, and the enterprise dashboard were not modified.

## Readiness for the next methodology phase

An activity can be looked up by code, title, sector, pathway, and page. The presence of Green, Amber, Red, direct eligibility, and specific DNSH is recorded without the test itself.

The next phase should not encode substantial-contribution tests while these remain open:

- 76 coded adaptation activities against prose that says 77.
- Amber end dates that differ between the card and footnote 4.
- Window and door U-value inequalities.
- Red as “not eligible under the Taxonomy” against the three-class model.
- Lifecycle wording against the Scope 1 and Scope 2 boundary.
- The WA4 high-carbon-stock sentence.
- The missing Annexure-III navigation tool.
- Index wording versus card wording (PGT-DISC-12).
- The A2 objective line (PGT-DISC-13).
- 104 practice entries against a stated 101 (PGT-DISC-14).

Stop here for review.
