# PGT.10A.1 — Independent Review Corrections

**Date:** 2026-12-17  
**Runtime package:** `pgt-evaluation-package-2025.2a.5` (supersedes `2025.2a.4`; prior packages preserved)  
**Label:** Local Pilot — Not Reportable  
**Official classification:** disabled  
**Noventra:** hold  

No new activities. No production SQL, shared migrations, commits, pushes, or deployments.

---

## 1. Confirmed false positives — fixed

| Criterion | Issue | Fix in 2a.5 |
|-----------|-------|-------------|
| B1 `green:001` | Option 1 residential heading scored | Demoted to `structural_parent_or_fragment` |
| B3 `green:042` (+ Mobility/Waste/Water/ICT/Landscape) | Sector headings scored | Demoted |
| E8 `green:002` | Introductory “meets at least one…” scored (was promoted in 9C) | Demoted; removed from promote set |
| T1 `green:005` | Ferries/water taxis examples scored | Demoted |
| T1 `amber:001` / `amber:004` | Land/Water headings scored | Demoted |

**Engine guard:** branch-level `logic=all` is no longer overridden by a single requirement’s `logic=any` (fixes E5 mandatory AND).

---

## 2. Activity pathway corrections

### B1
- Nested pathway groups: residential energy, commercial energy, operational intensity (valid until 2030-12-31), certification **with** savings.
- Certification names / applicability selectors demoted; savings thresholds remain scorable.
- Amber N.A. and footnotes → `non_question` (not Amber questions).
- Operational intensity `<23 kgCO2e/m2/year` is local mandatory numeric with validity window.

### B3
- Municipal sector headings removed from scoring.
- Conditioned measures require `technical_study_demonstrating_impact`.
- Heat-pump GWP alone insufficient — also requires efficiency confirmation + technical study.

### E8
- Intro statement demoted; Option 1(b) remains blocked.
- `>67%` capacity path is mandatory numeric (unit %, 5-year / grid boundary).
- Modernisation alternatives remain OR-scorable.

### T1
- Examples and Land/Water headings demoted.
- Diesel-hybrid 20% efficiency promoted as scorable Amber alternative.
- Passenger-km and water fuel-share thresholds are local mandatory numeric until 2030-12-31.
- Biofuel pathway retains safeguard evidence requirements.

### Peers
- E5 intro demoted; M6/M7/M8 category headings demoted where present.

---

## 3. Numeric / conditional / MSS

- Qualitative confirmation cannot bypass `LOCAL_MANDATORY_NUMERIC`.
- Negative measured values rejected for nonnegative metrics.
- Wrong units / boundaries → `invalid_measurement_context`.
- Time-limited pathways: missing `assessment_period_end` does **not** bypass; expired periods fail.
- MSS: **recommended** obligations are not mandatory; mandatory N/A needs verified applicability + substantive justification.

---

## 4. Tests

`tests/test_pgt_10a1_corrections.py` adds PDF-derived negatives (heading-only, cert-only, GWP-only, wrong unit, negative value, expired/missing Amber window) and authored positives (B1 residential savings).

9a/9b/9c success helpers no longer latch onto heading/example OR rows.

---

## 5. Self-contained methodology

- Embedded `PGT_EVALUATOR_RULES_BUNDLE.json` inside runtime `2025.2a.5`.
- `engine.py` / `pilots.py` load the runtime bundle first; frontend `docs/pgt/PGT_5A_RULE_CANDIDATE_3.json` is build-time / legacy fallback only.
- Verified: evaluator works when SPA candidate path is absent.

---

## 6. Reporting corrections

- Portfolio PDF/Excel include `package_reassessment_required`.
- Assessment PDF separates **Assessment workflow status** vs **Classification status/outcome**; clarifies reporting year vs assessment period.
- Empty evidence surfaces context refs when present (vs silent “No linked evidence”).
- Provenance-based exclusion wording replaces “extreme-value” language.
- SPA portfolio donut includes package reassessment bucket.

Walkthrough years 2141+ with period 2029 remain intentional seed decoupling (API year cap / Amber windows) — labelled clearly in exports.

---

## 7. Acceptance artefacts

| Artefact | Path |
|----------|------|
| Runtime package | `fastapi_app/pgt/evaluation/runtime_packages/pgt-evaluation-package-2025.2a.5/` |
| Enforcement matrix | `docs/pgt/PGT_10A1_CRITERION_ENFORCEMENT_MATRIX.csv` (400 rows) |
| This report | `docs/pgt/PGT_10A1_CORRECTION_REPORT.md` |
| Test results | `docs/pgt/PGT_10A1_TEST_RESULTS.json` |
| Review ZIP | `docs/pgt/PGT_FINAL_REVIEW_PACKAGE.zip` |
| Tests | `tests/test_pgt_10a1_corrections.py` (+ updated 9a/9b/9c) |

**Regression:** 71/71 focused backend (10A.1 + 9a/9b/9c); 25/25 PGT frontend vitest; authenticated walkthrough **20/20** + **3/3** negatives on `2025.2a.5`.

**Live portfolio:** `package_reassessment_required` = 36,250,000.50 PKR; PDF/XLSX export 200.

Restricted pathways remain: E8 Option 1(b), W3 Green, W4 Amber flaring, M7→M9. Incomplete: M2, W5 — not positively classifiable.
