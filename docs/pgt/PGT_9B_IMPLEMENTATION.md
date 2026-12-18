# PGT.9B — Implementation

## Runtime package

| Item | Value |
|------|-------|
| Version | `pgt-evaluation-package-2025.2a.3` |
| Supersedes | `2025.2a.2` (preserved on disk) |
| Builder | `scripts/build_pgt_9b_activity_packages.py` |
| PDF cross-check | `PGT 2025.pdf` |

Added activities: **B2, B3, E8, W3, W4**. Prior 9A/5C packages rebuilt into the same immutable directory with candidate scoring-flag alignment.

## Engine / assessment changes (reuse, not per-activity classifiers)

| Change | Purpose |
|--------|---------|
| `local_numeric.py` | E11 ≤3 tCO₂e/t H₂ mandatory numeric without expanding frozen pilot allowlist |
| `engine.py` | Local numeric gate; provisional-not-allowlisted may use reviewed qualitative |
| `eligibility.py` | E10 parent activity linkage + evidence |
| `contribution.py` | Branch `logic` from package; pathway `valid_until` windows |
| `dnsh.py` | Reviewed conditional N/A (E12 energy label) satisfies layer |
| `classification_service.py` | Period end + E10 parse; overlay local numeric measurement |

## Allowlists

`PRIORITY_CLASSIFIABLE` / `SUPPORTED_ACTIVITY_CODES` / frontend `PRIORITY_CODES` / portfolio `PRIORITY` → **15** classifiable local-pilot codes. M2/W5 remain incomplete.

## Frontend

- `ActivitySourceHint` — B2/B3/E8/W3/W4 + strengthened E10/E11/E12 copy  
- `ActivityMeasurementForm` — E11 mandatory profile (E4 retained)  
- Wizard unchanged structurally  

## Live verification

- API walkthrough: `scripts/pgt_9b_local_walkthrough.py` → `docs/pgt/PGT_9B_WALKTHROUGH_API.json`  
- Screenshots: `docs/pgt/screenshots/9b/`  
- Unit/integration: `tests/test_pgt_9b_activity_coverage.py`

## Unchanged

Noventra, PCAF, GHG Inventory, Banking Dashboard; no production SQL / commits / official classification.
