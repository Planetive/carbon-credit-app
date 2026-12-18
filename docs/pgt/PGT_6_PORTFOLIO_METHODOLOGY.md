# PGT.6 — Portfolio aggregation methodology

Internal portfolio analytics for the isolated local PGT stack. This is **not** an official SBP Green Taxonomy reporting ratio and is **not** reportable.

Sources considered: PGT 2025 Edition (alignment Annex 3), Official PGT FAQs (Scope 1/2 vs lifecycle), SH&SFD Circular No. 06 (instruction to banks/DFIs), and SBP ESDD / MSS tooling references. Circular instructions do not replace activity cards. FAQ sector counts do not redefine financing denominators.

## Internal metrics vs official ratios

| | Internal portfolio metrics (this module) | Official regulatory reporting ratios |
|--|------------------------------------------|--------------------------------------|
| Purpose | Management visibility of assessment coverage and local-pilot classification state | Supervisory / public taxonomy alignment disclosures |
| Denominator | Financing Register dated positions with explicit amount basis | Issuer-defined portfolio perimeter under applicable SBP guidance |
| Numerator | Assessment allocations + **current** non-stale local-pilot approvals only | Only when methodology, perimeter, and reporting eligibility are verified |
| Label | **Local Pilot — Not Reportable** | Official / reportable (not enabled here) |
| Status in Rethink Carbon | Available on isolated local env when flags allow | Disabled (`classification_enabled=false`) |

Official alignment ratios are **not** presented where the methodology, portfolio denominator, or reporting eligibility remains unverified.

## Portfolio boundary

1. **Organisation tenant** — FORCE RLS; cross-organisation rows are never included.
2. **Financing Register facilities** trusted for PGT (instance keys / counterparties).
3. **Dated financing position** — effective snapshot matching reporting year, period, currency, and amount basis.
4. **Amount basis** — explicit filter. Classification-derived pilot buckets use **outstanding financing only**. Committed financing, PCAF-attributed emissions, and risk exposure are never substituted for outstanding.
5. **Currency** — single currency per query. No FX conversion without an explicitly supported methodology (none is enabled).

## Amount semantics

| Value | Meaning |
|-------|---------|
| Positive decimal | Known financing amount |
| Exact `0` | Known zero outstanding/committed |
| `null` / missing | Amount unknown — excluded from numeric totals; surfaced as missing-amount facilities |

Zero and missing are never collapsed.

## Assessment linkage

- An assessment binds optionally to a financing snapshot (`financing_snapshot_id`).
- Unbound assessments remain visible in workflow breakdowns but do not attribute facility financing to classification buckets until a verified outstanding position is bound.
- **Unallocated financing** (facility amount not covered by activity `allocation_share` / `allocation_amount` / whole-facility line) remains visible as its own bucket.

## Attribution without double counting

| Risk | Rule |
|------|------|
| Multiple facilities | Each facility contributes once via its effective snapshot |
| Multiple activities on one facility | Attribute using allocation_amount, else share × facility amount, else whole_facility → full amount; sum capped at facility amount |
| Multiple environmental objectives | Objectives do not multiply financing |
| Multiple revisions | Only the latest non-`superseded_stale` proposal **per assessment activity** is current |
| Multiple reporting years | Filtered; years are not summed together |
| Stale approvals | Excluded from current classification-derived totals; retained in history |
| Currencies | Reject mixed-currency aggregation |

## Classification-derived buckets (local pilot)

All of the following are labelled **Local Pilot — Not Reportable** and never enter official ratios:

- Approved Green financing (`approved_local_pilot` + `green_aligned`)
- Approved Amber financing (`approved_local_pilot` + `amber_aligned`)
- Not aligned / not eligible
- Undetermined
- Unsupported activity
- Methodology-blocked

Draft / submitted / returned proposals inform workflow counts, not approved Green/Amber totals.

## Data quality notes

- Synthetic local walkthrough assessments (idempotency keys / labels under PGT.5C.1) must remain identifiable separately from organic register data.
- Expired, superseded, or rejected evidence cannot support current positive results (enforced at evidence/classification layer; portfolio excludes stale approvals).
- Reviewer confirmation for eligibility/measurement is server-side and is not established by preparer-only client flags alone.
