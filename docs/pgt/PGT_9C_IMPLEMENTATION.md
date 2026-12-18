# PGT.9C — Implementation

## Runtime package

| Item | Value |
|------|-------|
| Version | `pgt-evaluation-package-2025.2a.4` |
| Supersedes | `2025.2a.3` (preserved on disk) |
| Builder | `scripts/build_pgt_9c_activity_packages.py` |
| Criterion matrix | `scripts/build_pgt_9c_criterion_matrix.py` → `docs/pgt/PGT_9_FINAL_CRITERION_VALIDATION_MATRIX.csv` |
| PDF cross-check | `PGT 2025.pdf` |

Added activities: **B1, E5, T1, M6, M8**. Prior 9A/9B packages rebuilt into the same immutable directory with PDF methodology overlays (blocked incomplete sentences, pathway_groups, local_numeric).

## Engine / assessment changes (reuse, not per-activity classifiers)

| Change | Purpose |
|--------|---------|
| `local_numeric.py` | E11 ≤3; **E5 &lt;100 gCO₂e/kWh**; **B3 GWP ≤675** — qualitative cannot bypass |
| `contribution.py` | Branch `logic`; **pathway_groups** OR; blocked alternatives ignored when another path succeeds |
| `activity_assessment.py` | Inject package `evaluation_mode=blocked` overlays |
| `classification.py` | Demonstrated OR path not defeated by unused blocked siblings; AND-blocked green → `methodology_blocked` |
| `packages.py` | `PACKAGE_VERSION=2025.2a.4`; 20 classifiable + M2/W5 supported incomplete |

## Allowlists

`PRIORITY_CLASSIFIABLE` / `SUPPORTED_ACTIVITY_CODES` → **20** classifiable local-pilot codes. M2/W5 remain incomplete.

## Tests

| File | Role |
|------|-------|
| `tests/test_pgt_9c_activity_coverage.py` | Manifest 2a.4; green B1/E5/T1/M6/M8/B2; W3 amber / W3 green blocked; W4 green / W4 amber blocked; E8 non-1b; M7 non-M9; E5 numeric; B3 GWP; M2/W5 incomplete |
| `tests/test_pgt_9b_activity_coverage.py` | Updated for 2a.4 (W3 green / W4 amber expectations; B2 pathway_groups) |
| Regression | 9A + 5B2/5B3/5C evaluation suites — **116 passed** after OR-sibling approval fix |

## Live verification

| Item | Result |
|------|--------|
| API walkthrough | `scripts/pgt_9c_local_walkthrough.py` → `PGT_9C_WALKTHROUGH_API.json` — **9/9** evaluate+approve on `2025.2a.4` |
| Approval fix | Demonstrated Green/Amber pathways approvable despite unused blocked sibling alternatives / other-branch blockers |
| Criterion matrix | `PGT_9_FINAL_CRITERION_VALIDATION_MATRIX.csv` |

## Docs

- `PGT_9C_METHODOLOGY_VALIDATION.md`
- `PGT_9C_IMPLEMENTATION.md` (this file)
- `PGT_9C_METHODOLOGY_BLOCKERS.md`
- `PGT_9C_TEST_RESULTS.json`
- Updated `PGT_9_ACTIVITY_COVERAGE.json`, `PGT_9_ACTIVITY_EXPANSION_ROADMAP.md`
- DISC entries appended to `docs/PGT_METHODOLOGY_DISCREPANCY_REGISTER.md`

## Unchanged

Noventra, PCAF, GHG Inventory, Banking Dashboard; no production SQL / commits / official classification.
