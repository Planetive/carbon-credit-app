# PGT.1A — Official Source Register

**Date:** 2026-12-14  
**Status:** Documentation only. No tables, migrations, endpoints, screens, or classification rules were added to the product.  
**Folder:** Regulatory files used for this work now sit in `docs/pgt/sources/`, outside `src/` and outside the production bundle. Checksums are unchanged. Two unrelated files remain in `src/pgt document/` for manual removal.  
**Architecture constraint:** Follow `docs` phase-note practice and the PGT.0 discovery. A future module is registered in code, not by dropping files into this folder.

Checksums are SHA-256 of the files as stored. Page numbers for the taxonomy are the printed page numbers, which match the PDF page order.

## How to read a source

| Class | Meaning for later build work |
|---|---|
| Primary taxonomy | Defines eligibility, substantial contribution, DNSH, minimum social safeguards, and the traffic-light classes. |
| Primary instruction | Tells banks and DFIs to use the taxonomy. It does not replace the activity cards. |
| Supporting ESRM | Environmental and social due diligence under the 2022 manual. It informs minimum social safeguards. It is not a green-classification engine. |
| Future reporting | Green-banking monitoring. Out of the first classification build. |
| Not a PGT source | Present in the folder, and excluded from the methodology. |

## Register

### PGT-SRC-01 — Pakistan Green Taxonomy, 2025 Edition

| Field | Record |
|---|---|
| Title | Pakistan Green Taxonomy, 2025 Edition |
| Authority | Developed under the State Bank of Pakistan and the Ministry of Climate Change and Environmental Coordination, with the working group named in the acknowledgements. The disclaimer refers to “the issuing authority” and does not print a separate publisher line. Circular PGT-SRC-03 states that the Government of Pakistan has notified the taxonomy. |
| Date and version | 2025 Edition. The executive summary says the State Bank initiated the project in January 2024. No day-of-publication is printed on the taxonomy cover. |
| Filename | `docs/pgt/sources/PGT 2025.pdf` |
| Pages | 178 |
| Checksum | `a594b58aa9b58b6bf4b352be72137a7b0c56bb1600373de71da572856618e3b5` |
| Role | Primary taxonomy. This is the methodology. |

Applicable sections:

| Printed pages | Section |
|---|---|
| 2 | Disclaimer: guidance, not a substitute for law, and not investment advice |
| 4–5 | Contents, figures, and tables |
| 6–13 | Glossary and abbreviations |
| 14–15 | Executive summary, including activity counts |
| 17–22 | Purpose, uses, guiding principles, objectives, sectors |
| 23–25 | Substantial contribution, traffic lights, generic DNSH (Table 1) |
| 25–35 | Minimum social safeguards (Table 2) |
| 36–38 | Figures 1–4, alignment pathways |
| 39–103 | Climate change mitigation activity cards |
| 104–129 | Climate change adaptation activity cards |
| 130–153 | Land-use practices and tourism investments |
| 162 | Annex 3, eligibility and alignment (Figure 5) |
| 168–171 | Annex 5, building baseline and U-values |

### PGT-SRC-02 — Pakistan Green Taxonomy FAQs

| Field | Record |
|---|---|
| Title | Frequently Asked Questions, Pakistan Green Taxonomy (2025) |
| Authority | Annexure-II to SH&SFD Circular No. 06 (PGT-SRC-03). The FAQ file’s own cover does not name a separate issuer. |
| Date and version | Cover identifies the 2025 taxonomy. No separate publication date is printed in the FAQ. The circular date is 10 December 2025. |
| Filename | `docs/pgt/sources/PGT FAQ.pdf` |
| Pages | 10 |
| Checksum | `95dc9ae7e6b50627ed2aa485a45afe7045ddbc33fbe0950d7cc46cc83003d39f` |
| Role | Primary interpretation of purpose, use, sector counts, the traffic-light system, and emission scopes. Where a count or date differs from PGT-SRC-01, both statements are kept in the discrepancy register. |

Applicable sections: pages 2–6 (general taxonomy questions, including what a taxonomy is not); pages 7–10 (Pakistan-specific objectives, sector counts, traffic lights, Scope 1 and Scope 2, and lifecycle assessment).

### PGT-SRC-03 — SH&SFD Circular No. 06 of 2025

