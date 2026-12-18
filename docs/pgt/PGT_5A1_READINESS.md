# PGT.5A.1 — Candidate.2 Readiness Decision

## Verdict

**Not ready for a limited requirement-level evaluation engine that returns alignment, contribution class, or compliance.**

**Conditionally ready** for a **non-executable, offline, requirement-level predicate sandbox** limited to the seven `pilot_numeric_comparisons` only, with these hard constraints:

1. `executable=false` and `classification_enabled=false` remain fixed.
2. Numeric predicate outcomes (`threshold_met` / `threshold_not_met` / …) must never be mapped to alignment, contribution class, green/amber, or compliance.
3. Blocked / unresolved discrepancy requirements stay response-restricted (`requires_expert_review`, `insufficient_information`, `pending_evidence` only).
4. Review components preserve historical `requirement_id` lineage with `automatic_response_carryforward=false`.
5. Candidate.1 and frozen `pgt-methodology-2025.2a` remain authoritative for production; candidate.2 is a methodology package only.

## Verified inputs

| Input | Version / SHA256 |
|-------|------------------|
| Base candidate | `pgt-decision-rules-2025.2a-candidate.1` / `3a5038cb694fa677b9c64ba5aa9736fc9a3022413428beea820b8ce7cbea66be` |
| Source PDF | `PGT 2025.pdf` / `a594b58aa9b58b6bf4b352be72137a7b0c56bb1600373de71da572856618e3b5` |
| Review overlay | `pgt-5a1-independent-review-overlay.1` |
| Output candidate | `pgt-decision-rules-2025.2a-candidate.2` |

## What candidate.2 contains

- All **72** reviewed numeric candidates corrected per overlay dispositions (33 confirm / 17 correct / 14 split / 4 reconstruct / 2 non_question / 2 branch_selector).
- **13** supplemental findings applied (schedules, branches, omitted thresholds, reconstructions, discrepancy scope).
- **53** review-component child rules (no response remapping).
- **250** structural flags applied; **60** additional similar-pattern findings demoted/flagged.
- **29** blocked requirement IDs retained.
- Strengthened schema: metrics, units, operators, applicability, evidence, parent-child, lineage.

## Tests

- Supplied vectors: **78 / 78 pass** (alignment always `not_determined`).
- Extra assertions: blocked bypass rejection, reconstruct-without-invented-operator, no response carryforward — **pass**.

## Blockers before any broader engine

- Structural lint is not full semantic validation of the remaining ~1,300+ requirements.
- Many provisional automatic modes still lack structured applicability and measurement-context contracts.
- Unresolved regulatory discrepancies remain blocked by design.
- Successful numeric comparison is explicitly **not** proof of taxonomy alignment.

## Deliverables

| Artefact | Path |
|----------|------|
| Candidate.2 package | `docs/pgt/PGT_5A_RULE_CANDIDATE_2.json` |
| Validation matrix | `docs/pgt/PGT_5A_RULE_VALIDATION_MATRIX_2.csv` |
| Schema | `docs/pgt/PGT_5A_DECISION_RULE_SCHEMA_2.json` |
| Correction register | `docs/pgt/PGT_5A1_CORRECTION_REGISTER.json` |
| Test results | `docs/pgt/PGT_5A1_TEST_RESULTS.json` |
| Builder | `carbon-credit-backend/scripts/build_pgt_5a1_candidate2.py` |
| Review package | `docs/pgt/reviews/PGT_5A1/` |

## Explicit non-actions

No classification enablement, no production calculation changes, no migrations, no commit, push, or deploy.
