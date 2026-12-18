# PGT.7 — Reporting and exports

Individual assessment and portfolio reports inside the existing PGT module. Every classification-derived export is labelled **Local Pilot — Not Reportable**. Pilot approvals are never presented as official classifications.

## Official sources reviewed (boundary only)

| Source | Relevance to this module |
|--------|--------------------------|
| Pakistan Green Taxonomy 2025 (Annex 3) | Defines eligibility vs alignment conceptually; does not supply a bank disclosure template implemented here |
| Official PGT FAQs | Clarifies Scope 1/2 vs lifecycle and sector navigation; not a reporting template |
| SH&SFD Circular No. 06 of 2025 | Advises banks/DFIs to use PGT as a **reference guide** for green-banking policies; **does not prescribe** an alignment-ratio reporting template |
| Local `docs/pgt/sources/*` | Same boundary: no invented official SBP reporting form |

**Regulatory restriction:** this module does **not** invent official reporting templates and does **not** describe internal coverage metrics as regulatory alignment ratios.

## Endpoints

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/v1/pgt-taxonomy/assessments/{id}/report` | Assessment report JSON |
| GET | `/api/v1/pgt-taxonomy/assessments/{id}/report/export?format=pdf\|xlsx` | Assessment PDF/Excel |
| GET | `/api/v1/pgt-taxonomy/portfolio/report` | Portfolio report JSON |
| GET | `/api/v1/pgt-taxonomy/portfolio/report/export?format=pdf\|xlsx` | Portfolio PDF/Excel |

Authorization matches portfolio view access. Tenant isolation follows FORCE RLS / org context. Unauthenticated export returns 401/403.

## Individual assessment report contents

- Borrower and financing details
- Economic activities and allocations
- Activity eligibility
- Green and Amber technical screening responses
- Generic and specific DNSH
- Minimum Social Safeguards
- Quantitative measurements and context
- Proposed classification and approval history
- Outstanding requirements and methodology limitations
- Evidence register (metadata only; document bytes confidential)
- Methodology, evaluation package and engine versions

## Portfolio report contents

- Reporting year, currency and amount basis
- Total, assessed and unassessed financing
- Assessment coverage (explicitly internal — not a regulatory ratio)
- Local-pilot classification breakdown
- Sector and activity breakdown
- Financing reconciliation (exclusive roles)
- Outstanding assessments and evidence
- Data-quality limitations
- Methodology and reporting boundary

Exported portfolio totals are echoed from the same aggregation as `GET /portfolio/overview`.

## Export formats

- **Excel (openpyxl):** structured worksheets, decimal money cells, methodology notes, traceable assessment IDs
- **PDF (reportlab):** Rethink Carbon branding, tables, page numbers, Local Pilot banner and reporting boundary

UI: Portfolio Overview PDF/Excel buttons; Assessment Evidence & Review step export actions.

## Sample artefacts

| File | Description |
|------|-------------|
| `docs/pgt/exports/7/pgt7-portfolio-2025-PKR-local-pilot.pdf` | Portfolio PDF sample |
| `docs/pgt/exports/7/pgt7-portfolio-2025-PKR-local-pilot.xlsx` | Portfolio Excel sample |
| `docs/pgt/exports/7/pgt7-assessment-E1-*-local-pilot.pdf` | E1 assessment PDF sample |
| `docs/pgt/exports/7/pgt7-assessment-E1-*-local-pilot.xlsx` | E1 assessment Excel sample |
| `docs/pgt/PGT_7_TEST_RESULTS.json` | Export verification |
| `docs/pgt/screenshots/7/pgt7-01-portfolio-green-kpis.png` | 2025 KPIs + PDF/Excel + fixture filters |
| `docs/pgt/screenshots/7/pgt7-02-reconciliation-green.png` | Non-zero Green + balanced reconciliation |
| `docs/pgt/screenshots/7/pgt7-03-demo-drilldown-methodology.png` | Demo pilot labels + integrity notes |
| `docs/pgt/screenshots/7/pgt7-04-assessment-export-actions.png` | Assessment Export PDF/Excel actions |

## Verification coverage

- Tenant isolation on assessment report
- Export authorization
- Selected-year and currency isolation
- Financial reconciliation balanced flag
- Stale / fixture filters inherited from portfolio overview
- Exported totals match backend aggregation response
- Missing amounts remain distinct from zero (portfolio integrity layer)
- Evidence register omits binary content
