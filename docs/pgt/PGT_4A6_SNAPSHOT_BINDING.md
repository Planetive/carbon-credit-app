# PGT.4A.6 — Explicit financing position binding

## Assessment workflow

The PGT Borrower & Financing step distinguishes the workspace reporting year from the assessment reporting year. For a registered facility, it lists only effective positions matching the assessment year, start date, end date and currency. No default is selected. An editor can explicitly bind, replace or clear a position. Users with financing-register write access can open the existing position form in a new tab with the assessment period prefilled, then refresh the picker without losing entered information.

Existing and legacy PCAF-backed assessments remain readable and can stay unbound. Reporting terms of a saved assessment remain fixed, as before. The saved position shows only the amount mapped to the assessment basis; the picker shows both outstanding and committed amounts for candidates. This phase does not link historical PCAF calculations to new facilities.

## Financial integrity

- Outstanding financing maps to `outstanding_amount`; committed financing maps to `committed_amount`. Facilitated and Other remain unbound. No amount is substituted from disbursed or taxonomy assessment balances, PCAF results, or credit-risk exposure.
- Monetary amounts are PostgreSQL `numeric(20,2)`, Python `Decimal`, and JSON strings. A selected position with a null amount is incomplete; `0.00` is a valid verified amount. Only `verified` is financially complete. This does not mark the assessment aligned or approved.
- Assessment revisions capture the facility/position, mapped amount, as-of date, basis, currency, and assessment terms. Revisions are immutable. If the register subsequently supersedes a position, the current assessment reports `superseded` and historical reads expose a separate review flag without changing the saved revision or amount. Only an explicit replacement restores a verified context.
- With a known bound amount, each activity reserves the larger of its explicit amount and its declared share of the bound amount when both are given. The sum cannot exceed the bound amount. This comparison does not populate any empty amount or alter allocations. Shares are separately capped at 100%; a replacement with an insufficient cap is rejected. An unbound or unknown amount is not treated as zero. Financing Register economic allocations are independent.
- Assessment updates and activity writes serialize on the assessment row; new selections lock the candidate against concurrent correction. The database enforces tenant, facility, borrower, financing identity and matching terms independently of the picker. Selection changes, revisions and authenticated audit events are written in one transaction.

## API

- `GET /api/v1/pgt-taxonomy/financing-positions` takes `counterparty_id`, `financing_instance_id`, `reporting_year`, `period_start`, `period_end`, `currency` and `amount_basis`. It returns effective matches and the outstanding and committed amounts. A legacy or unauthorised facility does not return position data.
- Assessment creation accepts optional `financing_snapshot_id`. `PATCH /api/v1/pgt-taxonomy/assessments/{id}/financing-position` requires `expected_lock_version` and accepts a position UUID or explicit null to clear. It requires existing PGT edit permission. No financing-register write grant is needed to bind a position.
- Assessment detail returns `financing_context`, with status `verified`, `unbound`, `missing_amount`, `unsupported_basis` or `superseded`. `GET /api/v1/pgt-taxonomy/assessments/{id}/revisions` preserves the original context and adds `financing_position_needs_review` per revision. `GET /api/v1/pgt-taxonomy/assessments/{id}/financing-position/history` returns authenticated selection, replacement and clear events to authorised PGT readers.
- New selections require the Financing Register feature to be enabled. Existing saved contexts and legacy drafts remain readable without that flag. Existing PGT evidence workflow and PCAF behaviour are unchanged.

## Files and local verification

- Canonical backend: `db/migrations/0037_pgt_financing_snapshot_binding.sql` and its rollback; `fastapi_app/pgt/{financing,models,router,service}.py`; PGT financing API and PostgreSQL tests; `scripts/pgt_local_environment.py` and `scripts/verify_pgt_0037_local_api.py`.
- Product SPA: `src/features/pgt/{DraftPage,AssessmentWizard,WizardFrame,FinancingPositionPicker,SavedFinancingPosition}.tsx`, `api.ts`, `types.ts`, `financingPositions.ts`, `useFinancingPositions.ts` and picker tests; `src/features/financing-register/FacilityDetailPage.tsx` for the add-position deep link.
- In the canonical backend, `python scripts/pgt_local_environment.py apply-position-binding` verifies the PostgreSQL data directory, database, loopback interface and port before applying the migration. `0037` was applied only to `pgt_local` at `127.0.0.1:55434`; assessment, activity, revision and audit counts were preserved. `python -m scripts.verify_pgt_0037_local_api` exercises the running local API using the isolated sign-in.
- The authenticated API walkthrough passed explicit non-latest binding, exact decimal and null/zero handling, competing activity writes, cap enforcement, supersession, explicit replacement, historical revision review and audit actor attribution.
- Disposable PostgreSQL applied `0034`–`0037`, rejected a direct cross-tenant read and a currency mismatch, blocked a revision update, and accepted only one of two concurrent competing allocations (one expressed as share, one as amount). Rolling back `0037` removed the active binding columns and preserved the assessment data, saved revision, activity and financing position. A rollback does not reconstruct the active binding from that historical evidence.
- The browser walkthrough selected the September position even though December was available, saved the assessment, and corrected the selected position in the register. PGT retained PKR 120,000.25 and showed the supersession warning until the user linked a replacement. The replacement balance of PKR 118,500.25 persisted after reopening, and was checked at 1440×900 and 1920×1080. A pre-existing PCAF-linked draft and its two activities remained accessible.
- Verification results: 549 frontend tests, 57 backend tests, and the production Vite build passed. Full TypeScript checking returned the same count of 434 diagnostics as PGT.4A.4, with none in the changed files.

### Screenshots

Local browser captures in `%APPDATA%\Cursor\browser-screenshots`:

- `pgt-4a6-picker-no-default.png` — two matching positions and no default selection.
- `pgt-4a6-picker-september-selected.png` and `pgt-4a6-bound-september.png` — explicit selection and saved context.
- `pgt-4a6-register-correction.png` and `pgt-4a6-superseded-historical.png` — register correction and retained historical amount.
- `pgt-4a6-replacement-1440x900.png` and `pgt-4a6-replacement-verified.png` — saved replacement at both desktop sizes.
- `pgt-4a6-legacy-pcaf.png` and `pgt-4a6-legacy-pcaf-activities.png` — unchanged legacy access.

No PCAF calculator, formulas, UoP, SSP, scientific methodology, classification, or portfolio ratios changed. Nothing was committed, pushed, or deployed.