| Field | Record |
|---|---|
| Title | Pakistan Green Taxonomy |
| Authority | State Bank of Pakistan, Sustainable Housing and Sustainable Finance Department circular series SH&SFD. Addressed to the Presidents and CEOs of all banks and DFIs. Signed by Najm-us-Saqib Shabbir, Additional Director. |
| Date and version | 10 December 2025. Circular No. 06. |
| Filename | `docs/pgt/sources/SH_SFD_Circular_No_06.pdf` |
| Pages | 1. The PDF has no text layer. The text below was read from the rendered page. |
| Checksum | `9c75c06fbabc659b99a35f2fe227feb3bab8f1e9ab4be2fb45064cc0a9d1872f` |
| Role | Primary instruction. Banks and DFIs are advised to use the taxonomy as a reference for formulating and updating green banking policies. |

The circular attaches three annexures:

1. Annexure-I, the Pakistan Green Taxonomy (held here as PGT-SRC-01).
2. Annexure-II, the FAQs (held here as PGT-SRC-02).
3. Annexure-III, a web-based navigation tool. **That tool is not in the folder. It was not reconstructed.**

### PGT-SRC-04 — Generic Do No Significant Harm requirements

| Field | Record |
|---|---|
| Title | Table 1. Generic Do No Significant Harm (DNSH) Requirements |
| Authority | Part of PGT-SRC-01. There is no separate DNSH PDF in the folder. |
| Date and version | 2025 Edition, pages 23–25 |
| Filename | `docs/pgt/sources/PGT 2025.pdf` (same checksum as PGT-SRC-01) |
| Role | Primary taxonomy. Generic DNSH applies across activities. Activity cards add specific DNSH. |

The table covers climate change adaptation, sustainable use and protection of water resources, protection of healthy ecosystems and biodiversity, pollution prevention and control, promotion of circular economy, sustainable land management, and climate change mitigation.

### PGT-SRC-05 — Minimum Social Safeguards

| Field | Record |
|---|---|
| Title | Table 2. Minimum Social Safeguards Criteria |
| Authority | Part of PGT-SRC-01. There is no separate MSS PDF in the folder. |
| Date and version | 2025 Edition, pages 25–35 |
| Filename | `docs/pgt/sources/PGT 2025.pdf` (same checksum as PGT-SRC-01) |
| Role | Primary taxonomy. Safeguards are applied at entity level. Substantial contribution and DNSH are applied at activity level (Annex 3, page 162). |

Social core pillars in Table 2: good corporate governance; occupational health and safety; labour and working conditions; community engagement; indigenous and tribal communities; gender equality; land acquisition and involuntary resettlement; cultural heritage protection; non-discrimination, diversity and equal opportunity; modern slavery (forced labour, bonded labour, child labour, human trafficking, and domestic servitude).

Table 2 points to the State Bank ESRM Implementation Manual and the Environmental and Social Due Diligence Risk Assessment Tool. Those are PGT-SRC-06 and PGT-SRC-07. Pointing to them does not turn ESRM risk scoring into a taxonomy result.

### PGT-SRC-06 — ESRM Implementation Manual, 2022

| Field | Record |
|---|---|
| Title | Environmental and Social Risk Management Implementation Manual |
| Authority | Infrastructure, Housing, and SME Finance Department, State Bank of Pakistan. PDF title property: `Annex-1 ESRM Implementation Manual.pdf`. |
| Date and version | 2022, as printed on the cover. |
| Filename | `docs/pgt/sources/ESRM Implementation Manual.pdf` |
| Pages | 78 |
| Checksum | `d6f8ffd591f3ede486ae82ed5540d5ee1b5e6c5fa48401d75c685d113cb090da` |
| Role | Supporting ESRM guidance. It is the due-diligence manual cited by the taxonomy’s social safeguards. It is not the Pakistan Green Taxonomy and it does not classify Green, Amber, or Red. |

Inspected portions: cover; contents and definitions (front matter); applicability by loan category (manual pages 1–4); the statement that banks and DFIs report with the Green Banking Monitoring and Evaluation Reporting Template, called Annex M (manual pages 15–18); Annex A exclusion-list opening. Several later pages extract poorly because of the layout. Annex bodies were not reconstructed beyond what the text layer contained.

The manual screens proposals against an exclusion list and, where the category requires it, an environmental and social due diligence checklist. Full ESRM risk scoring stays outside the first PGT classification build.

### PGT-SRC-07 — ESRM Excel-based ESDD Risk Assessment Tool

