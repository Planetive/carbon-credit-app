# PGT.4A.5 — Historical PCAF and Financing Register Integration

Controlled, explicit linking of existing PCAF `financing_instance_id` values into the Financing Register so verified facility identities can be reused in PGT assessments. PCAF and Financing Register methodologies remain independent.

## Scope

| In scope | Out of scope |
|----------|--------------|
| Read-only discovery of PCAF identities vs register facilities | Automatic historical backfill |
| Explicit confirm-before-link facility creation | Copying PCAF attribution / risk / debt into outstanding |
| Audit of every confirmed historical link | Shared/production migrations or classification changes |
| Provenance-based synthetic fixture exclusion | Amount-magnitude auto-exclusion of legitimate large positions |
| Excel export text preservation beyond 15 significant digits | Changes to PCAF questionnaire, calculators, or counterparty workflows |

Isolated stack only: `pgt_local` @ `127.0.0.1:55434`, API `127.0.0.1:8010`, SPA `127.0.0.1:8081`.

## Identity model

- Shared text identity: Financing Register `instance_key` ≡ PCAF `inputs.financing_instance_id`.
- No dedicated link table and no automatic assignment of missing identifiers.
- Confirmed link creates a facility with `reuse_financing_instance_id` and **null** position amounts.
- Dated financing positions are recorded separately after the facility exists.
- PCAF calculation rows are never rewritten.

## Discovery service

`GET /api/v1/financing-facilities/historical-pcaf/discovery`

Classifies organisation PCAF financing identities into:

| Bucket | Meaning |
|--------|---------|
| `already_linked` | Facility already owns the instance key for the same counterparty |
| `unlinked_linkable` | Unambiguous PCAF key with a single counterparty and no facility |
| `duplicate_or_ambiguous` | Same key appears on more than one counterparty |
| `counterparty_conflicts` | Facility owns the key for a different counterparty |
| `missing_identifiers` | PCAF row has no `financing_instance_id` (or no counterparty) |

Dated PCAF information is surfaced as labelled methodology hints only (`pcaf_financed_emissions`, `pcaf_attribution_factor`, optional opaque `pcaf_input_*`). These values must never be treated as facility outstanding, committed, or disbursed amounts.

## Confirmed linking

`POST /api/v1/financing-facilities/historical-pcaf/link`

Requires:

- `confirm_historical_link: true`
- Explicit `currency` (never inferred from PCAF)
- Trusted unlinked candidate for the requested counterparty

Rejects:

- Missing confirmation (`422`)
- `initial_snapshot` on this path (`422`) — amounts stay null
- Ambiguous keys, counterparty conflicts, already-linked keys (`422` / `409`)
- Cross-organisation visibility (tenant isolation)

On success, audit action `facility.historical_pcaf_linked` is recorded with instance key, counterparty, PCAF row count, reporting years, and `amounts_inferred: false`.

## UI

Financing Register → **Historical PCAF linking** (`/financing-register/historical-pcaf`):

- Summary counts for each discovery bucket
- Review + explicit confirmation checkbox before facility creation
- Blocked identities listed read-only
- Already-linked facilities openable in the register

PCAF questionnaire, calculators, and counterparty screens are unchanged.

## Integrity extras (with this phase)

### Synthetic / test provenance (replaces amount threshold)

Portfolio filters exclude fixtures by explicit provenance, not magnitude:

- Purpose tag `[synthetic-test-fixture]`
- Reference prefixes `SYNTHETIC-TEST-`, `TEST-EXTREME-`, `SMOKE-PRECISION-`

A legitimate financing amount above PKR 1 trillion is **not** auto-excluded. Deprecated query alias `exclude_extreme_amounts` maps to the provenance filter for compatibility.

### Excel financial precision

Portfolio / assessment Excel money cells with more than 15 significant digits are written as exact decimal **text** (`@` format) so openpyxl / Excel do not silently round IEEE doubles.

## Implementation map

| Layer | Location |
|-------|----------|
| Discovery + confirm link | `fastapi_app/financing_register/historical_linking.py` |
| Routes | `GET/POST .../financing-facilities/historical-pcaf/{discovery\|link}` |
| Provenance filter | `is_synthetic_test_facility` + portfolio overview filters |
| Excel precision | `fastapi_app/pgt/exports.py` `_money_cell` → text `@` when >15 significant digits |
| UI | `src/features/financing-register/HistoricalPcafLinkingPage.tsx` |
| Register entry | Financing Register → **Historical PCAF link** |
| Tests | `tests/test_pgt_4a5_historical_pcaf_linking.py` |

## Live reconciliation (isolated stack)

After explicit confirmation on `pgt-local-test-facility-001`:

| Check | Result |
|-------|--------|
| Facility created | `PCAF-PGT-LOCA` / instance `pgt-local-test-facility-001` |
| Outstanding inferred | No — `latest_effective_snapshot` is null |
| PCAF rows rewritten | No |
| Audit | `facility.created` + `facility.historical_pcaf_linked` |
| PGT reuse | `GET /pgt-taxonomy/financing-options` returns the linked key |
| Portfolio 2025 with provenance filter | total `39450000.50`, balanced, amount-threshold exclusion **off** |
| Unauthorized discovery | `403` |
| Link without confirm | `422` |

Isolated precision-smoke facilities were tagged with purpose `[synthetic-test-fixture]` (no amount rewrite). Legitimate large positions without that provenance remain included.

## Verification

| Area | Result |
|------|--------|
| Unit: discovery buckets, confirm gate, null amounts, PCAF preservation, cross-CP/org isolation, Excel text precision, provenance vs >1e12 | **11 passed** |
| Live API + PGT financing-options reuse | `docs/pgt/PGT_4A5_TEST_RESULTS.json` |
| Screenshots | `docs/pgt/screenshots/4a5/` |

### Screenshots

| File | Content |
|------|---------|
| `pgt4a5-01-discovery-summary.png` | Discovery buckets + unlinked identity |
| `pgt4a5-02-confirm-link-form.png` | Explicit confirmation form (currency not inferred) |
| `pgt4a5-03-linked-facility-null-positions.png` | Linked facility overview; no effective position |
| `pgt4a5-04-audit-history.png` | Historical PCAF identity linked audit event |
| `pgt4a5-05-register-entry.png` | Register **Historical PCAF link** control |
| `pgt4a5-06-portfolio-provenance-filter.png` | Hide synthetic/test fixtures (not amount threshold) |
| `pgt4a5-07-already-linked-discovery.png` | Post-link discovery: already linked = 1 |

## Non-goals restated

- No automatic historical backfill
- No shared migrations or production classification
- No commits, pushes, or deployments as part of this phase
- No modification of unrelated modules or the management preview
