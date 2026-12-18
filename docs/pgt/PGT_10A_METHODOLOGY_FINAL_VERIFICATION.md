# PGT.10A — Methodology final verification

**Date:** 2026-12-17  
**Official PDF:** `C:\Users\Fahad\Desktop\planetive resources\PGT 2025.pdf` (Pakistan Green Taxonomy | 2025 Edition)  
**Runtime package:** `pgt-evaluation-package-2025.2a.4`  
**Matrix:** `docs/pgt/PGT_9_FINAL_CRITERION_VALIDATION_MATRIX.csv`  
**Blockers register:** `docs/pgt/PGT_9C_METHODOLOGY_BLOCKERS.md`  
**Engines reviewed:** `contribution.py`, `approval.py`, `classification.py`, `dnsh.py`, `eligibility.py`, `local_numeric.py` (+ `activity_assessment.py` for layer composition)

**Method:** Package requirement texts for all 20 classifiable activities (plus retained M2/W5) were spot-checked against extracted PDF page text; matrix requirement IDs were compared 1:1 to package IDs; shared DNSH/MSS texts were checked against Table 1/2 pages; engine OR/blocked-sibling and safeguard gating were read against tests. No PDF text was invented for this note.

**Verdict (10A):** Runtime package `2025.2a.4` methodology encoding is consistent with the PDF for the classifiable set. Known incompletenesses are blocked (not filled). One stamp inconsistency (E8 activity-level `restricted_pathways`) and one product gap (no package_version reassessment UX) are documented below. No invent/misencode of numeric thresholds was found in the spot-check set.

---

## 1. Scope and package inventory

| Item | Value |
|------|--------|
| `PACKAGE_MANIFEST.package_version` | `pgt-evaluation-package-2025.2a.4` |
| Supersedes | `pgt-evaluation-package-2025.2a.3` |
| Classifiable local pilot | 20 codes (E1,E2,E4,E10,E11,E12,T2,T8,M7,W2,B2,B3,E8,W3,W4,B1,E5,T1,M6,M8) |
| Retained incomplete | M2, W5 |
| Manifest `restricted_pathways` | E8 `option_1b_grid_average`; W3 `green`; W4 `amber_flaring`; M7 `m9_heat_pump_modular_ac` |
| Matrix coverage | All 20 classifiable; **M2/W5 absent from matrix** (by build script design — classifiable-only) |

---

## 2. Spot-check: 20 classifiable activities (package vs PDF)

### 2.1 Cross-check summary

Automated text match of scored/mandatory/blocked/numeric requirements against package `pages` (±1–2):

| Code | PDF pages (package) | Title (package) | Green logic | Match found / checked | Blocked pathway | Invent/misencode flags |
|------|---------------------|-----------------|-------------|------------------------|-----------------|------------------------|
| E1 | 68–69 | Solar PV / CSP | default (direct eligibility) | 6/6 | — | None observed |
| E2 | 69–70 | Wind | default | 5/5 | — | None observed |
| E4 | 72 | Geothermal | default | 6/6 | — | Lifecycle &lt;100 gCO2e/kWh text present in PDF; pilot allowlisted |
| E10 | 77 | Energy storage | default | 3/3 | — | Parent-link eligibility enforced in `eligibility.py` (printed linkage) |
| E11 | 77–78 | Low-carbon hydrogen | default | 3/3 | — | Local numeric ≤3 tCO2e/t H2 matches PDF p.78 |
| E12 | 78 | Waste heat heating/cooling | default | 2/2 | — | None observed |
| T2 | 59–60 | Micromobility | default | 2/2 | — | None observed |
| T8 | 66 | Passenger cars / LCV | default | 6/6 | — | Amber `pathway_windows.valid_until=2030-12-31` (printed sunset) |
| M7 | 48 | RE technology manufacture | `any` | 11/11 | `green:006` M9 heat-pump/modular AC | Blocked correctly; other OR alternatives remain |
| W2 | 89–90 | Composting of biowaste | default | 15/15 | — | None observed |
| B2 | 83–84 | Renovation | `any` + `pathway_groups` | 16/16 | — | Nested residential/commercial/certification groups match printed “one of” |
| B3 | 84–87 | Individual measures / services | `any` | 45/51 (6 too-short fragments) | — | GWP ≤675 local numeric matches PDF p.85 |
| E8 | 74–76 | T&D electricity | `any` | 19/19 | `green:007` Option 1(b) | Threshold omitted in PDF; blocked, not invented |
| W3 | 90–92 | Anaerobic digestion | green `all`; amber `pathway_groups` | 25/25 | `green:006` truncated PEPA sentence | Truncation preserved; amber remains |
| W4 | 92–93 | Landfill gas capture/use | green `all` | 11/11 | `amber:001` flaring-only | Amber/Red overlap blocked; green use path open |
| B1 | 80–82 | New buildings | `any` (Option 1/2/3) | 47/50 (3 too-short) | — | 20% savings / 23 kg CO2e/m2 thresholds match PDF |
| E5 | 72–73 | Bioenergy | `all` | 14/14 | — | Local numeric &lt;100 gCO2e/kWh matches PDF p.72 |
| T1 | 58–59 | Public transport | green/amber `any` | 21/22 (1 too-short) | — | Amber window to 2030-12-31 |
| M6 | 47 | Batteries | `any` | 12/12 | — | None observed |
| M8 | 49 | Low-carbon transport tech | `any` | 16/16 | — | None observed |

