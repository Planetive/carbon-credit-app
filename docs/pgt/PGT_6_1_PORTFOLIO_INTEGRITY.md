# PGT.6.1 — Portfolio integrity

Integrity hardening for local-pilot portfolio analytics before reporting. Outcomes remain **Local Pilot — Not Reportable**.

## Root cause of zero classification with large assessed financing

Live 2025 aggregation previously showed assessed financing ≈ `987654321012345678.91` with every classification and unallocated bucket at zero because:

1. **Extreme smoke fixtures** (financing-register precision stress amounts ≥ 1e12) dominated the year total.
2. Assessments that contributed attributed amounts were often **unbound**, walkthrough-only, or carried a **latest stale** proposal — attributed financing landed in an internal unclassified path that the API did not expose.
3. When attributed sum equalled the facility amount, **unallocated** correctly stayed zero while Green/Amber stayed empty.

PGT.6.1 surfaces unclassified / stale / evidence-blocked / allocation-conflict buckets, defaults to excluding synthetic walkthrough and extreme fixtures, and requires bound outstanding positions for classification attribution.

## Mutually exclusive financing roles

Each facility amount (after filters) is partitioned once into:

| Role | Meaning |
|------|---------|
| `unassessed` | No in-filter assessment linked to the facility |
| `assessed_unbound` | Assessment exists but financing snapshot is not bound |
| `assessed_bound_conflicted` | Activity allocations exceed facility amount |
| `assessed_bound_classified` | Attributed to a current classification outcome (incl. evidence-blocked) |
| `assessed_bound_pending` | Attributed to an in-review proposal |
| `assessed_bound_unclassified` | Attributed without a current positive/pending outcome (incl. stale-latest) |
| `assessed_bound_unallocated` | Bound remainder with no activity attribution |

`exclusive_sum` must equal filtered `total`. `reconciliation.balanced` reports that check.

## Overlapping metrics (not exclusive)

| Metric | Relationship |
|--------|----------------|
| `assessed` | Facility-level: any linked assessment (bound or unbound) |
| `eligible` | Quality overlay of attributed lines with `eligibility_met` — can overlap Green/Amber |
| Classification activity buckets | Attribute activity lines; conflicted facilities contribute only to `allocation_conflict` |

## Allocation conflicts

Overlapping allocations that exceed the facility amount are **not** silently capped into Green/Amber. The facility is marked conflicted, classification attribution is excluded, and the conflict is listed under `reconciliation.allocation_conflicts`.

## Stale approvals

Current proposal per activity is the **chronologically latest**, including `superseded_stale`. Older non-stale approvals are never resurrected.

## Reviewer confirmation invalidation

Material changes to eligibility or measurement inputs clear prior `reviewer_confirmed` / `reviewer_note` for preparers. Approvers may re-confirm in the same save.

## Evidence expiry / rejection / supersession

Expired, rejected, or superseded evidence referenced by a current positive local-pilot approval moves the attributed amount to `evidence_blocked` without requiring an assessment edit.

## Decimal integrity

API amounts are decimal strings. The portfolio UI formats KPIs via bigint-safe `formatMoney` and never uses `Number()` for totals. Charts may approximate magnitude for visualization only.

## Fixture filters

| Filter | Default | Effect |
|--------|---------|--------|
| `exclude_synthetic_walkthrough` | `true` | Drops assessments with idempotency prefix `pgt-5c1-` |
| `exclude_extreme_amounts` | `true` | Drops facilities with amount ≥ 1e12 |

Demo pilots use prefix `pgt-61-demo-` and remain visible in normal views.

## Realistic demo financing

Script: `scripts/pgt_61_demo_financing.py`

| Activity | Outstanding (PKR) | Outcome |
|----------|-------------------|---------|
| E1 | 12,500,000.00 | approved Green (local pilot) |
| E2 | 8,750,000.50 | approved Green (local pilot) |
| E4 | 15,000,000.00 | approved Green (local pilot) |
| Unassessed facility | 3,200,000.00 | — |

Filtered 2025 PKR outstanding result: total `39,450,000.50`, assessed `36,250,000.50`, approved Green `36,250,000.50`, reconciliation balanced.

## Verification

- Unit: `tests/test_pgt_6_portfolio_analytics.py`, `tests/test_pgt_61_portfolio_integrity.py`
- Live seed: `docs/pgt/PGT_6_1_DEMO_FINANCING.json`
- Results: `docs/pgt/PGT_6_1_TEST_RESULTS.json`
