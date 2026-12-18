# PGT.9A — Implementation notes

## Runtime package

| Item | Value |
|------|-------|
| Package version | `pgt-evaluation-package-2025.2a.2` |
| Supersedes | `pgt-evaluation-package-2025.2a.1` |
| Candidate | `pgt-decision-rules-2025.2a-candidate.3` |
| Methodology | `pgt-methodology-2025.2a` |
| Classification default | **disabled** (`classification_enabled` / `executable` remain false) |
| Builder | `carbon-credit-backend/scripts/build_pgt_9a_activity_packages.py` |

Retained packages: E1, E2, E4, M2, W5. Added: E10, E11, E12, T2, T8, M7, W2.

Docs copies under `docs/pgt/activity_packages/`; immutable runtime under  
`fastapi_app/pgt/evaluation/runtime_packages/pgt-evaluation-package-2025.2a.2/`.

## Engine reuse (no per-activity classifier)

- `RequirementEvaluationEngine` + `ActivityAssessmentEngine` + `ClassificationEngine` unchanged in architecture.
- Scoring still uses candidate.3 `evaluation_mode`.
- Reviewed qualitative answers (`reviewed_qualitative_met`) and boolean exclusions reused.
- E11 measurement profile added beside E4 for lifecycle intensity disclosure (wizard); automatic numeric pilot not claimed unless allowlisted.

### Scoring-flag alignment (9A)

Fragment reconstruction may join truncated DNSH/green text onto a structural parent and flip `counts_as_question`. That made the package disagree with the engine (candidate still `structural_parent_or_fragment` → `not_independently_scored`).

Builder post-step `_align_scoring_flags_with_candidate`:

1. Restore `evaluation_mode` and `counts_as_question` from candidate.3.
2. Clear `absorbed_into` on absorbed continuations that candidate marks as questions, so they remain independently scorable.
3. Keep joined display text for bank-facing wording.

This does **not** invent criteria; it prevents structural parents from being treated as answered questions.

## Allowlist expansion

Only after package readiness and green-path verification:

| Module | Change |
|--------|--------|
| `packages.py` | `SUPPORTED_ACTIVITY_CODES` + `PACKAGE_VERSION` → `2025.2a.2` |
| `classification.py` | `PRIORITY_CLASSIFIABLE` includes the seven |
| `portfolio.py` | `PRIORITY` set includes the seven |
| Frontend `ClassificationPanel` | Priority codes set includes the seven |
| `INCOMPLETE_ACTIVITIES` | Still `{W5, M2}` — not positively classifiable |

Historical assessments / prior package `2025.2a.1` files remain on disk; new evaluations load `2025.2a.2`.

## Frontend (wizard reuse — no redesign)

| Component | Role |
|-----------|------|
| `ActivitySourceHint` | Printed pages, green pathway summary, evidence hints for E1–E4 + 9A codes |
| `ActivityMeasurementForm` | Profiles for E4 and E11 (units / boundary / period) |
| `AssessmentWizard` | Existing six steps; injects hint + measurement when applicable |
| `ClassificationPanel` | Local-pilot classification UI for priority codes |

Bank-facing copy emphasizes Local Pilot — Not Reportable.

## What was not changed

- Noventra, PCAF calculators, GHG Inventory, Banking Dashboard, management preview
- Production / shared database SQL
- Official classification enablement
- Commits, pushes, deployments

## Tests

- `tests/test_pgt_9a_activity_coverage.py` — package presence, green success ×7, incomplete safeguards, eligibility gate, W5/M2 blocked
- Regression: PGT 5B.1–5C, 6, 6.1, 7, 8.1 isolated guards (see `PGT_9A_TEST_RESULTS.json`)
