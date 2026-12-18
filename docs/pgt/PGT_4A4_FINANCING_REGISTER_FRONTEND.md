# PGT.4A.4 — Financing register frontend and PGT integration

## Product changes

- `src/features/financing-register/` contains the list, guided creation form, five-tab facility workspace, API bindings, access rules, and exact decimal helpers.
- `src/App.tsx` and `src/components/enterprise/` mount and surface the register above Pakistan Green Taxonomy under Sustainable Finance. The register uses the existing enterprise shell and JWT client. There are no delete routes or placeholder modules.
- `src/features/pgt/DraftPage.tsx` loads authorised options from `/api/v1/pgt-taxonomy/financing-options`. Authorised editors can create a facility in a dialog without leaving the assessment. The new facility is selected and entered assessment fields are retained. `AssessmentRegister.tsx` and `AssessmentWizard.tsx` show human-readable financing labels without making historical assessments depend on the picker.
- In the canonical backend, `fastapi_app/financing_register/` provides exact decimal responses, register filtering, creation replay checks, and transaction-safe snapshot correction and allocation replacement. `scripts/pgt_local_environment.py` verifies the dedicated PostgreSQL instance and prepares its grant. Backend regression coverage lives in `tests/test_financing_register_api.py`, `tests/test_financing_register_postgres.py` and the existing PGT and financing identity tests.

## Local setup

1. Use the existing isolated `pgt_local` PostgreSQL instance at `127.0.0.1:55434`. From the canonical backend, run `python scripts/pgt_local_environment.py apply-financing`. This checks the database identity, applies missing `0035` and `0036`, and sets the isolated organisation grant and `FINANCING_REGISTER_ENABLED=1`. It does not backfill or reset existing assessments.
2. Run `python scripts/run_pgt_local_api.py` from the backend. The launcher checks the database identity and application role, ignores the repository `.env`, and binds to `127.0.0.1:8010` using the isolated environment file.
3. Use the local SPA settings `VITE_BACKEND_URL=http://127.0.0.1:8010`, `VITE_USE_JWT_AUTH=true`, `VITE_WORKSPACE_GRANT_NAV=true`, `VITE_PGT_TAXONOMY_ENABLED=1` and `VITE_FINANCING_REGISTER_ENABLED=1`. Start the SPA on `127.0.0.1:8081` and use the isolated test sign-in.

The register is planned and non-reportable. The flag and enforced access mode gate the register. A relevant PGT or PCAF grant can permit reads; writes additionally require the financing register grant and edit permission. Linked references follow their own module entitlements. Grant and membership checks on the server remain authoritative.

## Data and workflow boundaries

- The reporting-year filter selects the latest effective position in that year. Without a year filter, the register uses the latest effective position by as-of date. The page shows the server’s filtered count, not organisation-wide KPI estimates or cross-currency totals.
- Monetary values and allocation shares use decimal strings. Blank inputs represent unknown amounts and are distinct from explicit zero. Allocation totals use exact arithmetic and identify partial data; remaining values are not calculated when inputs needed for the calculation are missing.
- Snapshot corrections append a new version and leave historical positions visible. Economic allocations belong to a position and amount basis, and do not classify activities. Prior allocations are not automatically copied to a corrected position.
- Allocation replacement takes the snapshot lock before reading or deleting old lines, and the replacement and audit event are committed together.
- The guided creation flow reuses its `Idempotency-Key` for a retry of the same submitted payload. The API returns the existing facility on a verified replay (`200`, versus `201` for creation) and rejects reuse for a different payload (`409`). It also rejects replay of keys created before payload verification was available because the original payload cannot be verified. This protection is limited to facility creation; snapshots, corrections, metadata changes and allocation replacement are not advertised as replay-safe.
- Selecting a facility for PGT submits the existing `financing_instance_id`. The assessment does not select, bind, or copy any position or amounts. Explicit snapshot-to-assessment binding and any PCAF facility picker remain separate phases.

## Verification

- Applied `0035` and `0036` to the verified loopback PGT database only. Existing assessment counts were preserved during migration. The financing tables retained forced row-level security.
- Frontend tests: 542 passed across 67 files. Production Vite build passed. Full `tsc --noEmit -p tsconfig.app.json` still reports 434 diagnostics outside the changed files; no diagnostics were reported in the financing register or the changed PGT and shell files.
- Backend financing, PGT and identity regressions: 45 passed, including the disposable PostgreSQL test. The tests cover exact amounts, correction history, grants, audit attribution, and replay versus changed-payload conflict. The database test checks that concurrent inserts cannot bypass allocation caps.
- Authenticated requests against the running isolated API returned `201` for creation, `200` for exact replay, and `409` for a changed payload with the same key. They preserved a large two-decimal balance and distinguished `0.00` from null. Two concurrent allocation replacements both succeeded and left one complete set, with one audit event per write.
- With a real PostgreSQL connection and authenticated FastAPI test client, a forced audit write failure rolled back allocation replacement. With `FINANCING_REGISTER_ENABLED=0`, the register returned `403` and PGT still listed trusted legacy financing and accepted a legacy-linked draft.
- A separate isolated organisation with no PCAF grant or calculation created a registered facility and PGT draft. A viewer could read but not edit. Another organisation received `404` for that facility. An editor could read via PGT but could not edit after the financing grant was removed. The linked PGT reference was hidden when its PGT grant was removed.
- Authenticated desktop walkthrough on `http://127.0.0.1:8081` at 1440×900 and 1920×1080: created a facility without PCAF, recorded a position and economic allocations, corrected the position, verified history and linked assessments, opened a pre-existing legacy PCAF-linked assessment, and saved a draft against a new facility. In-draft facility creation returned to the picker with the new facility selected and the entered period, currency and amount basis retained. The register’s reporting-year filter was also exercised.

### Desktop screenshots

Images are local test artifacts in `%APPDATA%\Cursor\browser-screenshots`:

- Register: `pgt-e2e-register-1440x900.png`, `pgt-e2e-register-1920.png`; filtered: `pgt-e2e-register-filtered-1920.png`.
- Guided creation: `pgt-e2e-new-facility-1440x900.png`; in the PGT dialog: `pgt-e2e-picker-create-modal-1920.png`.
- Facility workspace: `pgt-e2e-detail-overview-1440x900.png`, `pgt-e2e-detail-positions-1920.png`, `pgt-e2e-detail-allocations-1440x900.png`, `pgt-e2e-detail-linked-1920.png`, `pgt-e2e-detail-history-1440x900.png`.
- PGT: `pgt-e2e-picker-1440x900.png`, `pgt-e2e-picker-modal-return-1920.png`, `pgt-e2e-saved-draft-1920.png`, `pgt-e2e-legacy-pcaf-1440x900.png`.

The local workflow is ready for the next implementation phase: explicit selection and binding of a financing snapshot to an assessment. It has not been deployed.

No PCAF calculations, UoP/SSP structures, scientific methodology, classification, banking dashboard, GHG Inventory, Noventra, or management preview are changed by this phase.
