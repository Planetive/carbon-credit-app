# Rethink Carbon — CEO Briefing Draft

**Prepared:** 11 November 2026  
**Audience:** CEO (client, partner, and buyer conversations)  
**Basis:** Read-only investigation of frontend `carbon-credit-app` (`main` @ `6314e7f`) and backend `carbon-credit-backend` (`main` @ `4999b93`), plus public API health check and prior same-day UI observations.  
**Companion:** Detailed citations in `docs/RETHINK_CARBON_PRODUCT_EVIDENCE_AUDIT.md`. Meeting card: `docs/RETHINK_CARBON_CEO_QUICK_REFERENCE.md`.

**How to read this document**

- Statements without a provisional mark are grounded in code, tests, docs, or observed UI.
- **[Provisional]** = reasonable business inference or incomplete deployment proof.
- **[Roadmap / not released]** = visible in development or marketing, not safe to promise as live.

---

## Essential overview (read this first)

### One-sentence description

Rethink Carbon is Planetive’s climate software platform for measuring organisational greenhouse-gas emissions, assessing financed emissions for financial institutions, checking sustainability disclosure readiness, and exploring climate project and market data — with Planetive advisory available where judgement and delivery are required.

### 30-second explanation

Clients use Rethink Carbon to replace fragmented spreadsheets with structured workflows: enter activity and portfolio data, run methodology-aligned calculations for corporate footprints and PCAF financed emissions, complete a 22-question disclosure-readiness check, and export reports. Explore catalogs support research. Some modules — including Use of Proceeds portfolio save, securitization calculations, Supply Chain Intelligence, generative AI, and integrated Digital MRV — are preview, stubbed, or still in development and should not be sold as complete.

### Two-minute CEO explanation

**Why it exists.** Organisations and banks need consistent, explainable climate numbers for internal decisions, investor and lender conversations, and preparation for disclosure — without starting from blank spreadsheets every year.

**What it is today.** A web application (Rethink Carbon) plus API and database, operated alongside Planetive’s advisory work. Access is currently tightly controlled (allowlisted company users and Planetive emails).

**Who buys vs who uses.** Buyers are typically sustainability, risk, CFO/finance sponsors, or bank climate leads. Day-to-day users are ESG analysts, carbon accountants, portfolio teams, and advisors working with client data.

**What works now (demonstrate with confidence).**

1. **Corporate carbon accounting** — EPA and UK/DESNZ pathways for core Scope 1 sources, location-based Scope 2 electricity and heat/steam, and selected Scope 3 categories, with exports and clear “partial” labelling when the inventory is incomplete. Purchased cooling and market-based electricity are not included yet.
2. **Financed and facilitated emissions** — core PCAF asset classes with server-side calculation and portfolio records (when the authoritative backend path is enabled).
3. **ISSB/IFRS-style readiness self-assessment** — 22 questions; completion % is not the same as the readiness score; neither is an official filing.
4. **Portfolio counterparties and climate-risk scenario workspace** with exportable PDFs.
5. **Explore** — global projects, CCUS, BESS, markets, country emissions as research catalogs.
6. **Project drafting** — wizard and indicative financial screens (not credit issuance).

**What to treat carefully.**

- **Use of Proceeds:** preview calculate yes; official portfolio save still off.
- **Securitization:** structure drafting in development; **not released**; no emissions calculated yet.
- **MRV:** Preview cards open external apps; CCUS MRV Coming Soon.
- **Supply Chain Intelligence:** not available (restricted stub).
- **AI Assistant:** guided mock recommendations, not a live AI model.
- **ESG topic forms:** useful questionnaires; stored in the browser, not an audit system of record.
- **Website claims** about AI, real-time monitoring, predictive analytics, ERP ingestion, audit-ready assurance, and “50+ countries” clients are stronger than the software evidence — use the safe wording in Part 8 of the evidence audit.

**Software vs advisory.** Software structures data entry, calculation, and export. Advisory fills methodology choices, data gap remediation, interpretation, board narrative, and anything that requires professional judgement or third-party assurance. Modular pricing copy already frames “self-serve + advisory when required.”

