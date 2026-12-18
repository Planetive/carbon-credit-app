# PGT.5B.3 — Reviewed Taxonomy Classification Engine

Offline end-to-end taxonomy classification prototype built on the PGT.5B.2 evaluation engine. Proposed outcomes are **internal research labels only** — not official, not reportable, and not persisted.

## Scope

| In scope | Out of scope |
|----------|----------------|
| Deterministic proposed classification (E1, E2, E4 priority) | API routes / production classification |
| Separate eligibility vs substantial contribution | Alignment persistence |
| Reviewer approval contract (offline) | Portfolio ratio calculation |
| Immutable proposal/approval snapshot contracts | Changes to candidate.3 or frozen methodology |
| W5 / M2 retained incomplete (no positive alignment) | Unrelated product modules |

Candidate.3 (`pgt-decision-rules-2025.2a-candidate.3`) and frozen `pgt-methodology-2025.2a` are unchanged.

## Integrity corrections (from 5B.2)

1. **Eligibility ≠ contribution** — `eligibility.py` validates activity description, technology match, financed purpose, and applicable scope independently of Green/Amber thresholds. Client `reviewed=true` alone never authorizes eligibility.
2. **W5 specific DNSH** — empty scored sets do **not** auto-pass. Pass only when the package establishes explicit non-applicability (printed N.A. / `explicitly_not_applicable`). Verified against W5 package rows derived from the original PDF.
3. **M2 outstanding aggregation** — unanswered, incomplete, and blocked applicable requirements all remain visible in `outstanding_requirements` (including amber DISC-02 blocked IDs).
4. **Generic DNSH objectives** — coverage checked against climate adaptation, water, ecosystems/biodiversity, pollution prevention, and circular economy.
5. **Unresolved discrepancies** and mandatory criteria are preserved; they cannot be overridden by approval.

## Classification dimensions

Kept separate on every proposal:

| Dimension | Source |
|-----------|--------|
| Activity eligibility | `eligibility` layer |
| Green / Amber substantial contribution | contribution pathways |
| Exclusion findings | red/exclusion layer |
| Environmental safeguards | generic + specific DNSH |
| Social safeguards | entity-level MSS |
| Final taxonomy alignment | proposed label + official stub `not_determined` |
| Review and approval status | system-proposed vs reviewer-approved |

## Proposed outcomes ↔ official PGT terminology

| Internal label | PGT category (proposed mapping) | Notes |
|----------------|----------------------------------|-------|
| `green_aligned` | Green | Contribution + safeguards; not reportable |
| `amber_aligned` | Amber | Independent Amber pathway; not reportable |
| `not_aligned` | Not aligned | Exclusion, failed contribution, or failed safeguards — **not** inferred Red from Green failure alone |
| `not_eligible` | Not eligible | Eligibility fields failed |
| `undetermined` | Undetermined | Incomplete mandatory / applicability / safeguards |
| `methodology_blocked` | Methodology blocked | Unresolved discrepancy on the **relevant** pathway |
| `unsupported_activity` | Unsupported activity | Outside offline package set |

**Red is never inferred** solely from failed Green criteria, failed safeguards, or missing information.

Positive alignment requires: eligibility met, exclusions clear, contribution demonstrated on the relevant pathway, and safeguards satisfied. Branch blockers are scoped: an unrelated blocked alternative does not invalidate an independently demonstrated pathway.

`W5` and `M2` remain in `INCOMPLETE_ACTIVITIES` — positive `green_aligned` / `amber_aligned` proposals are suppressed.

## Engine modules

Under `fastapi_app/pgt/evaluation/`:

| Module | Role |
|--------|------|
| `classification.py` | `ClassificationEngine`, `propose_classification`, audit snapshot |
| `approval.py` | Offline preparer/approver contract |
| `eligibility.py` | Independent eligibility validation |
| `dnsh.py` | Empty-set / N.A. rules + generic objective coverage |
| `activity_assessment.py` | Combined assessment + outstanding aggregation |
| `contribution.py` / `mss.py` / `packages.py` | Unchanged 5B.2 layers reused |

Engine version: `pgt-5b3-classification-engine.1`.

## Reviewer controls

Mirrors existing PGT preparer/approver architecture **offline only**:

- System-proposed and reviewer-approved results are separate objects.
- Requires authenticated reviewer identity, assessment revision, methodology version, evidence references, decision rationale, and timestamp.
- Rejects: self-approval, stale revision, methodology mismatch, discrepancy override, incomplete-activity positive approval.
- Client-supplied `reviewed=true` is **never** treated as authorization (`client_reviewed_flag_trusted: false`).

## Auditability

Every proposal includes:

- Decision / proposal explanation
- Source references
- Evaluated criteria (per layer)
- Numeric inputs and comparisons
- Evidence references and limitations
- Outstanding requirements and blocked criteria
- Methodology, candidate, and engine versions

Immutable snapshot contracts:

- `pgt_classification_proposal_v1` (proposal)
- `pgt_classification_approval_v1` (approval)

Both mark `persistable_in_5b3: false`.

## Decision matrix and examples

| Artefact | Path |
|----------|------|
| Decision matrix | `docs/pgt/PGT_5B3_DECISION_MATRIX.json` |
| Worked examples (E1/E2/E4 + W5/M2) | `docs/pgt/PGT_5B3_WORKED_EXAMPLES.json` |
| Test results | `docs/pgt/PGT_5B3_TEST_RESULTS.json` |
| 5C readiness | `docs/pgt/PGT_5B3_READINESS.json` |

Generator: `carbon-credit-backend/scripts/build_pgt_5b3_artefacts.py`.

## Tests

- `tests/test_pgt_5b1_requirement_evaluation.py` — regressions
- `tests/test_pgt_5b2_contribution_safeguards.py` — regressions
- `tests/test_pgt_5b3_classification_engine.py` — classification / approval / integrity

Scenarios: successful Green proposals (E1/E2/E4), eligibility failure, threshold failure, failed DNSH, failed MSS, missing evidence, unresolved applicability, blocked methodology, alternative pathway isolation, empty requirement sets, W5/M2 no positive alignment, invalid approval attempts, audit fields.

## Readiness for PGT.5C

| Integration surface | Ready? |
|---------------------|--------|
| Local backend service contract (`ClassificationEngine` / `approve_classification_proposal`) | Yes |
| Local frontend review UI contract (proposal dimensions + approval fields) | Yes |
| E1 / E2 / E4 proposed classifications | Yes (offline, non-reportable) |
| W5 / M2 positive classification | No — incomplete |
| Persist / API / portfolio ratios | No — deferred |

Remaining blockers: W5 methodology/eligibility gaps; M2 amber discrepancy IDs; no persistence or reportable outputs until a later gated phase.