**Matrix ID parity:** for all 20 classifiable codes, package requirement IDs ≡ matrix IDs (0 only-in-matrix / 0 only-in-package deltas).

**Evidence encoding:** activity criteria consistently carry `document_upload_alone_does_not_satisfy=true` and `document_review_alone_does_not_satisfy=true`. Measurement-context flags appear where numeric/local contracts require them (e.g. B3 heat-pump GWP).

**Non-issues (not invent):** short structural fragments (e.g. B1 `green:011` “Offices of any size”, certification name lines) are too short for automated full-string match but are printed list/heading fragments, not invented thresholds.

### 2.2 Mandatory / exclusions / conditionals / AND-OR (high-signal)

| Code | PDF / package observation |
|------|---------------------------|
| E1 | PDF: solar/CSP generation “directly eligible”; Red excludes fossil-support plants. Package encodes correspondingly; no invented intensity threshold. |
| E5 | Green requires lifecycle intensity **and** feedstock (package `logic=all`). Numeric enforced in `local_numeric.py`; qualitative cannot bypass. |
| E8 | Green is printed one-of alternatives (`logic=any`). Option 1(a) “More than 67 percent …” confirmed on PDF p.75. Option 1(b) grid-average text confirmed without a numeric threshold → **blocked**. |
| E11 | Mandatory lifecycle ≤3 tCO2e/t H2 confirmed PDF p.78; local numeric contract aligned. |
| B1 | Option tree as alternatives (`logic=any`). Amber printed N.A. Red fossil-use exclusions present. |
| B2 | Printed “must meet one of the following” → `pathway_groups` (residential B1, residential RE+10%, commercial B1, commercial RE+10%, certification). |
| B3 | Listed measures as alternatives (`logic=any`); conditioned measures require technical study / measurement context in evidence flags. |
| T1 / T8 / W3 / W4 | Printed transition windows until 2030 encoded via `pathway_windows` (and T8/W3/W4 amber validity). |
| W3 | Green `logic=all` so truncated mandatory `green:006` blocks **green**; amber uses `pathway_groups` with nested digestate `any`. |
| W4 | Green capture-and-use path `logic=all` (closed landfill, use of gas, monitoring). Amber flaring-only blocked for Red overlap (PDF p.92 both texts present). |
| M7 | Manufacture list `logic=any`; M9-linked heat-pump/modular AC conditional pathway blocked (DISC-03 carry-forward). |

### 2.3 Numeric thresholds spot-checked against PDF

| Requirement | Package / engine | PDF confirmation |
|-------------|------------------|------------------|
| E5 `green:002` | `local_numeric` operator `<` value `100` gCO2e/kWh | p.72: “less than 100 gCO2e/kWh” |
| E11 `green:001` | `local_numeric` `<=` `3` tCO2e/t hydrogen | p.78: “3 tCO2e/t of hydrogen or less” |
| B3 `green:016` | `local_numeric` `<=` `675` GWP | p.85: “675 or less” |
| B1 Options 1/2 | 20% energy savings; &lt;23 kg CO2e/m2/yr to 2030 | pp.80–81 |
| E8 Option 1(a) | 67% capacity (qualitative / non-blocked path) | p.75 |
| E8 Option 1(b) | **No numeric invented**; `evaluation_mode=blocked` | p.75: “below the threshold value for the average for the last 5 years” (threshold not printed) |
| W5 `green:003` (retained) | ≥50% secondary materials (pilot) | p.93 |

