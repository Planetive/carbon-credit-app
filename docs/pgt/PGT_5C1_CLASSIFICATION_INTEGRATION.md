# PGT.5C.1 — End-to-End Local Classification Verification

Closes remaining local-pilot classification gaps on the isolated stack (`pgt_local:55434`). Builds on PGT.5C without redesigning the PGT module. Results remain **Local Pilot — Not Reportable**.

## What changed

### 1. Eligibility inputs (wizard + revision)

Activities step now includes explicit eligibility fields:

- Economic activity description
- Technology and project type
- Financed purpose
- Applicable activity scope
- Supporting evidence references + reviewer confirmation

Persisted in `pgt_activity_eligibility` (migration `0040`, isolated only) and embedded in each assessment revision as `eligibility_by_activity`.

**No auto-confirm:** financing binding and activity selection alone never set eligibility true. Server-side `derive_eligibility_context` requires substantive text, evidence refs, reviewer confirmation, and the four confirmation flags.

### 2. E4 quantitative measurement

Screening step shows E4 measurement context:

- Lifecycle emissions intensity (`gCO2e/kWh`)
- Measurement boundary (`verified_lifecycle`)
- Reporting period
- Supporting evidence + reviewer confirmation

Persisted in `pgt_activity_measurement` and revision `measurement_by_activity`.

**Document period coverage alone does not establish measurement validity.** `context_confirmed` / `reporting_period_matched` require substantive reviewed measurement context.

### 3. Synthetic walkthroughs

| Activity | Outcome | Reviewer | Label |
|----------|---------|----------|-------|
| E1 Solar | `green_aligned` → `approved_local_pilot` | Separate approver | Local Pilot — Not Reportable |
| E2 Wind | `green_aligned` → `approved_local_pilot` | Separate approver | Local Pilot — Not Reportable |
| E4 Geothermal | `green_aligned` → `approved_local_pilot` | Separate approver | Local Pilot — Not Reportable |

Script: `carbon-credit-backend/scripts/pgt_5c1_local_walkthrough.py`

### 4. Integrity (verified)

| Check | Result |
|-------|--------|
| E4 numeric without measurement context | Not green (`undetermined`) |
| Answer/eligibility change marks proposals stale | `superseded_stale` |
| Self-approval | Rejected (409) |
| W5 / M2 positive classification | Suppressed (`undetermined`) |
| Runtime package vs `PACKAGE_MANIFEST.json` | OK |
| `classification_enabled` (official) | `false` |
| Local-pilot catalogue flag | `true` only on isolated stack |

### 5. Database (isolated only)

`db/migrations/0040_pgt_activity_eligibility_measurement.sql`

Apply via:

```text
python scripts/pgt_local_environment.py apply-eligibility-measurement
```

or as part of `apply-classification`. Do **not** apply to shared/production databases.

## Screenshots

| File | Content |
|------|---------|
| `docs/pgt/screenshots/5c1/pgt5c1-01-e1-green-approved.png` | E1 history — approved local pilot |
| `docs/pgt/screenshots/5c1/pgt5c1-02-e1-proposed-green-dimensions.png` | E1 completed assessment — Green proposed + approved |
| `docs/pgt/screenshots/5c1/pgt5c1-03-e4-green-approved-local-pilot.png` | E4 Green + approved local pilot |
| `docs/pgt/screenshots/5c1/pgt5c1-04-e4-eligibility-inputs.png` | Eligibility inputs in Activities wizard |
| `docs/pgt/screenshots/5c1/pgt5c1-05-e2-classification-history.png` | E2 classification history |

## Artefacts

| Artefact | Path |
|----------|------|
| This doc | `docs/pgt/PGT_5C1_CLASSIFICATION_INTEGRATION.md` |
| Test results | `docs/pgt/PGT_5C1_TEST_RESULTS.json` |
| Readiness | `docs/pgt/PGT_5C1_READINESS.json` |
| Screenshots | `docs/pgt/screenshots/5c1/` |

## Portfolio analytics readiness

**Not ready.** Local-pilot classification is intentionally non-reportable and non-official. Portfolio ratios, production classification, and shared-database enablement remain out of scope. Feature flags must stay off outside the isolated local environment.