**Primary positioning supported today:** combination of **corporate emissions management** and **financial-institution portfolio assessment**, plus **ESG disclosure readiness** and **research/explore**. Project development tools and MRV are earlier / partial. Full “enterprise climate operating system” language is future ambition.

---

## Part 1 — Product identity and purpose

### Core customer problem

Climate and financed-emissions work is still often done in disconnected spreadsheets, with unclear factor versions, weak handoffs between sustainability and finance, and difficulty explaining whether a number is complete, provisional, or ready for external scrutiny.

### Value proposition (grounded)

- One place to run **structured GHG and PCAF calculations** with methodology labels and partial/complete honesty.
- **Repeatable workflows** for assessments, counterparties, and exports.
- A **readiness lens** before disclosure programmes escalate.
- Access to **reference catalogs** for projects and markets.
- A path to combine **platform + Planetive expertise** rather than software-only or consulting-only.

### Capabilities: software / advisory / both

| Capability | Primarily |
|---|---|
| Activity entry, factor application, PCAF formulas, exports | Software |
| Choosing boundaries, filling data gaps, board storytelling, assurance readiness | Advisory |
| UoP overlap judgement, sub-sovereign data sourcing, factor approval, securitization design | Both (software assists; experts decide) |
| Carbon credit registration / issuance / sale | Neither as a completed product — **[Roadmap / external process]** |

---

## Part 2 — Module map for executives

| Module | Client value in plain language | Status for CEO conversations |
|---|---|---|
| Impact Overview | Snapshot of emissions and readiness | Available to allowlisted users; totals often “partial” |
| EPA / DESNZ calculators | Measure operational footprint | Core capability; known exclusions |
| Financed / facilitated emissions | Bank portfolio climate impact | Core PCAF classes; backend-authoritative |
| Use of Proceeds | Green/labelled financing look-through | **Preview only** — do not promise portfolio reporting |
| Securitization | Structured product financed emissions | **[Roadmap / not released]** |
| Portfolio & exposures | Counterparty book | Available in FI workflows |
| ESG readiness (22Q) | Disclosure maturity self-check | Available; not a filing |
| ESG Management topics | Topic questionnaires | Available as forms; browser storage limitation |
| Climate risk scenarios | Scenario narrative / PDF | Available as decision support |
| Explore catalogs | Research | Available to authenticated users |
| Project wizard | Opportunity screening | Indicative only |
| MRV | Asset monitoring | **Preview / Coming Soon** |
| Supply Chain Intelligence | Supplier intelligence | **Not available** |
| AI Assistant | Project matching help | **Guided demo, not generative AI** |
| Admin / org settings | Access control | Available with caveats |

Full inventory with evidence: Evidence Audit §3.

---

## Part 3 — Uncertainty areas (resolved for briefing)

| Topic | Tell clients… |
|---|---|
| Cooling & market-based Scope 2 | Not calculated yet; results say so. |
| UoP | Preview yes; save to portfolio not yet. |
| SSP | Not released. |
| Factor library | Controlled approval design exists; only a narrow DESNZ set is a candidate for approved use today — confirm live DB with engineering before promising. |
| Double counting (financed) | Designed around financing-instance identity; year-aware uniqueness depends on a prepared migration — ask engineering if live. |
| Partial labels | Intentional honesty; inventories are usually partial. |
| Sovereign / regional debt | Needs GDP and emissions inputs; regional figures must be user-supplied with sources — we do not invent them from national totals. |
| ESG scores | Completion ≠ readiness ≠ “ESG performance rating.” |

---

## Part 4 — Customer segments and use cases

**Recommended target segments (supported by product design):** corporate sustainability/ESG teams; banks and FIs; investment/portfolio climate teams; Planetive advisors delivering with clients.  
**Evidenced existing customers:** allowlist includes specific organisational emails (Majeed Fabrics IT; Mari Energies contact) and Planetive staff — treat as **access evidence**, not a published customer list. Do not invent adoption numbers.

