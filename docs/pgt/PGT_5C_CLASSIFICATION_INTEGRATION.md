# PGT.5C — Local Classification Integration

Integrates the PGT.5B.3 classification engine into the existing Rethink Carbon PGT workflow for an **isolated local environment only**. Proposed results are labelled **Local Pilot — Not Reportable**.

## Scope

| In scope | Out of scope |
|----------|----------------|
| E1 / E2 / E4 local-pilot evaluate → submit → approve/return | Production / shared DB migrations |
| Immutable evaluation package at runtime | Official or reportable classification |
| Feature flags (default off) | Portfolio ratios |
| Evidence & Review UI enhancements | New sidebar module / dashboard redesign |
| Tenant-isolated proposal/approval snapshots on `pgt_local:55434` | PCAF / GHG / Noventra / banking dashboard changes |

Candidate.3 and frozen `pgt-methodology-2025.2a` are unchanged. Editable research docs under `docs/pgt/activity_packages/` are **not** loaded at runtime.

## Runtime architecture

### Immutable evaluation package

`fastapi_app/pgt/evaluation/runtime_packages/pgt-evaluation-package-2025.2a.1/`

- Shared DNSH/MSS + E1/E2/E4/M2/W5 activity packages
- `PACKAGE_MANIFEST.json` with package version, candidate/methodology pins, file hashes
- `packages.py` loads only this directory

### Feature flags (default off)

| Layer | Flag | Default |
|-------|------|---------|
| Backend | `PGT_CLASSIFICATION_ENABLED=1` | off (local `api.env` may enable for isolated testing) |
| Frontend | `VITE_PGT_CLASSIFICATION_ENABLED=1` | off |
| Catalogue | `classification_local_pilot_enabled` | mirrors backend flag; `classification_enabled` remains `false` |

Organization-level `pgt_taxonomy` permissions (`view` / `edit` / `approve`) remain required. Legacy orgs stay excluded.

## Backend integration

Prefix: `/api/v1/pgt-taxonomy`

| Method | Path | Action |
|--------|------|--------|
| POST | `/assessments/{id}/revisions/{rid}/activities/{aid}/classification/evaluate` | edit |
| GET | `/assessments/{id}/classification/proposals/{pid}` | view |
| GET | `/assessments/{id}/classification/history` | view |
| POST | `/assessments/{id}/classification/proposals/{pid}/submit` | edit |
| POST | `/assessments/{id}/classification/proposals/{pid}/decide` | approve |

Inputs are derived server-side from the saved revision snapshot (responses, MSS, DNSH, evidence/document links, financing context). Client-supplied `proposed_outcome`, `reviewed=true`, and classification labels are ignored as authorization.

Typed measurement inputs for quantitative pilots use linked document period coverage; otherwise measurement context stays incomplete (`insufficient_information`).

W5 / M2 / unsupported activities cannot receive persisted positive `green_aligned` / `amber_aligned` outcomes.

## Database (isolated only)

Migration: `db/migrations/0039_pgt_classification_local_pilot.sql`

Applied only to `127.0.0.1:55434/pgt_local` via `scripts/pgt_local_environment.py apply-classification`.

Tables:

- `pgt_classification_proposal` — immutable snapshot body; workflow status updates; `reportable=false`, `official=false`
- `pgt_classification_approval` — immutable approve/return records; self-approval forbidden at DB layer

`pgt_assessment.classification_current_proposal_id` soft pointer. New revisions mark open proposals for older revisions as `superseded_stale` without deleting history. Tenant FORCE RLS + audit events.

## Targeted evaluation improvements (from 5B.3 review)

- Outstanding lists include unanswered generic DNSH and MSS IDs
- Evidence limitations populated for missing/pending evidence
- Failed safeguards carry individual requirement explanations
- Criterion-level evidence/source traceability in proposal audit snapshots
- Positive proposals still require independently confirmed mandatory coverage

## Frontend

Six-step wizard preserved. **Evidence & Review (step 6)** adds `ClassificationPanel`:

- Evaluate Assessment
- Eligibility / Green / Amber / DNSH / MSS / proposed outcome
- Outstanding requirements, evidence limitations, source references
- Submit for Review
- Approver approve / return-for-revision (no self-approval)
- Classification history + stale-result notices
- Persistent **Local Pilot — Not Reportable** labelling

Unsupported / incomplete activities remain selectable for data collection without unsupported positive classification.

## Reviewer controls

- Preparer/approver separation (existing org permissions)
- Rejects self-approval, stale proposals, cross-org access, unauthorized users, methodology discrepancy overrides
- Approval never sets `reportable` or `official`

## Verification artefacts

| Artefact | Path |
|----------|------|
| This doc | `docs/pgt/PGT_5C_CLASSIFICATION_INTEGRATION.md` |
| Test results | `docs/pgt/PGT_5C_TEST_RESULTS.json` |
| Readiness | `docs/pgt/PGT_5C_READINESS.json` |
| Screenshots | `docs/pgt/screenshots/5c/` |

Authenticated local walkthrough (E1 incomplete assessment): Evidence & Review shows **Local Pilot — Not Reportable**, Evaluate Assessment, dimension results, outstanding generic DNSH/MSS IDs, evidence limitations, Submit for Review, and classification history. M2 API evaluate returns `undetermined` (no positive alignment).

## Remaining blockers

Addressed in **PGT.5C.1** (`docs/pgt/PGT_5C1_CLASSIFICATION_INTEGRATION.md`): explicit eligibility fields, E4 measurement context (period alone insufficient), E1/E2/E4 green + reviewer approval walkthroughs, and integrity checks.

Still out of scope:

- W5 / M2 remain incomplete (no positive local-pilot classification)
- Persistence is local-pilot only; no production classification or portfolio ratios
- Feature flags must stay off outside the isolated local stack
