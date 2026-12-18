# PGT.5A.1 Independent Regulatory Review Overlay

Correction specification for building `pgt-decision-rules-2025.2a-candidate.2` from candidate.1. Do not re-extract the taxonomy PDF; apply these findings.

## Package

| File | Role |
|------|------|
| `review_summary.json` | Counts, hashes, global constraints |
| `PGT_5A1_REVIEW_OVERLAY.json` | 72 rule corrections, supplemental findings, blocked IDs, pilot numeric comparisons |
| `PGT_5A1_NUMERIC_AUDIT.csv` | Tabular audit of the 72 original automatic candidates |
| `PGT_5A1_STRUCTURE_FLAGS.csv` | 250 structurally flagged records |
| `PGT_5A1_NUMERIC_TEST_VECTORS.json` | Deterministic numeric predicate vectors (alignment always `not_determined`) |

## Verified inputs

- Base candidate: `pgt-decision-rules-2025.2a-candidate.1`
- Methodology: `pgt-methodology-2025.2a` (frozen; not modified)
- Overlay: `pgt-5a1-independent-review-overlay.1`
- SHA256 values are asserted in `review_summary.json` / the overlay and by `carbon-credit-backend/scripts/build_pgt_5a1_candidate2.py`

## Constraints

- Do not set `executable` or `classification_enabled` true.
- Numeric predicate success is not taxonomy alignment, contribution class, or compliance.
- Blocked / unresolved discrepancy rules stay restricted.
- Reconstructed components preserve historical `requirement_id` lineage; do not auto-carry prior responses.
- Candidate.1 and the frozen runtime methodology remain unchanged.
