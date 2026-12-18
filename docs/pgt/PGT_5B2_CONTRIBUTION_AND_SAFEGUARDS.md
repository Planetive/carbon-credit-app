# PGT.5B.2 — Contribution and Safeguards Evaluation

Offline extension of the PGT.5B.1 requirement engine. Final taxonomy **alignment remains `not_determined`**.

## Scope

| In scope | Out of scope |
|----------|----------------|
| Pathway-level Green / Amber contribution | Production classification |
| Exclusion (Red) findings | Alignment persistence |
| Generic + specific DNSH | Portfolio ratios |
| Entity-level MSS + reuse rules | New public API routes |
| Combined activity result objects | Changes to PCAF / GHG / financing / evidence / dashboard |

Candidate.3 and frozen `pgt-methodology-2025.2a` are preserved.

## Activity package validation

Existing packages reused (priority E1 → E2 → E4 → W5 → M2):

- `docs/pgt/activity_packages/PGT_5B1_ACTIVITY_{E1,E2,E4,M2,W5}.json`
- `docs/pgt/activity_packages/PGT_5B1_SHARED_DNSH_MSS.json`

Validation checks mandatory coverage and retains blocked criteria (M2 amber DISC-02). Incomplete or blocked rows are never omitted to force readiness.

## Engine extensions

Under `fastapi_app/pgt/evaluation/`:

| Module | Role |
|--------|------|
| `contribution.py` | Eligibility, Green/Amber contribution, exclusion |
| `dnsh.py` | Generic and specific DNSH (no duplicate IDs) |
| `mss.py` | MSS evaluation + counterparty/period/methodology reuse gates |
| `activity_assessment.py` | Combined structured activity result |
| `packages.py` | Offline package loader / coverage checks |
| `numeric.py` | Strict measurement context (no permissive defaults) |

### Contribution rules

- Green and Amber are evaluated separately.
- AND / OR / alternative pathways supported; a failed alternative does not invalidate a satisfied alternative.
- Recommended failures do not defeat mandatory demonstration.
- Justified non-applicability is explicit.
- Unanswered, blocked, and insufficient-information states keep the branch **undetermined**.
- Red is **not** inferred from missing Green information or Green failure alone.

### DNSH / MSS

- Generic and activity-specific DNSH are separate layers.
- One mandatory failed safeguard → `safeguards_failed`.
- Missing / unresolved interpretation → `safeguards_undetermined`.
- MSS never auto-passes from document upload or document-review status alone.
- Reuse requires matching counterparty, methodology version, valid period coverage, and reviewed evidence context.

### Combined result

Includes eligibility, Green, Amber, exclusion, generic DNSH, specific DNSH, MSS, outstanding requirements, blocked criteria, evidence limitations, source references, and a human-readable explanation. **`alignment = not_determined`**.

## Measurement integrity

Every quantitative pilot requires explicit:

- `context_confirmed`
- `reporting_period_matched` (including both M2 clinker and cement)
- `measurement_boundary`
- `uses_pcaf_attributed_emissions` (must be false; PCAF attributed excluded)
- applicability flags

`context_confirmed` alone does **not** imply reporting-period match. Historical 5A1 vectors are replayed only via explicit `enrich_legacy_5a1_vector_inputs` in tests — not via engine defaults.

## Tests

- `tests/test_pgt_5b1_requirement_evaluation.py` — regressions
- `tests/test_pgt_5b2_contribution_safeguards.py` — contribution / DNSH / MSS / combined scenarios

Scenarios include: full demonstration, failed mandatory DNSH, failed MSS, missing evidence, unanswered mandatory, alternative pathway, incorrect boundary, unsupported activity, unresolved discrepancy, recommended not satisfied, invalid/expired MSS reuse, blocked criteria preventing inappropriate determinations.

## Worked assessments and readiness

| Artefact | Path |
|----------|------|
| Worked assessments | `docs/pgt/PGT_5B2_WORKED_ASSESSMENTS.json` |
| Readiness index | `docs/pgt/PGT_5B2_READINESS.json` |
| Test results | `docs/pgt/PGT_5B2_TEST_RESULTS.json` |

### Per-activity readiness for PGT.5B.3

| Activity | Readiness |
|----------|-----------|
| **E1** | Conditionally ready for offline 5B.3 alignment **design** |
| **E2** | Conditionally ready for offline 5B.3 alignment **design** |
| **E4** | Conditionally ready (with numeric pilot) for offline 5B.3 design |
| **W5** | Conditionally ready (with numeric pilot) for offline 5B.3 design |
| **M2** | **Not ready** — amber mandatory discrepancy remains blocked |

### Remaining methodology blockers

1. M2 amber blocked mandatory criteria (`PGT-DISC-02`) must stay in scope.
2. No activity is approved for production alignment persistence in this phase.
3. Broader catalogue beyond the five packages is not validated for 5B.3.

## Explicit non-actions

No production classification, alignment persistence, portfolio ratios, new public API routes, migrations, commit, push, or deploy. Unrelated modules untouched.
