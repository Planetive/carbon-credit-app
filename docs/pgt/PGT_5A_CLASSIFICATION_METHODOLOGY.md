# PGT.5A — Scientific methodology and classification rule validation

**Phase:** Regulatory and scientific validation. Not a UI build. Not an automated classifier.  
**Frozen runtime (unchanged):** `pgt-methodology-2025.2a` at `carbon-credit-backend/fastapi_app/pgt/data/methodology-2025.2a.json` (`executable: false`, `classification_enabled: false`).  
**Candidate decision-rule package:** `pgt-decision-rules-2025.2a-candidate.1` (`docs/pgt/PGT_5A_RULE_CANDIDATE.json`).

## Result

The catalogues and frozen package support a future evidence questionnaire and a **separately versioned** candidate decision-rule specification. They do **not** support automated Green / Amber / Red alignment. Scientific accuracy is preferred over artificial automation coverage.

| Metric | Count |
|---|---|
| Listed economic activities | 146 (mitigation 55, adaptation 77, land-use groups 7, tourism 7) |
| Land-use practice entries | 104 (edition states 101; PGT-DISC-14 open) |
| Frozen requirements reviewed | 1,593 |
| Source-verified (text or visual basis on requirement) | See matrix / candidate counts |
| Automatically evaluable candidate rules | 72 |
| Manual / expert-judgement rules | 1,351 |
| Blocked rules | 29 |
| Non-question coverage / structure rows | 141 |
| Unverified against missing Annexure-III | Presentation-only items; see unresolved note |

Companion artefacts:

| File | Role |
|---|---|
| `PGT_5A_DECISION_RULE_SCHEMA.json` | Machine-readable rule schema |
| `PGT_5A_RULE_CANDIDATE.json` | Versioned candidate rules (not executable) |
| `PGT_5A_RULE_VALIDATION_MATRIX.csv` | Coverage matrix by rule |
| `PGT_5A_CLASSIFICATION_TEST_CASES.json` | Expected decision cases for pilots |
| `PGT_5A_UNRESOLVED_CRITERIA.md` | Discrepancy isolation |

## 1. Authoritative sources

Validated against original files in `docs/pgt/sources/` and the discrepancy / pathway / classification notes under `docs/`, not against extracted JSON alone.

| Source | Use in 5A |
|---|---|
| PGT 2025 Edition | Primary methodology: pathways, cards, Table 1 DNSH, Table 2 MSS, Annex 3 alignment, Annex 5–7, tourism Box 3 / Table 6 |
| Official FAQs | Scope 1/2 default, lifecycle clarification, sector counts |
| SH&SFD Circular No. 06 | Instruction to banks/DFIs; does not replace cards |
| Generic DNSH / MSS / transversal / land-use / tourism sections | Pathway-specific rules |
| Taxonomy Compass export | Cross-check pathway marks and SDGs; does not override card text |

**Unavailable:** Circular Annexure-III web navigation tool. Affected presentation clarifications stay unverified against that annexure.

Research catalogues in `docs/pgt/pgt-2025-*.json` and `docs/PGT_METHODOLOGY_DISCREPANCY_REGISTER.md` were used as indexes into the PDFs. Where research JSON and a rendered card conflict, the card governs and the discrepancy register records the conflict.

## 2. Regulatory rule inventory

Every frozen requirement was inventoried into the candidate package with:

- Official activity / practice code where applicable  
- Official text as retained in the frozen package  
- Source id and printed pages  
- Assessment pathway / layer (screening, generic DNSH, specific DNSH, MSS)  
- Contribution-class hint from research (Green / Amber / Red / practice / tourism labels) — **hint only, not an alignment result**  
- Obligation and child logic (`all` / `any` / `one_of` / …)  
- Threshold, unit, formula, emissions boundary when the research catalogue recorded them as printed  
- Evaluation mode, discrepancy ids, evidence constraints  

Mandatory vs recommended language follows the printed obligation. Illustrative and explicitly not-applicable rows are preserved and are not forced into pass/fail questions.

Transversal adaptation criteria (pages 126–129) remain available as an **entry route** for activities that are not one of the 146 listed cards. Passing transversal criteria does not create a listed card and does not equal alignment (Annex 3).

## 3. Machine-readable decision rules

