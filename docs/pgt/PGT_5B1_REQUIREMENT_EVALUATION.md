# PGT.5B.1 — Controlled Requirement Evaluation Engine

Offline, non-classifying evaluation for candidate.3 research rules and the first complete activity assessment packages.

## Freeze

| Artefact | Status |
|----------|--------|
| `PGT_5A_RULE_CANDIDATE_3.json` | Preserved (not regenerated) |
| `fastapi_app/pgt/data/methodology-2025.2a.json` | Preserved frozen runtime |
| Correction register | Metadata reconciled for **19** requirements → final candidate.3 states |

Reconciled register: `docs/pgt/PGT_5B1_CORRECTION_REGISTER_RECONCILED.json` (and updated `PGT_5A2_CORRECTION_REGISTER.json`).

## Engine

Location: `carbon-credit-backend/fastapi_app/pgt/evaluation/`

Follows the existing FastAPI PGT module layout but is **not mounted** on `/api/v1/pgt-taxonomy`. No classification endpoints, no persistence of alignment, no portfolio ratios.

| Module | Role |
|--------|------|
| `operators.py` | Decimal comparisons only (`< <= > >= =`) |
| `conditions.py` | Explicit typed conditions (never free-text as executable logic) |
| `numeric.py` | Seven allowlisted numeric pilots |
| `groups.py` | AND/OR groups + alternative pathways |
| `engine.py` | Requirement dispatcher (manual, blocked, pending, unanswered, evidence-only) |
| `pilots.py` | Allowlist + strict metric/unit/boundary contracts |

### Outcomes

Numeric: `threshold_met` | `threshold_not_met` | `insufficient_information` | `invalid_measurement_context` | `methodology_blocked`

Requirement/group: includes `group_satisfied` / `group_not_satisfied`, `pathway_selected`, `manual_judgement_required`, `pending_evidence`, `unanswered`, `evidence_insufficient_without_answer`, etc.

**Alignment is always `not_determined`.** Contribution class and compliance are refused by the result types.

PCAF-attributed emissions are rejected. Non-finite values, wrong units, and unsupported measurement boundaries are rejected.

## Seven numerical pilots

Allowlisted only:

1. M2 grey clinker net Scope 1+2 intensity `< 0.8 tCO2e/t grey clinker`
2. M2 grey cement net Scope 1+2 intensity `< 0.6 tCO2e/t grey cement`
3. M3 scrap-derived iron content `>= 90 percent` (EAF)
4. M9 insulation lambda `< 0.045 W/mK`
5. E4 lifecycle intensity `< 100 gCO2e/kWh`
6. E7 lifecycle intensity `< 100 gCO2e/kWh`
7. W5 secondary material recovery `>= 50 percent by weight`

## Activity packages

Built under `docs/pgt/activity_packages/`:

- `PGT_5B1_SHARED_DNSH_MSS.json` — generic DNSH (13) + entity MSS (20 questions), validated once, reusable
- `PGT_5B1_ACTIVITY_{E1,E2,E4,M2,W5}.json` — eligibility, green/amber/red, specific DNSH, evidence, alternatives, lineage
- `PGT_5B1_ACTIVITY_INDEX.json` — per-activity readiness summary

Fragmented criteria are joined where continuation lint applies; historical IDs are preserved. Blocked/incomplete mandatory rows are retained (not omitted to force “ready”).

### Per-activity readiness (for PGT.5B.2)

| Activity | Overall readiness |
|----------|-------------------|
| **E1** | Conditionally ready for offline manual package review (no numeric pilot) |
| **E2** | Conditionally ready for offline manual package review (no numeric pilot) |
| **E4** | Conditionally ready for offline pilot + manual package review |
| **M2** | Green partial pilot ready; amber blocked (DISC-02 mandatory retained) |
| **W5** | Conditionally ready for offline pilot + manual package review |

None are ready for production classification or alignment persistence.

## Testing

`tests/test_pgt_5b1_requirement_evaluation.py` invokes **actual evaluator functions**.

- All **78** supplied numeric/blocked vectors
- **20** integrity regressions against preserved candidate.3
- Added coverage: Decimal boundaries/precision, zero vs missing, non-finite, wrong boundary, PCAF reject, invalid applicability, AND/OR, mandatory/recommended, unanswered, blocked bypass, alternative pathways, evidence without answer

## Explicit non-actions

No production classification enablement, no new classification API routes, no alignment persistence, no portfolio ratios, no PCAF/GHG/financing/evidence/dashboard/Noventra/preview changes, no migrations, commit, push, or deploy.

## Worked examples

See `docs/pgt/PGT_5B1_WORKED_EXAMPLES.json` and `docs/pgt/PGT_5B1_TEST_RESULTS.json`.