| Segment | Buyer vs user | Trigger | Main problem | Relevant modules | Must provide | Gets back | May not fit if… |
|---|---|---|---|---|---|---|---|
| Corporate ESG | CSO/Head of Sustainability buys; analysts use | First footprint, lender request, disclosure prep | Spreadsheet chaos / incomplete Scope 3 | Calculators, dashboard, readiness, exports | Activity data, org boundary | Partial inventory, readiness gaps | Need full Scope 3 or market-based claims tomorrow |
| CFO / leadership | Buyer/sponsor | Board risk / finance narrative | Trustworthy numbers | Dashboard, PDFs, readiness | Sponsorship + data owners | Decision pack inputs | Expect automated ERP ingestion |
| Banks / FIs | Climate/risk lead buys; analysts use | PCAF programme, regulator/investor pressure | Financed emissions methodology | Portfolio, PCAF, UoP preview, facilitated | Exposures, counterparty data | Financed/facilitated tCO₂e, DQ scores | Need live reportable UoP/SSP now |
| Investment teams | Portfolio lead | Fund climate reporting | Look-through emissions | PCAF, Explore | Holdings data | Financed estimates | Expect trading/offset marketplace |
| Project developers | Developer / sponsor | Screen opportunities | Feasibility clutter | Wizard, Explore, AI wizard (demo) | Project assumptions | Indicative NPV/IRR, catalog matches | Expect registry issuance in-app |
| Ops / asset managers | Ops lead | MRV / monitoring | Evidence collection | MRV previews | Asset access | External preview tools | Need integrated in-platform IoT today |
| Consultants / Planetive | Delivery lead | Client delivery | Repeatable method | All core modules | Client data under NDA | Structured workflows | Client outside allowlist without onboarding |

---

## Part 5 — End-to-end journeys (hypothetical)

### A. Company measuring operational emissions

1. **Onboarding:** account provisioned (self-registration disabled); company email allowlisted **[current access model]**.  
2. **Setup:** organisation; reporting period; Scope 1 source screening.  
3. **Data:** fuels, vehicles, refrigerants, electricity, heat/steam, selected Scope 3.  
4. **Calculate:** EPA or DESNZ path; server-authoritative where enabled.  
5. **Review:** results show partial/provisional as needed.  
6. **Report:** CSV/PDF export.  
7. **Stops / support:** cooling & market-based; incomplete Scope 3; methodology judgement → advisory.

### B. Bank assessing financed emissions

1. Create counterparties and exposures.  
2. Select asset class and PCAF option; enter financial and emissions inputs.  
3. Backend calculate; save reportable result when JWT path enabled.  
4. Aggregate portfolio with duplicate controls.  
5. **UoP:** may preview only. **SSP:** not available.  
6. Export portfolio PDF.  
7. Repeat by reporting year (confirm year-aware uniqueness live).

### C. Disclosure readiness

1. Complete 22-question readiness check; save draft; submit when complete.  
2. Review readiness %, bands, red flags; export PDF.  
3. Use topic questionnaires optionally (browser-local).  
4. **Does not** produce IFRS S1/S2 filings or assurance opinions.

### D. Project developer screening

1. Explore catalogs and/or project wizard.  
2. AI Assistant returns fixed example matches (do not describe as generative AI).  
3. Indicative financial results.  
4. **Stops before** validation, verification, issuance, brokerage.

### E. Asset operator considering MRV

1. Open MRV Modules; see Preview / Coming Soon.  
2. May open external preview apps or complete needs questionnaire (start CTA coming soon).  
3. **Not** an in-platform continuous IoT verification suite today.

---

## Part 6 — Methodologies, data, and trust (CEO language)

- **Activity data** = what happened (litres, kWh, km, spend).  
- **Emission factors** = kg or t CO₂e per unit of activity.  
- **Attribution factors** (finance) = share of a counterparty’s emissions attributed to the financing.  
- **tCO₂e** = tonnes of carbon dioxide equivalent.  
- Calculations are **deterministic formulas**, not AI guesses.  
- Results are **estimates** for management use unless a third party verifies them.  
- **Alignment** with GHG Protocol / PCAF / ISSB-style questions ≠ **regulatory compliance certificate** ≠ **independent assurance**.  
- Always distinguish: methodological alignment, reporting support, compliance, certification, assurance.

---