| Field | Record |
|---|---|
| Title | Environmental and Social Due Diligence (ESDD) Risk Assessment Tool |
| Authority | The workbook guide is written for bank risk managers. The filename corresponds to IH&SMEFD Circular No. 12 of 2022, Annex II. The 2022 manual calls the Excel checklist Annex B. Both labels are recorded. Neither label was changed to match the other. |
| Date and version | 2022, from the filename and the manual year. No separate version cell was printed in the sheets that were read. |
| Filename | `docs/pgt/sources/IHSMEFD-2022-CL12-Annex-II.xlsx` |
| Sheets | User Guide; ESDD Checklist; Glossary of terms |
| Checksum | `238c6b48f4bcbabf0c43f48924168d7cbebde5f4914a0f226490cf266b24f355` |
| Role | Supporting ESRM tool. Answers are options (a) through (d), including “not applicable”. The checklist can produce an environmental and social risk rating. That rating is not a taxonomy alignment. |

### PGT-SRC-08 — Green Banking Monitoring and Evaluation Reporting Template

| Field | Record |
|---|---|
| Title expected | Green Banking Monitoring and Evaluation Reporting Template (Annex M of the ESRM manual) |
| Status | **The complete template is not in the folder.** |
| What the manual says | PGT-SRC-06, manual pages 15–18: banks and DFIs use Annex M for annual self-evaluation and reporting to the State Bank. |
| Partial file found | `docs/pgt/sources/ESRM Implementation Manual 1.pdf`, 5 pages, checksum `a231e2519131c1683613f20e4bd979679c95bde7ab21f18060f94f797a2edf8e`. Running header: “Environmental and Social Risk Management Implementation Manual”. Printed page numbers 66–70. Content is an indicator grid (aspect, indicator, yes / no / not applicable, qualitative and quantitative items), including green banking office, exclusion list, due diligence, financing products, and disclosure. |
| Role if later confirmed | Future reporting. It does not decide taxonomy alignment. |

The five-page file is not treated as Annex M. The filename, the header, and the page numbers do not identify it as the complete reporting template.

### PGT-SRC-09 — Pakistan Green Taxonomy Compass

| Field | Record |
|---|---|
| Title | Taxonomy Compass |
| Authority | State Bank of Pakistan. The online tool is published at `https://pgt.sbp.org.pk/Compass/Index`. The file in this folder is an export of that index. |
| Date and version | Export created 2026-12-14 09:44 UTC (`pdfmake`). Portal inspected the same day. |
| Filename | `docs/pgt/sources/Taxonomy_Compass.pdf` |
| Pages | 8 |
| Checksum | `960490dc47392492f8b02e08e10e1af82da96d0e683469822168346b55326061` |
| Role | Additional verification of activity codes, titles, sectors, pathway columns, and SDG numbers. It does not replace PGT-SRC-01. |

The export is an activity index. Each row has a sector, title, code, SDG numbers where printed, and one marked column: climate change mitigation, climate change adaptation, or multiple environmental objectives. It does not print Green, Amber, Red, or DNSH tests.

On 2026-12-14 the portal page loaded the column headings and the empty criteria sections (Green, Amber, Red, and specific DNSH). The activity rows are loaded dynamically and were not in the static page. Those missing rows were not reconstructed from the portal. The PDF export is the Compass content used for verification.

Parsed marks in the export: 55 mitigation, 77 adaptation (including WAS3), and 17 multiple-objective rows (7 land-use groups and 10 tourism subactivity rows coded N.A.).

## Files in the folder that are not methodology sources

| File | Why it is excluded |
|---|---|
| `src/pgt document/Doc1.pdf` | Left in place. It is a national identity card, not a taxonomy source. It was not opened again in PGT.1B. Remove it manually. |
| `src/pgt document/IPCC_AR6_WGI_Errata.pdf` | Left in place. 33 pages, title “Errata”, checksum `3894b028c7df8b4791b1052f44eb4604aa502e1d4b99e19fa504aaf3014935b9`. It is not a Pakistan Green Taxonomy source and was not used. Remove it manually if it should not stay in the tree. |

## Source hierarchy for later work

1. Activity cards, Table 1, Table 2, and Annex 3 in PGT-SRC-01 decide classification.
2. PGT-SRC-02 explains use, scopes, and counts. A conflict with the edition stays open.
3. PGT-SRC-03 sets the regulatory setting: a reference for green banking policies, with the edition and the FAQ attached.
4. PGT-SRC-06 and PGT-SRC-07 support social and environmental due diligence. Their scores do not become Green, Amber, or Red.
5. PGT-SRC-08, once a complete file exists, supports reporting. It is not part of classification design.
6. PGT-SRC-09 checks the activity index. Where it differs from an activity card, the card remains the methodology.
