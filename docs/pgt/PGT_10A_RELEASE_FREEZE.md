# PGT.10A — Release freeze

**Date:** 2026-12-17  
**Runtime package:** `pgt-evaluation-package-2025.2a.5` (10A.1 corrections; `2025.2a.4` preserved)  
**Methodology:** `pgt-methodology-2025.2a`  
**Environment:** isolated local only (`127.0.0.1:8010` / SPA `127.0.0.1:8080`)  
**Label:** Local Pilot — Not Reportable  
**Official classification:** **disabled**  
**Noventra / PCAF / GHG Inventory / Banking Dashboard / management preview:** **hold — not modified**

This note freezes supported local-pilot functionality for methodology review. It does not authorize production enablement, shared migrations, commits, pushes, or deployments.

---

## 1. Supported functionality (local pilot)

| Area | Supported |
|------|-----------|
| Classifiable activities | **20** codes: E1, E2, E4, E10, E11, E12, T2, T8, M7, W2, B2, B3, E8, W3, W4, B1, E5, T1, M6, M8 |
| Pathways | Green preferred where applicable; **W3 Amber only** (Green blocked) |
| Numeric local contracts | E4 / E5 / E11 (and other allowlisted numerics such as B3 GWP) via `local_numeric.py` |
| E10 parent linkage | Required — qualifying Taxonomy-eligible parent (e.g. E1) in eligibility context / reviewed text |
| DNSH / MSS | Shared Table 1 / Table 2 framework; empty specific DNSH does not auto-pass without explicit N.A. |
| Classification | Propose → submit → `approved_local_pilot` only; `reportable=false`, `official=false` |
| Portfolio analytics | Overview + reconciliation; includes `package_reassessment_required` bucket for prior-package approvals |
| Reporting / exports | Assessment + portfolio PDF / Excel labelled **Local Pilot — Not Reportable** |
| Evidence | Document references + reviewer confirmation required for positive alignment |

---

## 2. Restricted pathways (encoded, not invented)

| Code | Restriction | Effect |
|------|-------------|--------|
| **E8** | Option 1(b) grid-average emissions factor | `green:007` **blocked**; other Green OR paths remain |
| **W3** | Incomplete PEPA / EQS digestate sentence | **Green blocked** (AND); **Amber** pathway_groups remain until 2030 |
| **W4** | Amber flaring-only overlaps Red | **Amber blocked**; Green capture-and-use remains |
| **M7** | M9-linked heat-pump / modular AC manufacture | Pathway **blocked**; other M7 OR manufacture alternatives remain |

Authoritative register: `PGT_9C_METHODOLOGY_BLOCKERS.md`. Final methodology check: `PGT_10A_METHODOLOGY_FINAL_VERIFICATION.md`.

---

## 3. Incomplete — not positively classifiable

| Code | Status |
|------|--------|
| **M2** | Retained incomplete (amber mandatory discrepancy) — no positive classification/approval |
| **W5** | Retained incomplete — no positive classification/approval |

Engine gates: `classification.INCOMPLETE_ACTIVITIES` and approval rejection for incomplete activities.

---

## 4. `package_reassessment_required` behaviour

Portfolio aggregation (`fastapi_app/pgt/portfolio.py`) buckets an `approved_local_pilot` proposal into **`package_reassessment_required`** when:

`proposal.package_version != PACKAGE_VERSION` (current: `pgt-evaluation-package-2025.2a.4`)

Such financing is **not** counted as current approved Green/Amber under 2a.4.

**Live check (2026-12-17, after API restart):** `GET /portfolio/overview` on `:8010` returned `package_reassessment_required` = **36,250,000.50 PKR** and `data_quality.prior_package_approvals_require_reassessment` = **true**.

SPA reassessment UX remains minimal/read-only identification via portfolio; no new official classification features.

---

## 5. Production blockers (freeze constraints)

Do **not** treat this freeze as production-ready classification:

1. **No official classification** — pilot approvals never become reportable/official.
2. **No production SQL / shared migrations / deploy** from this phase.
3. **Restricted pathways** remain blocked pending issuer/methodology resolution (E8/W3/W4/M7).
4. **M2 / W5** incomplete — cannot positively classify.
5. **Package bump reassessment** — historical 2a.1/2a.2/2a.3 approvals require reassessment under 2a.4 (portfolio bucket); full SPA workflow polish may still be limited.
6. **Synthetic walkthrough data** must stay excluded from production analytics.
7. **Noventra hold** — no Noventra (or PCAF / GHG Inventory / banking dashboard / management preview) changes in 10A.

---

## 6. Deliverables for review package

- Runtime package `pgt-evaluation-package-2025.2a.4` (full, including shared DNSH/MSS)
- Criterion matrix + methodology verification / blockers notes
- Engine modules + coverage tests
- `PGT_9_ACTIVITY_COVERAGE.json` (phase **PGT.10A**, `freeze=true`)
- `PGT_10A_WALKTHROUGH_API.json`, `PGT_10A_PERF_RESULTS.json`, `PGT_10A_TEST_RESULTS.json`
- Authenticated screenshots: `docs/pgt/screenshots/10a/` (E1 Green, W3 Amber, Portfolio)
- Sample exports: `docs/pgt/exports/10a/`
- Zip: `docs/pgt/PGT_FINAL_REVIEW_PACKAGE.zip` (secrets / `.env` / customer PII excluded)

### Regression freeze snapshot

| Check | Result |
|-------|--------|
| Focused PGT BE suites | 124 passed |
| Full BE `pytest tests` | 551 passed; 1 skipped (Windows symlink privilege); 1 flaky PG error re-passed alone |
| FE vitest | 557 / 557 |
| Vite production build | OK (11.6s) |
| FastAPI 10k portfolio/export | In-memory TestClient: overview ~1.2s, PDF ~0.76s, XLSX ~0.90s |
| Prior FE emission-calculator timeouts | Not reproduced (557 pass) |

---

## 7. Freeze statement

**PGT.10A freezes** the 20-activity local-pilot classification surface on package **2025.2a.4** for final methodology review. No new activities. No invent of missing PDF thresholds. No official classification enablement. Noventra remains on hold.