## Part 7 — Technology and delivery (CEO-safe)

- Web app + API + database; organisation-scoped data in application logic.  
- Roles and permissions exist; route-level permission gates are incomplete — access today also relies on email allowlisting.  
- Hosting docs mention Vercel (frontend) and conflicting API hosts; production API hostname in use is `api.rethinkcarbon.io` (health checked 11 Nov 2026).  
- Do **not** claim SOC 2 / ISO / “AWS means secure” without certificates.  
- Backups and monitoring: recommended in runbooks; **not verified as operating**.  
- Onboarding needs org setup, user invites, methodology choice (EPA vs UK), and data collection plan.  
- Customisation: modular by workflow; no evidenced self-serve entitlement tiers tied to SME/Medium/Enterprise packages.

Sensitive infrastructure detail belongs with engineering, not client slides.

---

## Part 8 — Commercial positioning

### Versus spreadsheets (qualitative only)

The platform provides structured forms, shared calculations, methodology labels, partial/complete honesty, portfolio identity controls, and repeatable exports. Do **not** quote invented time or cost savings.

### Packages (named, unpriced)

From the Pricing page: **SME**, **Medium**, **Modular** (self-serve + advisory), **Enterprise**. No fixed prices in product; quotes after scoping. FAQ claims 1–2 week onboarding for most teams — treat as **marketing**, confirm per deal.

### What software does *not* do

Register, validate, verify, or issue carbon credits; guarantee financial returns; replace auditors; auto-ingest ERP without scoped integration work.

---

## Part 9 — Client conversation guide

### Opening pitch

“Rethink Carbon helps your team measure operational and financed emissions in structured, explainable workflows, and see how ready you are for sustainability disclosure — with Planetive advisors available when the judgement calls need people, not just software.”

### Segment-specific one-liners

- **Corporate:** “Start with a partial-but-honest inventory and a clear readiness gap list.”  
- **Bank:** “Run PCAF financed and facilitated calculations with instance-level controls; UoP is in preview.”  
- **Developer:** “Screen opportunities and catalogs; credit issuance stays outside the platform.”  
- **Ops:** “MRV is preview via specialised apps; we can scope what ‘live’ means for your assets.”

### Ten discovery questions

1. Are you measuring operational emissions, financed emissions, disclosure readiness, or projects?  
2. Which reporting year and organisational boundary matter first?  
3. EPA/US-oriented, UK/DESNZ, or multi-jurisdiction?  
4. Which Scope 3 categories are in scope this year?  
5. For banks: which PCAF asset classes dominate the book?  
6. Do you need use-of-proceeds or securitization this cycle?  
7. What must be exportable to auditors or the board?  
8. Who owns activity data operationally?  
9. Is advisory support expected for methodology and gap-filling?  
10. Any non-negotiable claims (market-based electricity, full Scope 3, live MRV)?

### Demo sequence (5–10 minutes) — confirmed functionality

| Step | Show | Business point |
|---|---|---|
| 1 | Login / Impact Overview | Controlled workspace; partial totals labelled honestly |
| 2 | EPA screening + a Scope 1/2 path | Structured measurement, not a blank sheet |
| 3 | Results / export mention | Traceable outputs for internal review |
| 4 | ESG readiness 22Q + score vs completion | Disclosure maturity ≠ emissions performance |
| 5 | (If FI) Portfolio + financed calculator | PCAF workflow |
| 6 | (Optional) UoP preview badge | Transparency about preview vs reportable |
| 7 | Explore catalog | Research depth without overclaiming MRV/AI |
| 8 | Explicitly skip or caveat AI / Supply Chain / SSP | Builds trust |

### Twenty likely questions (honest answers)

