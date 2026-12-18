# PGT.4B — Secure evidence and document management

## Scope

Private evidence documents for the product SPA and canonical carbon-credit-backend PGT assessment workflow. Metadata-only `pgt_evidence` rows remain supported and are not treated as uploaded files. PCAF, UoP, SSP, scientific methodology, classification, banking dashboard, GHG Inventory, Noventra and the management preview are unchanged.

## Storage architecture

- Abstraction: `EvidenceStorage` in `fastapi_app/pgt/document_storage.py`.
- Local adapter: absolute private root from `PGT_EVIDENCE_LOCAL_ROOT`, outside the repository and public frontend trees. Server-generated UUID storage keys only; client paths are never trusted.
- Future adapter: private S3-compatible implementation can satisfy the same protocol. This phase does not provision AWS or contact cloud storage.
- Bytes never enter PostgreSQL. Quarantine is behavioural: `scan_status=unscanned` or `rejected` blocks normal download and evidence approval.
- Limits: `PGT_EVIDENCE_MAX_FILE_BYTES` (default 10 MiB) and `PGT_EVIDENCE_MAX_ORG_BYTES` (default 500 MiB).
- Allowed content: PDF and macro-free DOCX/XLSX validated from file bytes, with Office ZIP expansion safeguards. Executables and unsupported types are rejected. MIME sniffing and checksums are not malware scanning.

## Document metadata and linking

Migration `0038_pgt_evidence_documents.sql` adds `pgt_document` and `pgt_document_link` with organisation/counterparty scope, SHA-256, storage key, category, issue/expiry/reporting period, uploader, scan status, review status, version and supersession. One authorised document may link to multiple screening, DNSH or MSS requirements. Historical revision snapshots store document id, version and checksum; reviewed evidence is not silently replaced. Soft-unlink only; hard deletes are rejected by triggers.

## Upload security and review

- Uploads insert as `unscanned` / `pending`, then record a scan transition to `clean` or `rejected` when ClamAV is configured (`PGT_EVIDENCE_CLAMD_SOCKET` or `PGT_EVIDENCE_CLAMD_PORT`).
- Without ClamAV, documents remain `unscanned`, cannot be downloaded through the normal endpoint, and cannot be evidence-reviewed until cleared.
- Review states: pending, reviewed, rejected, superseded; expired is derived for display when dates require it. Scan status stays separate from review status.
- Preparer/approver separation: the uploader cannot review their own document; review requires `membership_can_approve`. Uploading or reviewing evidence does not mark a taxonomy criterion compliant. Missing expiry does not imply current validity (`validity=not_confirmed`).
- Authenticated audit events cover upload, scan, link, unlink, review, rejection and version replacement. Failed DB commits roll back and remove the private blob when the write did not commit.

## API and frontend

- Routes under `/api/v1/pgt-taxonomy/documents` and `/assessments/{id}/document-links` (list, upload, download, history, scan retry, review, link, unlink).
- Product SPA: Evidence & Review step uses `EvidenceDocumentRegister`; screening, DNSH and MSS questions use `RequirementEvidence` with attach/reuse of authorised documents. Upload supports drag-and-drop and progress. No new global navigation module.

## Local verification

- Isolated cluster only: `127.0.0.1:55434` / `pgt_local`. Apply with `python scripts/pgt_local_environment.py apply-evidence-documents` after verifying the data directory. Existing assessment, activity, revision, audit and metadata-evidence row counts are preserved. Private bytes use `%LOCALAPPDATA%\pgt-isolated-postgres\evidence`.
- `python scripts/run_pgt_local_api.py` loads `PGT_EVIDENCE_*` from the isolated `api.env`. Optional loopback ClamAV stand-in: `python scripts/_pgt_local_clamd_stub.py`, then restart the API.
- `python -m scripts.verify_pgt_0038_local_api` exercised clean upload/download, executable and path-style rejection, multi-requirement linking, anonymous download denial, foreign counterparty denial, and preparer/approver review separation on the isolated stack.
- Unit coverage: `tests/test_pgt_document_storage.py`, `tests/test_pgt_document_upload_flow.py`. SPA: `src/features/pgt/documents.test.tsx`.
- Verification results for this phase: migration `0038` applied only to isolated `pgt_local` with unchanged prior PGT row counts; document unit tests passed; PGT taxonomy tests passed; SPA `src/features/pgt` 23 tests and full frontend suite 555 tests passed; production Vite build succeeded.
- Authenticated browser walkthrough on the product SPA (not the management preview) confirmed Document register, upload dialog with drag-and-drop, requirement linking, legacy metadata-only compatibility, and MSS inline attach/unlink for linked documents.

### Screenshots

Local browser captures in `%APPDATA%\Cursor\browser-screenshots`:

- `pgt-4b-evidence-register.png` — Evidence & Review document register with scan and review badges.
- `pgt-4b-upload-dialog.png` — private upload dialog with drag-and-drop and category/dates.
- `pgt-4b-link-dialog.png` — link document to an MSS requirement.
- `pgt-4b-linked-and-legacy.png` — successful link notice with register entries.
- `pgt-4b-mss-attach-evidence.png` — MSS question with linked `certificate.pdf` and Attach evidence control.

## Remaining production security requirements

Observed deploy posture today is a single-host EC2 API with EC2 Postgres and no configured S3, EFS, or shared volume for app bytes. The private local evidence root fits that trust model; multi-host API replicas need a private object-store adapter before evidence can be shared across hosts.

- Deploy private object storage (S3 or equivalent) with encryption at rest, no public ACLs, bucket policies denying anonymous access, and least-privilege IAM for the API role only.
- Run ClamAV (or equivalent) with current signatures, stream size and decompression limits aligned to upload caps; treat scanner outages as `unscanned`, never as clean.
- Harden host ACLs on any local fallback root; keep it off web roots and source checkouts.
- Enforce org quotas and retention in operations; provide private reconciliation for unreferenced blobs after failed commits that could not be removed.
- TLS termination, WAF/rate limits on upload endpoints, and monitoring/alerting on rejected scans and cross-tenant denials.
- Production malware policy must not treat content-type checks or SHA-256 as scanning.

Nothing in this phase was committed, pushed or deployed. Migrations were applied only to the verified isolated local database.