Schema: `PGT_5A_DECISION_RULE_SCHEMA.json`.  
Candidate: `PGT_5A_RULE_CANDIDATE.json` version `pgt-decision-rules-2025.2a-candidate.1`.

Evaluation modes:

| Mode | Meaning |
|---|---|
| `automatically_evaluable` | Printed numeric/percentage comparison with operator and unit; no blocking discrepancy; still **does not** set alignment |
| `manual_judgement` | Narrative, risk/resilience, expert-tagged, or dual-label criteria |
| `blocked` | Open official conflict; no silent choice |
| `unverified` | Verification basis unresolved |
| `non_question` | Coverage markers / structure rows that are not assessment questions |

Design bans (enforced in package metadata):

- No invented numerical thresholds for narrative criteria  
- No reversing printed operators  
- No PCAF-attributed emissions as activity performance inputs  
- No invented emission factors or formulas  
- Document upload/review alone does not satisfy a rule  
- `executable: false` and `classification_enabled: false`

## 4. Scientific calculation integrity

For quantitative candidate rules the package records, when present in research extraction:

- Threshold operator and value **as printed** (`do_not_reverse`)  
- Unit string as printed  
- Formula status / value when the card states one  
- Emissions boundary status / value when stated  
- Named standards (for example ISO 14067 / 14064-1) as provenance requirements, not as implemented calculators  

Measure kinds used for inventory (not as a substitute calculator): qualitative; percentage; emissions intensity or efficiency; lifecycle emissions; absolute or intensity emissions; quantitative other.

**Distinctions retained**

| Concept | Treatment |
|---|---|
| Absolute emissions | Only where the card states an absolute measure |
| Emissions intensity | Intensity units (for example tCO2e/t, gCO2e/kWh) |
| Energy efficiency | Efficiency / kWh measures as printed (for example W7) |
| Lifecycle emissions | Only where the card requires lifecycle language; Scope conflict → blocked (PGT-DISC-07) |
| PCAF attribution | Explicitly excluded as a substitute for activity thresholds |

Missing measured value or missing unit → `insufficient_information`, never an automatic compliant or non-compliant outcome.

## 5. Classification logic by pathway

Shared Annex 3 order (pages 36–38, 162):

1. Listed eligibility **or** transversal adaptation entry (not a silent not-listed rejection).  
2. Substantial contribution for **that** pathway only (Green and Amber stay distinct; Red is stored as Red).  
3. Generic DNSH (Table 1) and specific DNSH where the card/annex requires it.  
4. Entity-level MSS (Table 2).  
5. Alignment **only** when contribution, applicable DNSH, and MSS are all demonstrated.

Automatic / direct eligibility is a **contribution** result only. It never skips DNSH or MSS.

### Climate change mitigation

Figure 1; 55 cards. Contribution from Green / Amber / Red branches as printed. “One of” / “any of” allows an alternative branch; unmarked lists are not converted into OR. Amber sunsets stay on the card’s schedule except where PGT-DISC-02 blocks M1/M4 date automation.

### Climate change adaptation

Figure 2 / Box 2; 77 cards including WAS3. Modes: metric/threshold; risk-and-resilience evidence; automatically eligible (contribution only); transversal pages 127–129. Specific DNSH only where printed (for example WA1–WA6, ICTA1). WA4 high-carbon-stock sentence blocked (PGT-DISC-09).

### Land use

Figure 3; groups A1, A2, F.1, F2, F3, FA1, FA2 with 104 practice entries. Practice classification (basic / intermediate / advanced / transitional / additional eligible / ineligible) is contribution-side. Grouped `condition_logic` is preserved. Table 8 and Annex 6 plan automatic scoring blocked (PGT-DISC-17/18).

### Tourism

Figure 4 / Table 6; TO1–TO7. Construction cross-references B1–B4 DNSH by reference. Deforestation demonstration is mandatory. National-strategy alignment is not a closed mandatory set of four names (PGT-DISC-20).

### Transversal adaptation

Available when the activity is not listed, and also usable alongside listed adaptation. Pass ≠ listed eligibility. Pass ≠ alignment.

### Requirement outcome vocabulary