1. **Is this GHG Protocol compliant?** It supports GHG Protocol–style scope accounting for implemented categories; completeness depends on your data and exclusions.  
2. **Are you PCAF aligned?** Core asset classes and UoP/SSP work reference PCAF; UoP save and SSP calc are not fully released.  
3. **Is this ISSB compliant?** Readiness is an ISSB/IFRS-*style* self-check, not a filing.  
4. **Audit-ready?** Exports and traces support your audit process; we are not your assurer.  
5. **Do you use AI?** Guided workflows and mock recommendations today — not a generative model calculating emissions.  
6. **Real-time monitoring?** Not as an integrated IoT product; MRV previews are separate apps.  
7. **Scope 3 complete?** No — selected categories; inventory stays partial by design until more categories are verified.  
8. **Market-based electricity?** Not yet.  
9. **Cooling?** Not yet.  
10. **UoP live?** Preview calculate; portfolio save off.  
11. **Securitization?** Not released.  
12. **Supply chain module?** Not available.  
13. **Who sees our data?** Organisation-scoped application access; ask security questionnaire for hosting detail.  
14. **Integrations?** No generic ERP connector evidenced; scope integrations per deal.  
15. **How long to onboard?** Marketing says 1–2 weeks typical; confirm after scoping.  
16. **Pricing?** Packaged by SME/Medium/Modular/Enterprise — quote after scope.  
17. **Can we self-signup?** Not via open registration in the current app routes.  
18. **Carbon credits from the platform?** Screening only; issuance is separate.  
19. **Pakistan/UAE factors?** Do not promise local grid factors without methodology confirmation.  
20. **What’s next?** UoP reportable save, SSP calculation, deeper Scope 3, MRV — dates only with product owner.

### Objections

- **Spreadsheets are fine:** Platform adds structure, shared methodology, identity controls, and export discipline; advisory still helps with judgement.  
- **We don’t have data:** Start with available scopes; label partial; advisory can prioritise gaps.  
- **Accuracy?** Deterministic formulas + factor versions; accuracy limited by inputs and coverage — transparency over false precision.  
- **Standards?** Alignment where implemented; not a certificate of compliance.  
- **Security?** Controls exist; certifications and pen-test status need confirmation — do not improvise.  
- **AI hype:** Agree to precise language; emissions math is not AI.  
- **Implementation burden:** Modular start; Planetive can deliver.  
- **Pricing:** Scoped quote; Modular mixes software and advisory.

### Do not promise

- Generative AI insights or predictive compliance engines.  
- Real-time global monitoring / IoT MRV as in-platform today.  
- Full Scope 1–3 completeness, market-based Scope 2, or purchased cooling.  
- Reportable UoP or SSP financed emissions.  
- Supply Chain Intelligence.  
- Carbon credit issuance, guaranteed prices, or guaranteed financing outcomes.  
- SOC2/ISO or “audit approval” by the software.  
- Customer counts, 50+ country client footprint, or quantified ROI without evidence.  
- Fixed delivery dates without engineering/product confirmation.

### Questions needing confirmation

| Owner | Question |
|---|---|
| Engineering | Prod migrations 0016–0019; JWT flag on live SPA; DESNZ library rows; Pakistan/UAE factors |
| Methodology | Exact PCAF/GHG/DESNZ versions to cite externally; factor approval SOP |
| Commercial | Package inclusions, pricing bands, SLAs, who is a referenceable customer |
| Leadership | Advisory vs software packaging; marketing claim cleanup authority |
| Security | Hosting diagram for clients; backup/restore proof; cert roadmap |

---

## Appendix A — Investigation metadata

| Item | Value |
|---|---|
| Date | 2026-11-11 |
| Frontend | `Planetive/carbon-credit-app` `main` `6314e7f` |
| Backend | `Planetive/carbon-credit-backend` `main` `4999b93` |
| Public probe | `GET https://api.rethinkcarbon.io/health` → ok / DB connected |
| Working tree | Both repos had uncommitted SSP/Phase 6B work — not treated as released |
| Not done | Prod DB queries, code changes, migrations, customer data access |

## Appendix B — Pointers

- Evidence & claim table: `docs/RETHINK_CARBON_PRODUCT_EVIDENCE_AUDIT.md`  
- Meeting card: `docs/RETHINK_CARBON_CEO_QUICK_REFERENCE.md`  
- Phase notes: `docs/PHASE_5E*.md`, `docs/PHASE_6*.md`  
- Architecture: `docs/architecture/`  

---

*Draft for internal CEO use. Update after engineering confirms production migration and auth flags.*
