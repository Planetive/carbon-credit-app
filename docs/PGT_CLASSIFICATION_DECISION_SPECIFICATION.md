# PGT classification decision specification

**Spec version:** `pgt-methodology-2025.2a` (`docs/pgt/pgt-2025-methodology-spec.json`).
**Status:** Rules for a future engine. Not implemented.
**Frame:** Annex 3, page 162, read as a rendered page. Step 1 is listed eligibility. Step 2 is alignment, and it has three parts.

Contribution class, DNSH, minimum social safeguards, final alignment, and workflow status are five different results. One of them does not fill in another.

## Shared order

1. Select the pathway from the card when the activity is one of the 146. Do not merge pathways because an activity has a co-benefit.
2. If the activity is not one of the 146, do not stop. Offer the transversal adaptation route on pages 126–129. Figure 2 says those criteria can be applied to activities in all sectors. Annex 3 still calls Step 1 “listed.” Passing the transversal route does not turn the activity into a listed card. Failing it leaves the result not listed, and contribution, DNSH, and safeguards are not scored.
3. Score substantial contribution with that pathway’s rule. For the transversal route, use the sub-criteria on pages 127–129. The two sentences on page 126 are summaries of those pages, not the whole test.
4. Apply generic DNSH from Table 1, and specific DNSH only where the card or an annex states it.
5. Apply minimum social safeguards to the entity, not to the activity.
6. Alignment is yes only when contribution is demonstrated, every applicable DNSH item is compliant or not applicable with a recorded reason, and the entity safeguards are compliant. Any unanswered item is insufficient information. Pending evidence stays pending. A blocked or expert item stays in review. Alignment is not yes while any of those is open.

Automatic or direct eligibility is a contribution result only. It does not skip steps 4 or 5.

A Red class is stored as Red. Annex 3 still calls the activity listed. The figure still calls Red “not eligible under the Taxonomy” (PGT-DISC-04). The engine keeps both facts by keeping “listed” and “class” apart. It does not delete the activity.

## Response states

| State | Use |
|---|---|
| Compliant | The evidence meets the printed test |
| Non-compliant | The evidence shows the printed test is not met |
| Not applicable, with justification | A printed condition is not triggered, and the reason is stored |
| Insufficient information | The answer or the file is missing |
| Pending evidence | The file is expected and not yet stored |
| Requires expert review | The item is blocked or the wording needs a person |

Workflow status (draft, submitted, in review) is not one of these states.

## 1. Mitigation

Figure 1. Cards M1–M15, T1–T9, E1–E14, B1–B4, W1–W11, ICT1–ICT2.

| Question | Rule |
|---|---|
| Eligible | The card is in the 55 |
| Contribution | Green, Amber, or Red, from the card. Where the card says “one of” or “any of”, one passing branch is enough. Where it lists tests without that phrase, do not invent an OR |
| Green | The Green tests, including a “directly eligible” branch where the card prints it |
| Amber | The Amber tests, plus the card’s sunset or schedule. Do not replace the card’s year with footnote 4, or the reverse |
| Red | The Red tests. “N.A.” means that class is not used. It is not a fail and it is not a pass |
| Direct eligibility | A Green branch. DNSH and safeguards still apply |
| Generic DNSH | All 13 Table 1 requirements, with their own conditions |
| Specific DNSH | The card’s DNSH bullets. An “N.A.” cell creates no question. A coverage marker creates no question |
| Safeguards | Entity, Table 2 |
| Sunset | Stored on the Amber branch. M1 and M4 have no single year until the issuer chooses (PGT-DISC-02). W7 keeps 2028, 2030, and 2035 as three intensities |
| Missing or pending | Insufficient information or pending evidence. Not compliant |
| Blocked branch | That branch stays in expert review. Other branches on the same card can be recorded |
| Alignment | Green or Amber, plus DNSH, plus safeguards. Red does not align. Amber is not a fail by itself |

## 2. Adaptation

Figure 2 and Box 2. Seventy-seven cards, including WAS3. Plus two transversal tests on page 126 that are not limited to those cards.

