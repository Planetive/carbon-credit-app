# PGT.6 — Portfolio Analytics and Taxonomy Dashboard

Isolated local development only. Classification-derived analytics are **Local Pilot — Not Reportable**.

## Delivered

| Area | Location |
|------|----------|
| Aggregation methodology | `docs/pgt/PGT_6_PORTFOLIO_METHODOLOGY.md` |
| Backend engine | `fastapi_app/pgt/portfolio.py` |
| API | `GET /api/v1/pgt-taxonomy/portfolio/overview` |
| Portfolio Overview UI | `/pgt-taxonomy/portfolio` (`PortfolioOverview.tsx`) |
| Unit tests | `tests/test_pgt_6_portfolio_analytics.py` |
| Live aggregation check | `scripts/pgt_6_portfolio_aggregation_check.py` |
| Outstanding 5C.1 verification | `scripts/pgt_5c1_outstanding_verification.py` |

## Aggregation rules (summary)

- Boundary: organisation tenant + Financing Register effective dated positions + explicit amount basis + currency.
- Classification buckets only when `amount_basis=outstanding_financing`.
- PCAF, risk exposure, and committed financing are never substituted for outstanding.
- Currencies are never mixed; FX conversion is not enabled.
- Zero amounts are distinct from missing amounts.
- Stale (`superseded_stale`) approvals are excluded from current totals and retained in history.
- Multi-activity attribution uses allocation amount/share/whole-facility, capped at facility amount; objectives do not multiply financing.
- Unallocated remainder remains visible.
- Synthetic walkthrough assessments (`pgt-5c1-*` idempotency keys) are separately identified.

## Reporting restrictions

- Response always carries `reportable: false`, `official: false`, and label **Local Pilot — Not Reportable**.
- No official alignment ratios are presented.
- UI banner and KPI captions repeat the non-reportable label.
- Pilot Green/Amber totals never enter official ratios.

## Outstanding 5C.1 verification (before pilot aggregation)

Script `pgt_5c1_outstanding_verification.py` confirms:

1. Approved results become stale when eligibility/MSS/financing context changes.
2. Cross-organisation assessment access is rejected.
3. Real catalogue activity **M1** (outside classification allowlist) cannot receive positive classification — not an invalid `ZZ` code.
4. Multi-activity assessments retain independent current results.
5. Reviewer confirmation requires authenticated approve permission; preparer-controlled `reviewer_confirmed=true` is rejected (403).

Eligibility/measurement saves preserve existing reviewer confirmation for non-approvers and reject forged true flags.

## Dashboard UI

Portfolio Overview tab preserves Assessment Register, Activity Catalogue, assessment wizard, and enterprise shell.

Includes:

- Reporting year, currency, amount-basis filters
- Compact financing and assessment KPI cards
- Financing classification breakdown (echarts donut)
- Sector-wise financing chart
- Assessment coverage visualization
- Outstanding assessment/evidence table
- Facility and assessment drill-down
- Methodology and data-quality explanations

## Verification results (isolated local)

| Check | Result |
|-------|--------|
| Unit tests `test_pgt_6_portfolio_analytics.py` | 5 passed |
| Live portfolio API `pgt_6_portfolio_aggregation_check.py` | ok (`PGT_6_TEST_RESULTS.json`) |
| Outstanding 5C.1 `pgt_5c1_outstanding_verification.py` | ok (`PGT_5C1_OUTSTANDING_VERIFICATION.json`) — M1 unsupported, stale invalidation, multi-activity independence, reviewer forge rejected |
| Frontend vitest `src/features/pgt` | 25 passed |
| Frontend production build | succeeded |

## Screenshots

Local browser captures in `docs/pgt/screenshots/6/`:

- `pgt6-01-portfolio-overview-kpis.png` — banner, filters, financing KPIs
- `pgt6-02-classification-coverage.png` — classification + coverage charts
- `pgt6-03-methodology-drilldown.png` — methodology / data-quality notes
- `pgt6-04-synthetic-drilldown.png` — synthetic-labelled assessment drill-down

## Restrictions observed

- No PCAF, GHG Inventory, Noventra, Executive Banking Dashboard, or management preview changes.
- No production classification enablement, shared DB migrations, commit, push, or deploy.
