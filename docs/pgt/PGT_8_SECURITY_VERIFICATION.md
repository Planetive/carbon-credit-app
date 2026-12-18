# PGT.8 — Security verification

Isolated local verification only (`pgt_local` / API `127.0.0.1:8010`). No production credentials, no shared migrations, no official classification enablement.

## AuthZ matrix (summary)

| Surface | Unauthenticated | Cross-org | Viewer | Editor | Approver |
|---------|-----------------|-----------|--------|--------|----------|
| Portfolio / reports / exports | 403 | Denied by org context + RLS | Allowed (view) | — | — |
| Financing register read | 403 | Denied | FR view grant path | — | — |
| Financing register write | 403 | Denied | Denied | FR edit grant | — |
| Historical PCAF discovery/link | 403 | Denied | Needs **identity** (PCAF or PGT), not FR-only | Link needs FR edit + identity | Discovery OK if entitled |
| Evidence upload | 403 | Denied | Denied | Edit | — |
| Evidence download | 403 | Denied | View; **clean only** | — | — |
| Document review | 403 | Denied | Denied | Denied | Approve; **uploader ≠ reviewer** |
| Classification evaluate/submit | 404 if flag off | Denied | Denied | Edit | — |
| Classification decide | 404 if flag off | Denied | Denied | Denied | Approve; **preparer ≠ approver** |

Live checks (this phase): unauthorized portfolio / historical discovery / documents → **403**; entitled discovery → **200**; catalogue `classification_enabled: false`, `classification_local_pilot_enabled: true`.

## Feature-flag hard stops

- `PGT_TAXONOMY_ENABLED`, `FINANCING_REGISTER_ENABLED`, `PGT_CLASSIFICATION_ENABLED` gate modules.
- Migration 0039 CHECKs force `reportable = false` and `official = false`.
- API/portfolio/reporting payloads force local-pilot labelling; cannot accidentally export “official” results via flag alone.

## Evidence controls verified / residual risk

| Control | Status |
|---------|--------|
| Format allowlist PDF/DOCX/XLSX + macro/OLE/external-rel rejection | Covered by unit tests |
| Per-file / per-org quotas | Configured via env |
| ClamAV unavailable → `unscanned` (never clean) | Unit-tested |
| Download blocked unless clean | Enforced in documents service |
| Real production clamd | **Not available on host** — blocker |
| Private encrypted S3 adapter | Implemented behind env; **not live-tested** — blocker |
| Orphan blob dry-run (local) | `scripts/pgt_8_orphan_evidence_reconcile.py` → 0 orphans on isolated root |

## Export confidentiality & injection

- Evidence register in exports is metadata-only / confidential.
- Spreadsheet formula injection: free-text cells prefixed when starting with `= + - @` / tab / CR / LF (`_excel_safe_text`).
- High-precision money written as text beyond 15 significant digits.

## Historical PCAF

- Discovery requires financing-identity entitlement.
- Confirm gate required; `initial_snapshot` rejected; amounts stay null; PCAF rows preserved (PGT.4A.5 tests + live link).

## Concurrent / stale / forged reviewer paths

Covered primarily by existing unit/integration suites (binding races, self-approval 409, stale proposals, eligibility reviewer flag requires approve). Live SoD smoke: preparer + approver logins succeed; decide path remains approve-gated.

## Residual security risks

1. Export auth uses **view**, not a dedicated `can_export` permission.
2. No dedicated ClamAV / evidence health probe on `/health`.
3. Synthetic fixture provenance is a data tag, not an IAM control — production must forbid seed scripts.
4. S3 path unproven against a real private endpoint in this phase.