No invent of missing Option 1(b) grid-average numeric was found.

### 2.4 Issues / notes from spot-check

| ID | Severity | Finding |
|----|----------|---------|
| PGT-10A-E8-RESTRICTED-STAMP | Low (stamp consistency) | Manifest lists E8 `option_1b_grid_average` under `restricted_pathways`, and package `green.logic_note` / blocked `green:007` encode the restriction. **Activity JSON lacks top-level `restricted_pathways`** (unlike W3/W4/M7). Behaviour is correct; stamp is incomplete on the activity file. |
| PGT-10A-MATRIX-M2-W5 | Info | Matrix intentionally omits M2/W5 (classifiable-only generator). Packages still retain them as incomplete. |
| PGT-10A-FRAGMENT-LINES | Info | Some criterion rows are PDF line fragments / headings (`structural_parent_or_fragment`, `non_question`). Scoring relies on `counts_as_question` / modes — consistent with prior 9C approach; not threshold invent. |

**No invent/misencode of mandatory thresholds, AND/OR structure, or blocked incomplete PDF clauses was found** for the 20 classifiable activities beyond the already registered 9C blockers.

---

## 3. Shared DNSH / MSS vs Table 1 / Table 2

**Sources:** PDF Table 1 (Generic DNSH) ~pp.24–25; Table 2 (MSS) from ~p.26; package `PGT_5B1_SHARED_DNSH_MSS.json`.

| Layer | Package | PDF high-level alignment |
|-------|---------|---------------------------|
| Generic DNSH | 13 requirements across adaptation, water, ecosystems/biodiversity, pollution, circular economy, sustainable land management, climate change mitigation | Table 1 objective set present; requirement texts match Table 1 wording (spot-check: all 13 located in pp.23–35 extract; water rows confirmed via distinctive phrases such as “water-stressed”, PEPA, Drinking Water Quality Standards) |
| Entity-level MSS | 20 requirements (governance, OHS, labour, community, indigenous/FPIC, gender, resettlement, cultural heritage, non-discrimination, modern slavery/child labour, etc.) | Table 2 pillars/criteria present; all 20 texts matched in Table 2 page range |

**Engine behaviour (`dnsh.py`):**

- Empty specific DNSH does **not** auto-pass unless explicit N.A. / `explicitly_not_applicable`.
- Generic + specific evaluated as separate layers; classification requires both safeguards + MSS before green/amber alignment (`classification._safeguards_ok`).
- `GENERIC_DNSH_OBJECTIVES` coverage check lists five core objectives; land-management and mitigation rows are still **present and scored** from the shared package (not dropped). No invented objectives beyond Table 1 were added.

**Finding:** Shared framework aligns with Table 1/2 at high level; no invent detected.

---

## 4. Blocked-sibling OR logic (contribution / approval / classification)

### 4.1 Contribution (`contribution.py`)

- Under `logic=any` / `one_of`: a **satisfied** alternative yields `contribution_demonstrated` even if siblings are failed or `methodology_blocked` (note: `failed_or_blocked_alternative_does_not_invalidate_satisfied_alternative`).
- Under `pathway_groups`: top-level OR across groups — satisfied group does not require other groups; blocked group alone does not defeat a satisfied alternative.
- Under `logic=all`: any `methodology_blocked` keeps the branch `contribution_undetermined` (cannot ignore blockers on AND pathways).

### 4.2 Classification (`classification.py`)

- Green/amber alignment only after eligibility, exclusion clear, **and** generic DNSH + specific DNSH + MSS satisfied.
- If contribution demonstrated on a pathway that still lists unused blocked sibling IDs, reasons may include `unused_blocked_*_alternatives_ignored_under_or_logic` — alignment still allowed.
- If the demonstrated pathway is **not** available and the branch is blocked under AND / unresolved discrepancy → `methodology_blocked` (reasons `green_branch_methodology_blocked` / `amber_blocked_and_no_independent_green_alignment`).
- Failed safeguards → `not_aligned` / undetermined; **never** invent Red from failed Green alone (`exclusion_is_not_inferred_from_failed_green_alone`).

