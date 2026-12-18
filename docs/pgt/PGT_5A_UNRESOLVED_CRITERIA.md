# PGT.5A — Unresolved criteria and discrepancy isolation

**Candidate package:** `pgt-decision-rules-2025.2a-candidate.1`  
**Frozen runtime (unchanged):** `pgt-methodology-2025.2a`  
**Status:** Open items only. Nothing below chooses a side of an official conflict.

## Authoritative sources reviewed

| ID | Document | Available |
|---|---|---|
| PGT-SRC-01 | Pakistan Green Taxonomy 2025 Edition (`docs/pgt/sources/PGT 2025.pdf`) | Yes |
| PGT-SRC-02 | Official PGT FAQs (`docs/pgt/sources/PGT FAQ.pdf`) | Yes |
| PGT-SRC-03 | SH&SFD Circular No. 06 (`docs/pgt/sources/SH_SFD_Circular_No_06.pdf`) | Yes (1 page; no text layer) |
| PGT-SRC-03 Annexure-III | Web-based navigation tool | **No — not in the folder** |
| PGT-SRC-04 / 05 | Generic DNSH Table 1 and MSS Table 2 (inside PGT-SRC-01) | Yes |
| PGT-SRC-09 | Taxonomy Compass export | Yes |

Rules that depend only on Annexure-III for presentation clarification remain **unverified** against that annexure.

## Blocking discrepancies (no automated encoding)

These stay `evaluation_mode=blocked` in the candidate package. The printed text is retained; neither alternative is preferred.

| ID | Subject | Why blocked | What may still proceed |
|---|---|---|---|
| PGT-DISC-02 | M1 / M4 Amber sunset 2030 (card) vs 2035 (footnote 4) | Conflicting official dates | M2 2035 and W7 2028/2030/2035 intensity schedule |
| PGT-DISC-03 | M9 windows/doors U-value `>` vs Annex 5 lower-is-better | Encoding either direction invents a resolution | Lambda, cladding, roof “less than” tests |
| PGT-DISC-07 | M1 / M5 “lifecycle” vs Scope 1 and 2 wording | FAQ vs card boundary conflict | Other M1/M5 bullets without that lifecycle sentence |
| PGT-DISC-09 | WA4 “does degrade” high-carbon-stock sentence | Possible missing negation; not inserted | Following “is not detrimental” bullet |
| PGT-DISC-17 | Annex 6 Table 8 “compliance” vs “guide / may” | Automatic pass/fail not authorised | Recording named measures as evidence topics |
| PGT-DISC-18 | Annex 6 plan “must include” vs FA1 “voluntary scheme” | Automatic pass/fail not authorised | Contents list retained as printed |
| PGT-DISC-20 | Figure 4 “demonstrate alignment with National strategies” vs Box 3 “should / such as” | Strategy alignment not a closed pass/fail | Deforestation demonstration remains mandatory |

## Expert-interpretation discrepancies (manual judgement)

| ID | Subject | Handling in candidate package |
|---|---|---|
| PGT-DISC-01 | Adaptation count 77 (cards including WAS3) vs FAQ waste=5 → sum 76 | WAS3 stays listed; FAQ figure stays printed; reporting count needs issuer clarification |
| PGT-DISC-08 | E3 description lists non-hydro technologies | Hydropower tests remain; description not used as eligibility |
| PGT-DISC-10 | M2 particulate 300 mg/Nm³ applicable vs 30 recommendable | Both labels retained; do not substitute |
| PGT-DISC-14 | Stated 101 practices vs 104 catalogue entries | All 104 retained; none dropped to force 101 |
| PGT-DISC-16 | MSS monitoring “recommended” vs mandatory due diligence / pillars | Monitoring recommended; pillars mandatory |
| PGT-DISC-19 | T4 20% “ensure” floor vs rising “should” schedule | Floor mandatory; schedule recommended |

## Non-blocking but model-sensitive

| ID | Subject | Required modelling discipline |
|---|---|---|
| PGT-DISC-04 | “Eligible” (listed) vs Red “not eligible” | Keep listed eligibility, contribution class, and alignment as separate results |
| PGT-DISC-05 | Figures cite Table 5/6 for generic DNSH / social | Generic DNSH = Table 1; MSS = Table 2 |
| PGT-DISC-06 | “Other five” objectives vs seven Table 1 rows | Keep all seven Table 1 rows |
| PGT-DISC-11 / 12 / 13 / 15 | Editorial / index / Compass wording | Activity card text governs titles and criteria |

## Scientific calculation constraints that remain open

1. **Lifecycle vs Scope 1–2 (PGT-DISC-07):** Do not silently add or drop Scope 3.
2. **U-value direction (PGT-DISC-03):** Do not reverse printed inequalities.
3. **PCAF substitution:** PCAF-attributed portfolio emissions are never a substitute for an activity’s printed intensity or absolute threshold.
4. **Emission factors:** No unverified factors or invented formulas are introduced in this candidate package. Where the card names ISO 14067 / 14064-1, those names are retained as provenance requirements, not as implemented calculators.
5. **Operator at exact bound:** Where a card prints `<` or `≤` (or narrative equivalents), equality at the bound is not invented as a pass without the printed operator.

## Unverified against unavailable material

- Any presentation resolution that Circular Annexure-III alone would settle.
- Compass portal live criteria sections that were empty at the PGT.1E cut-off; catalogue criteria continue to come from PGT-SRC-01 cards.

## Explicit non-goals of this isolation list

- Does not enable automated classification.
- Does not modify `fastapi_app/pgt/data/methodology-2025.2a.json`.
- Does not mark missing information as compliant or non-compliant.
- Does not treat document upload or review as criterion satisfaction.