| Outcome | Meaning |
|---|---|
| Requirement satisfied | Printed test met with evidence |
| Requirement not satisfied | Evidence shows the printed test fails |
| Insufficient information | Answer or measurement missing |
| Pending evidence | File expected, not yet cleared for use as evidence |
| Expert review required | Wording needs a person |
| Methodology blocked | Open official conflict |
| Valid non-applicability | Printed condition not triggered, reason stored |

## 6. Discrepancy handling

All twenty register entries (`PGT-DISC-01` … `20`) were revisited against PGT-SRC-01/02. Resolutions occur **only** where the register already records confirmed non-conflicts or extraction corrections. Open conflicts remain blocked or expert-review in the candidate package. See `PGT_5A_UNRESOLVED_CRITERIA.md`.

The frozen `pgt-methodology-2025.2a` file was not modified. The candidate package is a separate version.

## 7. Validation matrix and pilots

Matrix: `PGT_5A_RULE_VALIDATION_MATRIX.csv` (one row per frozen requirement).

### Coverage summary (candidate generation)

| Evaluation mode | Rules |
|---|---|
| Automatically evaluable | 72 |
| Manual judgement | 1,351 |
| Blocked | 29 |
| Non-question | 141 |
| **Total** | **1,593** |

### Representative pilots

| Pilot | Pathway | Why selected |
|---|---|---|
| M1 basic chemicals | Mitigation | Intensities + blocked Amber sunset / lifecycle |
| M2 cement | Mitigation | Dual particulate labels |
| M9 building equipment | Mitigation | U-value inequality conflict |
| E3 hydropower | Mitigation | Power-density / lifecycle branch |
| W7 water systems | Mitigation | Multi-year intensity schedule |
| T4 transport infrastructure | Mitigation | Waste floor vs recommended schedule |
| WA4 nature-based systems | Adaptation | Blocked HCS sentence |
| WAS3 early warning | Adaptation | Automatic eligibility (contribution only) |
| A1 / FA1 land use | Land use | Practice logic + Annex 6/7 |
| TO1–TO7 | Tourism | Deforestation vs strategy wording |
| Unlisted + transversal | Adaptation entry | Non-listed pathway |
| Entity MSS | Safeguards | Recommended monitoring vs mandatory DD |

Expected cases: `PGT_5A_CLASSIFICATION_TEST_CASES.json`. Every expected classification or requirement outcome cites PGT-SRC-01/02 pages or a discrepancy id.

## 8. Worked examples (requirement-level)

### Example A — W7 Amber intensity (automatically evaluable candidate)

Printed schedule on page 96: net energy consumption thresholds for 2028 / 2030 / 2035. The candidate retains three comparisons. A 2030 measurement of 0.7 kWh/m³ is assessed only against the 2030 printed line, with the printed operator. It is not collapsed into a single sunset year.

### Example B — M1 Amber sunset (blocked)

Footnote 4 (page 23) states 2035 for basic chemicals; the M1 card (page 42) states 2030. The candidate marks the Amber end-date branch `blocked`. No year is chosen.

### Example C — WAS3 automatic eligibility (contribution only)

The card states automatic eligibility. Contribution may be recorded as demonstrated by that statement. Generic DNSH and entity MSS remain open until answered. Alignment stays undetermined while those layers are open.

### Example D — Document upload

A clean, reviewed PDF linked to a requirement does not flip that requirement to compliant. The questionnaire answer and printed test remain separate from PGT.4B evidence management.

## 9. Readiness for PGT.5B

| Ready | Not ready |
|---|---|
| Evidence questionnaire against frozen requirements | Automated alignment engine |
| Candidate rule schema and inventory for engine design | Enabling `classification_enabled` on the frozen package |
| Pilot test cases for threshold, missing data, blocked branches, failed MSS | Portfolio alignment ratios |
| Explicit blocked / expert lists for issuer clarification | Silent resolution of PGT-DISC-02/03/07/09/17/18/20 |

**PGT.5B gate:** proceed only to implement **non-classifying** questionnaire evaluation aids or issuer-clarification workflows that consume the candidate package, without flipping `classification_enabled` and without treating blocked rules as decidable.

## 10. Restrictions observed

- No automated classification enabled  
- Frozen methodology package not modified  
- No portfolio alignment ratios  
- No changes to PCAF, GHG, financing, evidence, banking dashboard, Noventra, or management preview  
- No migrations, commits, pushes, or deploys  

Scientific accuracy takes priority over 100% automation coverage.