### 4.3 Approval (`approval.py`)

- Rejects approving `proposed_outcome=methodology_blocked`.
- Allows green/amber approval when blocked criteria exist **only if** the proposal is not pathway-defeated (i.e. an independently demonstrated pathway exists). Does **not** treat unused OR blockers as override-worthy discrepancies.
- Still requires rationale + evidence references; ignores client `reviewed=true` as authorization.

### 4.4 Confirmation against 9C tests

Covered by `tests/test_pgt_9c_activity_coverage.py`:

- E8 green via non-1b (`green:005`) with blocked `green:007` → `green_aligned` + unused-blocked reason.
- M7 via non-M9 alternative with blocked `green:006` → `green_aligned`.
- W3 amber success while green blocked; W4 green success while amber blocked.

**Finding:** Blocked-sibling OR ignore applies **only** when an independently sufficient pathway is demonstrated. DNSH / MSS / Red / global eligibility are **not** bypassed by OR sibling logic.

---

## 5. Restricted pathways stamped (E8 / W3 / W4 / M7)

| Code | Manifest `restricted_pathways` | Activity `restricted_pathways` | Package encoding | PDF basis |
|------|--------------------------------|--------------------------------|------------------|-----------|
| E8 | `option_1b_grid_average` | **Missing** | `green:007` blocked; `logic=any`; `logic_note` includes `option_1b_grid_average_blocked`; readiness lists blocked ID | p.75 incomplete threshold |
| W3 | `green` | `['green']` (+ restriction note) | `green:006` blocked; green `logic=all`; amber pathway_groups remain | p.91 sentence ends “…Quality Standards or” |
| W4 | `amber_flaring` | `['amber_flaring']` | `amber:001` blocked; green path open; amber window 2030 | p.92 amber flaring vs Red “flared without use” |
| M7 | `m9_heat_pump_modular_ac` | `['m9_heat_pump_modular_ac']` | `green:006` blocked; green `logic=any` | p.48 “see activity M9” + open M9 U-value DISC |

**Finding:** W3/W4/M7 explicitly stamped in both manifest and activity packages. E8 is stamped in **manifest + blocked criterion + logic_note**, but not in activity-level `restricted_pathways` — document as stamp gap (behaviour OK).

Aligned with `PGT_9C_METHODOLOGY_BLOCKERS.md` IDs: E8-GRID-AVERAGE-THRESHOLD, W3-PEPA-INCOMPLETE, W4-AMBER-FLARING-RED-OVERLAP, DISC-03 (M7→M9).

---

## 6. M2 / W5 cannot positively classify

| Control | Evidence |
|---------|----------|
| Manifest | `retained_incomplete: ["M2","W5"]`; not in `classifiable_local_pilot` |
| Package `pgt9c.classifiable_local_pilot` | `false` for both |
| `classification.INCOMPLETE_ACTIVITIES` | `frozenset({"W5","M2"})` — forces undetermined / suppresses green_aligned & amber_aligned |
| `approval.py` | Explicit reject of positive approval for W5/M2 (`incomplete_activity`) |
| M2 package | Amber mandatory `amber:001` and `amber:012` **blocked**; readiness `green_partial_pilot_ready_amber_blocked` |
| W5 package | PDF p.93 specific DNSH = **N.A.** → package `specific_dnsh:001` `explicitly_not_applicable` (correct; not empty invent). Green still retained incomplete for positive classification per engine allowlist. Generic DNSH + MSS remain required. |

**Finding:** Confirmed — M2/W5 cannot receive positive classification/approval under current engine rules.

**Nuance vs blockers doc:** Blockers say W5 “empty specific DNSH must not auto-pass”. PDF prints specific DNSH as **N.A.**; package encodes explicit N.A. (allowed pass of *specific* layer only with explicit NA). The “must not auto-pass” rule remains enforced for truly empty sets; W5’s incompleteness for positive classification is the retained-incomplete / INCOMPLETE_ACTIVITIES gate, not an invented DNSH pass.

---

## 7. Prior approvals on older package_version (2a.1 / 2a.2 / 2a.3) vs current 2a.4

### 7.1 What exists today