| Mode | What the card requires | Contribution result |
|---|---|---|
| Metric or threshold | The printed number, operator, and unit | Deterministic once the measurement and its evidence are stored |
| Risk and resilience | A study whose depth follows the risk, and an adaptation plan for the life of the activity. Page 110 prints this pair for WA10–WA14 | Evidence-based |
| Automatically eligible | The card says so. WAS3 is this mode | Deterministic for contribution only |
| Transversal | Pages 127–129. Adapted activities comply with both general criteria. Risk level selects one branch. Enabling activities demonstrate a risk assessment and an effectiveness assessment. Monitoring, indicators, and communication apply when an adapted activity also enables adaptation | Evidence-based. Available to an activity that is not one of the 77, and to one that is |

Specific DNSH exists for WA1–WA6 and ICTA1, in the criteria column. The other adaptation cards have no specific DNSH section. Generic DNSH and entity safeguards still apply. WA4’s “does degrade” sentence is not scored (PGT-DISC-09).

An activity that is not listed and does not meet a transversal test is not listed. A transversal pass is still not alignment.

## 3. Land use

Figure 3. Groups A1, A2, F.1, F2, F3, FA1, FA2. The unit inside the group is the practice entry.

| Question | Rule |
|---|---|
| Eligible | The practice is one of the 104 entries, or it falls under a grouped entry’s printed conditions |
| Contribution | Basic, intermediate, or advanced, or the entry’s own class: additional eligible, transitional, or ineligible. Lists marked non-exhaustive are not a closed set |
| Ineligible practice | Contribution is not demonstrated. Do not continue to alignment |
| Grouped conditions | Use the entry’s `condition_logic`. Additional eligible investments and certification schemes are alternatives. Ineligible bullets are triggers: any one is enough to refuse. Two “until 2030” plans are alternatives. Do not require every bullet in a grouped entry |
| DNSH | Table 1, the card’s DNSH, and Annex 6 and Annex 7 where they apply. Table 8 is not an automatic pass or fail (PGT-DISC-17). The Annex 6 plan is not an automatic pass or fail (PGT-DISC-18) |
| Safeguards | Entity |
| Alignment | The practice class is an eligible green or transitional class, DNSH is demonstrated, and safeguards are demonstrated |

The stated count of 101 is not used to drop three entries (PGT-DISC-14).

## 4. Tourism

Figure 4 and Table 6. TO1–TO7.

| Question | Rule |
|---|---|
| Eligible | The investment is one of the seven categories |
| Contribution | The criteria in Table 6 for that row |
| Cross-reference | TO2 construction cites B1–B4, including their DNSH. Those DNSH requirements stay applicable by reference and are not copied onto TO2. Timber cites F1 and F2 only. F3 belongs to TO1 |
| Deforestation | Box 3: before development, it must be demonstrated that tourism practices do not cause deforestation or habitat destruction |
| Strategies | Figure 4 says “demonstrate alignment with National strategies.” Box 3 says investments “should be aligned” with strategies “such as” the four named ones. Both sentences are kept (PGT-DISC-20). The four names are not a closed mandatory set, and the figure’s sentence is not deleted |
| DNSH | Generic DNSH, plus the B1–B4 DNSH when the construction row applies. There is no separate tourism DNSH section |
| Safeguards | Entity |
| Alignment | The row criteria, the deforestation test, DNSH, and safeguards. The recommended strategies do not by themselves align or refuse the investment |

## DNSH and safeguards in every pathway

| Layer | Boundary | When it is a question |
|---|---|---|
| Generic DNSH | Activity or project | Always, subject to the condition printed on that row |
| Specific DNSH | Activity or project | When the card prints a bullet. Not when the cell is N.A. Not when the library row is only a coverage marker |
| Annex 6 and 7 | Land-use activity | As printed, with PGT-DISC-17 and PGT-DISC-18 left open |
| Minimum social safeguards | Entity | The due-diligence requirement and the pillar criteria. The monitoring sentence is recommended (PGT-DISC-16) |

Evidence for safeguards is stored on the borrower. A later financing assessment of the same borrower may reuse it while it is still current. DNSH is reassessed for the activity. Reuse is specified here and not built.

## Inputs a future question would need

For each requirement the questionnaire, when it is built, asks only what the record already names: the official text, the response type, the unit, the comparison as printed, the evidence named by the edition, and the applicability condition. Proposed platform controls stay labelled as proposed. They are not official evidence.

A numeric answer without its unit is insufficient information. A comparison is stored as printed. A blocked comparison is not evaluated.

No service, table, or screen is created by this specification.
