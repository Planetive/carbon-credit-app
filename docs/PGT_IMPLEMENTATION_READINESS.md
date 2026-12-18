# PGT implementation readiness

**Date:** 2026-12-14.
**Spec version:** `pgt-methodology-2025.1e`.
**Status:** Readiness for a later build. This phase does not start that build.

The label for each of the 146 activities is stored as `pgt1e_readiness` on the activity record. A deterministic contribution result never sets alignment.

## Activity readiness

| Activities | Label | What a later build may do |
|---|---|---|
| 62 | Evidence-based assessment | Collect the printed evidence. Do not auto-score qualitative tests |
| 50 | Deterministic contribution only, plus evidence-based DNSH and safeguards | Record “directly eligible” or “automatically eligible” as contribution. Still ask DNSH and safeguards |
| 21 | Deterministic once a measurement is supplied, plus evidence | Compare the printed operator and unit. A missing unit is insufficient information |
| 5 | A blocked branch, plus evidence-based assessment of the other branches | M1, M4, M5, M9, WA4. Do not auto-decide the blocked sentence |
| 8 | Expert assessment, plus evidence | M2’s two particulate limits, and all seven land-use groups because of Table 8 and the Annex 6 plan |

Land-use groups are inside the 8. Three of them also have a numeric test that can be compared once measured. The expert hold on Table 8 and the Annex 6 plan still applies to the group.

## Pathway recommendation

| Pathway | Recommendation | Why |
|---|---|---|
| Mitigation contribution, except the blocked branches | Conditional go, as evidence capture and, where a single operator is printed, a comparison | The card text is in the catalogue. DNSH and safeguards are still required for alignment |
| M1 and M4 Amber year, M1 and M5 lifecycle sentence, M9 windows and doors | No go for automation | PGT-DISC-02, PGT-DISC-07, PGT-DISC-03. Other branches on those cards may be captured |
| Adaptation listed cards | Conditional go, as evidence capture | Risk-and-plan cards need a study, not a formula. Automatic cards may record contribution only |
| Transversal adaptation, including activities outside the 77 | Conditional go, as evidence capture | Page 126 allows it. “Material physical climate risk” is not a number. It is not alignment by itself |
| Land-use practice identification | Conditional go | A named practice can be recorded. The 101-versus-104 count does not block that |
| Land-use Table 8 and the Annex 6 plan | No go for a pass or fail | PGT-DISC-17 and PGT-DISC-18 |
| Tourism | Conditional go, as a citation checklist | TO2 and the timber row point at other cards. Box 3 deforestation is required. The four strategies are recommended |
| Generic DNSH | Conditional go, as questions with the printed conditions | Table 1, not Table 5 |
| Specific DNSH | Conditional go, as questions | Reused ids are not a second question. Coverage markers and “N.A.” cells are not questions |
| Minimum social safeguards | Conditional go, as an entity evidence file | Do not convert an ESRM or ESDD score. Do not treat the monitoring sentence as a waiver |
| Final alignment | No go for automation | Alignment waits for contribution, DNSH, and safeguards, and for every blocked or expert item on that assessment |
| PGT.2 as an executable classifier, API, migration, or screen | No go in this phase | The specification is ready for review. The build was not authorised here |

## What the questionnaire would collect

When a later phase builds questions, each question comes from one requirement record:

| Field | Source |
|---|---|
| Stable id | The catalogue id. A reused DNSH id is the screening id, not a new one |
| Wording | Official text, unchanged |
| Boundary | Activity, or entity for safeguards |
| Applies when | The printed condition. If the condition is not met, the answer is not applicable, with the reason |
| Answer | One of the six response states. Unanswered stays insufficient information |
| Number | Only where the record has an operator, value, and unit. The operator is not reversed |
| Evidence | The document the edition names. A proposed platform control is stored separately and cannot satisfy the official test |
| Block | If the record carries a discrepancy that blocks automation, the answer state is requires expert review until the issuer clarifies it |

Transition deadlines are inputs on the Amber branch, not a hidden clock. Where two dates are printed, the field stays empty and the item stays in review.

## Versioned data the backend can consume later

`docs/pgt/pgt-2025-methodology-spec.json` names the catalogues and the decision order. A future module would read those files as methodology content. It would store assessments as a classification register on the industrial-operations pattern:

- The activity result is keyed by the financing instance, not by `exposures.amount_pkr`.
- Safeguard evidence is keyed by the borrower, so another financing instance can reuse it while it is current.
- The tenant is the organisation, with row-level security when a table is eventually added.
- PCAF attributed emissions are not the activity threshold.
- The module is not Noventra, not the GHG Inventory, and not the banking dashboard.

No migration, service, endpoint, or screen was added. PCAF, the GHG Inventory, Noventra, industrial operations, and the enterprise dashboard were not changed. Nothing was committed, pushed, or deployed.

## Still unresolved

Authoritative clarification is still required for the FAQ waste count of 5, the M1 and M4 Amber year, the M9 inequalities, the M1 and M5 emissions boundary, and the WA4 sentence. Expert interpretation is still required for the cement limits, the hydropower class description, the practice count of 101, the safeguards monitoring sentence, Table 8, the Annex 6 plan, and the T4 waste schedule.

Those items block only their own branch. They do not empty the rest of the catalogue.

Stop here for review.