| Layer | Behaviour |
|-------|-----------|
| `packages.PACKAGE_VERSION` | Hard-coded `pgt-evaluation-package-2025.2a.4`; load fails if mounted manifest ≠ engine constant |
| `classification_service` | New proposals/approvals **write** `package_version=PACKAGE_VERSION`; responses **echo** stored `row.package_version` |
| Stale handling | `mark_proposals_stale_for_assessment` / SPA “stale” notice keyed to **assessment revision** (`superseded_stale`), not package bump |
| Portfolio | `_bucket_for_proposal` returns **`package_reassessment_required`** when `approved_local_pilot` and `proposal.package_version != PACKAGE_VERSION`; amount **not** counted as current Approved Green/Amber. `data_quality.prior_package_approvals_require_reassessment` surfaces presence. |
| SPA (`ClassificationPanel`) | Stale UX remains assessment-revision based; portfolio overview exposes the reassessment bucket read-only (no new classification workflow) |
| Approval engine | Checks methodology_version match to engine; does not auto-invalidate older-package rows — portfolio identification is the gate |

### 7.2 Live verification (2026-12-17)

After restarting isolated API on `:8010` with current `portfolio.py`:

- `GET /api/v1/pgt-taxonomy/portfolio/overview` → `classification_local_pilot.package_reassessment_required` = **36250000.50** PKR
- `data_quality.prior_package_approvals_require_reassessment` = **true**

Historical 2a.1/2a.2/2a.3 approvals are **identified for reassessment**, not silently treated as valid under 2a.4.

**Remaining product polish (not a methodology bypass):** SPA lacks a dedicated per-assessment “package superseded” banner; portfolio bucket + data_quality flag is the freeze-era control.

---

## 8. Engine layer checklist (DNSH / MSS / Red never OR-bypassed)

| Layer | Bypass by unused blocked SC alternative? |
|-------|------------------------------------------|
| Substantial contribution OR sibling | Yes — only if another alternative independently demonstrated |
| Eligibility | No |
| Red / exclusion | No (and not inferred from green failure) |
| Generic DNSH | No |
| Specific DNSH | No (empty ≠ pass without explicit N.A.) |
| MSS | No |

---

## 9. Alignment with 9C blockers register

| Blocker ID | 10A status |
|------------|------------|
| PGT-DISC-9C-E8-GRID-AVERAGE-THRESHOLD | Still open; correctly blocked in 2a.4 |
| PGT-DISC-9C-W3-PEPA-INCOMPLETE | Still open; green blocked; amber evaluable |
| PGT-DISC-9C-W4-AMBER-FLARING-RED-OVERLAP | Still open; amber blocked; green evaluable |
| PGT-DISC-03 (M7→M9) | Still open; M7 pathway blocked; other M7 OR paths OK |
| M2 / W5 incomplete | Confirmed non-classifiable for positive outcomes |

---

## 10. 10A conclusions

1. **Classifiable 20:** Package criteria spot-checked against PDF pages; matrix IDs match packages; numeric local contracts match printed thresholds; incomplete PDF clauses remain blocked without invent.
2. **Shared DNSH/MSS:** Aligns with Table 1/2 high-level content; texts verified present in PDF extracts.
3. **OR blocked-sibling logic:** Correctly ignores unused blocked alternatives only when an independent sufficient pathway is demonstrated; safeguards/Red/eligibility not bypassed.
4. **Restricted pathways:** E8/W3/W4/M7 restrictions encoded; E8 activity-level `restricted_pathways` stamp incomplete vs peers (behaviour OK).
5. **M2/W5:** Cannot positively classify/approve.
6. **Package-version reassessment:** Portfolio bucket **implemented and live-verified**; SPA per-assessment banner remains minimal polish only.

**Overall 10A methodology verification:** **PASS with documented gaps** (E8 activity-level `restricted_pathways` stamp consistency; SPA reassessment banner polish).

---

## Appendix A — Method notes

- PDF text extracted with `pypdf` from `PGT 2025.pdf` for package page ranges and Table 1/2 pages.
- Requirement string match used exact/normalized substring and token-overlap fallback; “too_short” rows are structural fragments only.
- Engine conclusions cross-read against `tests/test_pgt_9c_activity_coverage.py` OR/blocked pathway cases.
