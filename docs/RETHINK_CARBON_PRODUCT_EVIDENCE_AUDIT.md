# Rethink Carbon — Product Evidence Audit

**Investigation date:** 11 November 2026  
**Mode:** Read-only investigation. No application code changes, migrations, configuration changes, deployments, or production data writes were performed.  
**Purpose:** Evidence base for CEO briefing. Separates verified implementation from inference, marketing copy, and roadmap ambition.

---

## 0. Repositories and investigation scope

| Repository | Local path | Remote | Branch | HEAD (investigation) | Notes |
|---|---|---|---|---|---|
| Frontend SPA | `Sara_website/carbon-credit-app-main` | `github.com/Planetive/carbon-credit-app` | `main` | `6314e7f2746916f70f4c4183dee174d7e9cae1ca` (2026-11-07) | Package `rethink-carbon-app` v1.0.0. Working tree has uncommitted SSP / Phase 6B files. |
| Backend API | `Sara_website/carbon-credit-backend` | `github.com/Planetive/carbon-credit-backend` | `main` | `4999b93ac106a0f6400b3c526ad58eef5e9a2cdb` (2026-11-07) | FastAPI “Finance Emission Service” v0.1.0. Working tree has uncommitted SSP + edits. |
| Related (not primary) | `Sara_website/carbon-credit-app-git` | same app remote | `main` | older clone | Risk of drift; not used as source of truth. |
| Related | `planetive resources/planetive` | `github.com/RethinkCarbon/Planetive` | `master` | marketing/site | Not fully audited as product runtime. |
| Related | `Desktop/fin_planetive_backend` | separate financial modeling API | `master` | separate product | Not Rethink Carbon core. |

**Evidence types used**

| Type | Meaning |
|---|---|
| **Code** | Source files in local repos |
| **Tests** | Vitest / pytest / Playwright artifacts |
| **Docs** | In-repo docs and phase reports |
| **UI labels** | Strings shown in SPA |
| **Public probe** | Read-only `GET https://api.rethinkcarbon.io/health` returned `status=ok`, `database_status=connected` on 2026-11-11 |
| **Inference** | Reasonable interpretation, labelled as such |

**Deployment rule:** Local code ≠ deployed. A route/button ≠ working end-to-end workflow. Production DB migration state was **not** queried and remains **unknown** unless stated.

**Gaps**

- Production `schema_migrations` contents unknown (0016–0020 apply state not independently confirmed).
- Whether the live SPA build sets `VITE_USE_JWT_AUTH=true` was not independently confirmed from Vercel settings.
- Customer contracts, pricing, SLAs, certifications, and adoption metrics are not evidenced in code.
- No production browser login was performed in this investigation (prior walkthrough on 11 Nov 2026 treated as observational lead).

---

## 1. Product identity (evidence summary)

### What the product is (verified)

Rethink Carbon is a Vite + React web application for Planetive / Rethink Carbon (`README.md`), backed by a FastAPI service and PostgreSQL (dual-auth: Supabase Auth by default, FastAPI JWT when `VITE_USE_JWT_AUTH=true`; `src/api/config.ts`, `README.md`).

**Demonstrably implemented capability clusters**

1. **Corporate GHG accounting** — EPA and UK/DESNZ calculators for Scope 1 (selected sources), location-based Scope 2 (electricity + heat/steam), and partial verified Scope 3; exports; dashboard rollups with partial labelling.
2. **Financial-institution financed / facilitated emissions** — PCAF asset-class workflows with backend-authoritative calculation and portfolio persistence (when JWT/backend path is used); Use of Proceeds preview (calculate on, reportable save off); Securitization draft capture (local/uncommitted; calculate off; not in production OpenAPI per prior probe).
3. **ESG readiness self-assessment** — 22-question ISSB/IFRS S1–S2 *style* maturity check with completion % vs readiness score distinction.
4. **ESG topic questionnaires** — multi-topic forms persisted in browser `localStorage` (not server audit store).
5. **Portfolio / counterparty management** and climate-risk scenario UI with PDF export.
6. **Explore catalogs** — global projects, CCUS, BESS, markets/mechanisms, country emissions (read-only explorers).
7. **Project wizard / drafts / client-side financial heuristics**.
8. **Admin portal** for ESG assessment viewing (client-side admin password / API key pattern).

**Positioning supported today (software):** corporate emissions measurement + FI financed-emissions calculation + disclosure-readiness self-check + research/explore catalogs.  
**Positioning that is ambition / partial:** full audit-ready inventories, ERP ingestion, live Digital MRV, Supply Chain Intelligence, generative AI, market-based Scope 2, complete Scope 3, reportable UoP, SSP calculation, carbon-credit issuance/trading guarantees.

### Relationship to Planetive advisory

- Remotes and README identify Planetive ownership (`README.md:3`).
- Pricing “Modular” package explicitly mixes self-serve tools with advisory (`PricingScreen.tsx:43`).
- About Us biographies reference Planetive advisory/project work (`AboutUsScreen.tsx`).
- Emails containing `@planetive` receive full frontend access (`roleUtils.ts:8–22`).
- **Inference:** software + advisory is the commercial model; exact contractual packaging is a commercial unknown.

---

## 2. Access, tenancy, and environment

| Control | Evidence | Status |
|---|---|---|
| Company-user allowlist | `roleUtils.ts:8–34`; `CompanyProtectedRoute` | Hardcoded emails + `@planetive`; others redirected to Explore |
| Org roles / permissions | `OrganizationContext.tsx` roles `admin|user|editor|viewer` + 9 permission flags | Implemented in settings UI; `PermissionProtectedRoute` / `PermissionGate` largely unused on routes |
| JWT org scoping | Backend `require_org_context` + `organization_id` filters | Application-layer tenancy; no FastAPI-side Postgres RLS found |
| Admin portal | `VITE_ADMIN_PASSWORD` / `X-Admin-Key` | Client-bundled key risk if set in VITE_* (documented concern) |
| Registration | Register routes commented out in `App.tsx` | Self-serve signup disabled in mounted routes |

---

## 3. Complete module inventory

Status fields used throughout:

- **Implementation:** implemented / partial / interface only / planned / unknown  
- **Deployment:** verified deployed / not deployed / unknown  
- **Validation:** end-to-end verified / partially tested / unverified  
- **Access:** generally available / permission restricted / preview / disabled / unknown  

“Verified deployed” here means: production API health ok + routes present in committed/deployed surface **or** clear production-bundle/UI evidence from the Nov 11 walkthrough / public probe. Migration apply state may still be unknown.

---

### 3.1 Impact Overview / Company dashboard

| Field | Value |
|---|---|
| What it does | Company overview: emissions KPIs, ESG readiness progress, portfolio/project sections, AI insight card (rule-based text). |
| Intended user / buyer | Corporate sustainability users; FI users also see portfolio section when user type allows. |
| Problem / decision | Quick view of footprint and readiness status. |
| Inputs | Saved emission assessments/activities; ESG assessments/scores; portfolio data. |
| Workflow | Login → `/dashboard` → overview cards; navigate to calculators / ESG / reports. |
| Outputs | On-screen KPIs; links to deeper modules; portfolio PDF export path exists. |
| Dependencies | Verified GHG ledger / legacy tables; ESG scores; org membership. |
| Methodology | Aggregates calculated inventories; partial labelling via `dashboardEmissions.ts`. |
| Limitations | “Active Monitoring Modules” hardcoded to none; emissions trend chart intentionally hidden; AI Insight is deterministic template text, not an LLM. |
| Evidence | `DashboardScreen.tsx`, `CompanyOverviewScreen.tsx`, `dashboardEmissions.ts` + tests. |
| Implementation | **implemented** (aggregation + UI) |
| Deployment | **unknown** as full E2E on prod for every KPI; walkthrough observed partial emissions label |
| Validation | **partially tested** (unit tests) |
| Access | **permission restricted** (company allowlist) |
| Hypothetical example | A manufacturer logs in and sees Partial tCO₂e for the year plus a Draft ESG assessment progress bar. |
| Safe CEO wording | “The dashboard summarises emissions and readiness progress already entered in the platform, and flags when totals are still partial.” |

---

### 3.2 Organisational boundaries, reporting periods, sites, assets

| Field | Value |
|---|---|
| What it does | ESG Management boundary-setting wizard; emission assessments with reporting periods; Scope 1 source screening. |
| Inputs | User-entered sites/assets/boundary choices; reporting year on assessments. |
| Limitations | ESG Management boundaries stored in `localStorage` (`esg-management/boundary/storage.ts`). Corporate GHG uses assessment records, not a full enterprise asset CMDB. |
| Implementation | **partial** |
| Deployment | **unknown** |
| Validation | **unverified** as complete org hierarchy product |
| Access | **permission restricted** |
| Safe CEO wording | “Users define organisational and inventory boundaries as part of ESG and emissions workflows; this is not yet a full enterprise asset master system.” |

---

### 3.3 EPA emissions calculator

| Field | Value |
|---|---|
| What it does | Scope 1 source screening + stationary / mobile / refrigerant (backend-authoritative); industrial flaring/venting partial; Scope 2 location electricity + heat/steam; Scope 3 categories (verified subset). |
| Intended user | Corporate GHG practitioners; also handoff to FI counterparty questionnaires. |
| Inputs | Activity data (fuel, distance, refrigerant mass, kWh, heat/steam, spend/freight/waste etc.). |
| Outputs | Results screens, CSV/PDF exports; records in `app.emission_activities` via API when JWT path used. |
| Methodology | EPA factor tables / accounting labels such as `epa_stationary_biogenic_v1`, `scope2_location_electricity_v1`. |
| Limitations | Purchased cooling excluded; market-based Scope 2 not implemented; process/wastewater/agriculture “coming soon”; flaring/venting on hold for verified headline; Scope 3 incomplete by design. |
| Evidence | `EpaCalculatorScreen.tsx`, `src/api/calc.ts`, backend EPA calc modules, EPA audit docs. |
| Implementation | **partial** (core sources implemented; inventory never fully complete as coded) |
| Deployment | **verified deployed** (walkthrough + committed engines; API health ok) — **inference:** calculator UI present in prod SPA |
| Validation | **partially tested** (extensive Vitest + backend tests; not full prod E2E here) |
| Access | **permission restricted** |
| Safe CEO wording | “We support EPA-oriented Scope 1, location-based Scope 2, and selected Scope 3 categories, with clear exclusions such as purchased cooling and market-based electricity.” |

---

### 3.4 DEFRA / DESNZ (UK) emissions calculator

| Field | Value |
|---|---|
| What it does | UK Scope 1 fuel/refrigerant/vehicles; UK Scope 2 electricity and district heat/steam via DESNZ factors. |
| UI label | Sidebar “DEFRA”; results copy “DESNZ / GHG Protocol” (`UKResultsScreen.tsx`). |
| Limitations | Same cooling / market-based exclusions; UK fuel screens still rely on factor maps with known provenance caveats in Pakistan audit docs; only specific DESNZ electricity years accepted in UK Scope 2 engine. |
| Implementation | **partial** |
| Deployment | **unknown** / likely present if SPA deployed (same app) |
| Validation | **partially tested** |
| Access | **permission restricted** |
| Safe CEO wording | “The UK pathway uses DESNZ-aligned factors for core fuels, refrigerants, vehicles, and location-based electricity and heat.” |

---

### 3.5 Scope 1 / 2 / 3 (corporate)

| Area | Implementation | Notes |
|---|---|---|
| Scope 1 stationary / mobile / refrigerant | implemented (authoritative path) | Screening gate before forms |
| Scope 1 process / wastewater / agriculture | planned / interface notes | “coming soon” |
| Scope 1 flaring / venting | partial / on hold | Not in verified headline totals |
| Scope 2 electricity | implemented location-based | Market-based deferred |
| Scope 2 heat/steam | implemented | Supplier-specific factors excluded |
| Scope 2 cooling | not implemented | Explicit exclusion copy |
| Scope 3 verified cats 1,2,4,5,6,7,9,12 | partial implemented | Always partial inventory |
| Scope 3 cats 3,8,10,11,13,14,15 | unsupported / awaiting / reference | Documented in `SCOPE3_STAGE6_STATUS.md` |

**Partial labels:** `reportingTotals.ts`, `ResultsSummaryCard.tsx`, `dashboardEmissions.ts`, `CompanyOverviewScreen.tsx` — inventory coded such that “complete” annual inventories are not produced in practice.

---

### 3.6 Financed emissions (core PCAF)

| Field | Value |
|---|---|
| What it does | Wizard for listed/unlisted equity & bonds, business loans, project finance, mortgage, CRE, motor vehicle, sovereign debt; server-side `CalculationEngine`; save to `app.financed_emissions`. |
| Buyer / user | Banks / FIs (buyer often risk/sustainability leadership; users portfolio/ESG analysts). |
| Inputs | Counterparty, outstanding, EVIC/total equity+debt, emissions, floor area, vehicle data, PPP GDP, etc. |
| Authority | Frontend blocks reportable save of local preview (`pcafAuthority.ts`); requires JWT + backend. |
| Duplicate controls | `financing_instance_id` + org/counterparty/calc_kind (+ reporting year after 0017). |
| Limitations | Requires backend JWT mode for reportable authority; migration 0017 year-aware uniqueness prepare status unknown in prod. |
| Implementation | **implemented** (core classes) |
| Deployment | **unknown** for full prod reportable path (depends on JWT build + migrations); API exists in backend |
| Validation | **partially tested** (golden/unit; CI allow-list includes financing identity) |
| Access | **permission restricted** |
| Safe CEO wording | “Banks can calculate financed emissions for core PCAF asset classes on the server, with controls to avoid double-counting the same financing instance.” |

---

### 3.7 Facilitated emissions

| Field | Value |
|---|---|
| What it does | Separate `calc_kind: facilitated` path; shown separately on dashboard; deduped vs Category 15 reference. |
| Implementation | **implemented** |
| Deployment | **unknown** |
| Validation | **partially tested** |
| Access | **permission restricted** |
| Safe CEO wording | “Facilitated emissions are calculated and stored separately from financed emissions.” |

---

### 3.8 Portfolio companies, counterparties, exposures

| Field | Value |
|---|---|
| What it does | CRUD for counterparties, exposures, questionnaires (`src/api/portfolio.ts`, `BankPortfolioScreen`). |
| Implementation | **implemented** |
| Deployment | **unknown** |
| Validation | **partially tested** |
| Access | **permission restricted**; My Portfolio sidebar hidden for corporate user type and one special email |
| Safe CEO wording | “Financial institutions maintain a portfolio of counterparties and exposures that feed financed-emissions work.” |

---

### 3.9 Use of Proceeds (UoP / PCAF §5.7)

| Field | Value |
|---|---|
| What it does | Eligibility + structure questionnaire; draft persistence; preview calculate; overlap review UI; approved factor picker. |
| Flags | `UOP_CALCULATE_AVAILABLE=true`; `UOP_REPORTABLE_SAVE_AVAILABLE=false` (`uop/reportableGuard.ts:10–14`). Backend `UOP_REPORTABLE_SAVE_ENABLED=False`. |
| Migrations | 0016 structures, 0018 factor library, 0019 overlap reviews — **prepared; apply state unknown/docs say 0019 not applied**. |
| Sub-sovereign | Implemented with user-supplied regional GDP/emissions (`PHASE_5E1…md`). |
| Implementation | **partial** (preview calculate; no reportable portfolio save) |
| Deployment | **verified deployed** for preview surface (production OpenAPI includes `/api/v1/uop/*` per investigation probe; UI “Preview only”) |
| Validation | **partially tested** (unit + phase docs; reportable path intentionally blocked) |
| Access | **preview** |
| Safe CEO wording | “Use-of-proceeds financing can be structured and preview-calculated today; saving those results into the official portfolio is still switched off.” |

---

### 3.10 Securitization & Structured Products (SSP / PCAF §5.8)

| Field | Value |
|---|---|
| What it does | Hierarchy editor + draft persistence for deals/holdings/collateral/pools/tranches. |
| Flags | `SSP_CALCULATE_AVAILABLE=false`; `SSP_REPORTABLE_SAVE_AVAILABLE=false` (`ssp/reportableGuard.ts:5–6`). |
| Code state | Frontend `src/features/finance-emissions/ssp/` and backend SSP routers **untracked/uncommitted** on 2026-11-11. |
| Migration | `0020_ssp_structures.sql` untracked; constraints force non-reportable. |
| Tests | Isolated Playwright Phase 6B.4 log: **6 passed** on isolated stack (not production). |
| Implementation | **partial** locally; **not deployed** |
| Deployment | **not deployed** (no `/ssp` in production OpenAPI per probe; not in committed main deploy surface) |
| Validation | **partially tested** (isolated stack) |
| Access | **disabled** / in development |
| Safe CEO wording | “Securitization structure capture is in development and not released for calculation or portfolio reporting.” |

---

### 3.11 ESG Management (topics)

| Field | Value |
|---|---|
| What it does | Boundary + topic questionnaires (air, water, waste, biodiversity, H&S, ethics, etc.). |
| Persistence | Browser `localStorage` only. |
| Implementation | **partial** (UI forms; no server of record) |
| Deployment | **unknown** |
| Validation | **unverified** |
| Access | **permission restricted** |
| Safe CEO wording | “ESG topic questionnaires help teams structure data collection; answers currently stay in the browser unless separately captured by advisors.” |

---

### 3.12 ESG / ISSB readiness assessment

| Field | Value |
|---|---|
| What it does | 22 questions, 6 weighted pillars, 0–5 rubric; draft/submit; PDF export; admin view. |
| Scores | **Completion %** = answered/22; **Readiness %** = weighted maturity; dashboard “ESG Score” = readiness overall (`scoring.ts:90–118`). |
| Caveat | Dashboard remaps pillars to Environment/Social/Governance labels (`DashboardScreen.tsx:851–871`) — “Social” comes from `strategy`, not a social pillar. |
| Not | An IFRS S1/S2 disclosure filing or independent assurance. |
| Implementation | **implemented** |
| Deployment | **verified deployed** (walkthrough observed 22-question ISSB readiness) |
| Validation | **partially tested** / no dedicated scoring unit test file found |
| Access | **permission restricted** |
| Safe CEO wording | “The readiness check is a 22-question self-assessment of disclosure maturity. Completion percentage and readiness score are different numbers, and neither is an official ISSB filing.” |

---

### 3.13 Climate risk / scenario analysis

| Field | Value |
|---|---|
| What it does | Scenario builder UI; calls `/scenario/calculate`; TCFD-styled PDF. |
| Limitations | Unauthenticated scenario endpoint on backend; no evidenced NGFS/IEA/IPCC pathway library matching marketing claims. |
| Implementation | **partial** |
| Deployment | **unknown** |
| Validation | **unverified** |
| Access | **permission restricted** |
| Safe CEO wording | “We provide a scenario analysis workspace and a TCFD-style narrative export; it is a decision-support tool, not a certified regulatory filing.” |

---

### 3.14 Carbon project wizard / results / drafts / reports

| Field | Value |
|---|---|
| What it does | Capture project inputs; client-side NPV/IRR/payback heuristics; drafts list; reports list UI. |
| Gaps | Drafts hardcode example credit/progress figures; report Eye/Download/Share lack handlers; Analytics/Insights empty. |
| Implementation | **partial** |
| Deployment | **unknown** |
| Validation | **unverified** |
| Access | **permission restricted** |
| Safe CEO wording | “Teams can draft project concepts and run indicative financial screens; this is not carbon-credit registration, validation, verification, or issuance.” |

---

### 3.15 Explore: global projects, markets, CCUS, BESS, country emissions

| Field | Value |
|---|---|
| What it does | Read-only catalog explorers with maps/charts; dual-read FastAPI `/api/v1/catalog/*` or Supabase. |
| Implementation | **implemented** (explorer UI + APIs) |
| Deployment | **unknown** (depends on catalog data presence) |
| Validation | **partially tested** (limited) |
| Access | Authenticated users (`ProtectedRoute`); some drilldowns company-gated |
| Safe CEO wording | “Explore provides research views of projects, markets, CCUS, storage, and country emissions datasets held in our catalogs.” |

---

### 3.16 MRV modules / asset monitoring

| Field | Value |
|---|---|
| What it does | Catalog launcher (Preview / Coming Soon) + needs questionnaire recommending profiles. |
| Statuses | Vert-OS, Helios, Helios Terra, Terra = `preview`; Sequest CCUS = `coming_soon` (`mrvCatalog.ts`). |
| Runtime | Redirects to external Vercel apps; questionnaire CTA “Coming soon”. |
| Implementation | **interface only** / **preview** in-app; actual MRV engines external |
| Deployment | **preview** links exist; integrated product **not verified** |
| Validation | **unverified** |
| Access | **preview** |
| Safe CEO wording | “MRV modules are shown as previews that open specialised monitoring apps; CCUS MRV is labelled Coming Soon.” |

---

### 3.17 Supply Chain Intelligence

| Field | Value |
|---|---|
| What it does | In-app route always shows “access restricted” card with **no permission check** (`SupplyChainIntelligence.tsx:4–28`). Marketing page exists separately. |
| Implementation | **interface only** (stub) |
| Deployment | Route present; functionality **not available** |
| Validation | N/A |
| Access | **disabled** (presented as restricted) |
| Safe CEO wording | “Supply Chain Intelligence is not available in the product today.” |

---

### 3.18 AI Assistant / AI insights

| Field | Value |
|---|---|
| What it does | Multi-step wizard; after 1.8s returns **three hardcoded project suggestions** (`AIAdvisorScreen.tsx:227–288`). Dashboard “AI Insight” is rule-based text. |
| LLM / AI SDK | **None found** in `src/`. |
| Implementation | **interface only** (mock) |
| Deployment | Route present |
| Validation | N/A |
| Access | **permission restricted** (but not real AI) |
| Safe CEO wording | “The assistant is a guided project-matching wizard with fixed example recommendations. It is not a generative AI model.” |

---

### 3.19 Reports, analytics, exports

| Export | Status |
|---|---|
| Full emissions PDF / CSV | Implemented client-side exporters |
| ESG readiness PDF | Implemented |
| Portfolio PDF | Implemented |
| Climate risk TCFD PDF | Implemented |
| `/reports` Analytics & Insights | Empty / non-functional actions |

---

### 3.20 Administration

| Field | Value |
|---|---|
| What it does | Org settings, invites, permissions editor; separate admin login for ESG assessments / contact submissions. |
| Implementation | **partial** |
| Deployment | **unknown** |
| Validation | **unverified** |
| Access | Admin key / company allowlist |
| Safe CEO wording | “Organisation admins can manage members and permissions; a separate admin view can review submitted readiness assessments.” |

---

## 4. Uncertainty leads — current state (11 Nov 2026)

| Lead | Current state | Evidence |
|---|---|---|
| Purchased cooling deferred | **Still deferred / excluded** | Exclusion copy in `reportingTotals.ts`, exports, UK/EPA results; no backend cooling calc |
| Market-based Scope 2 deferred | **Still deferred** | Location-based only; renewable not deducted (`LocationBasedElectricity.tsx`, backend scope2 engines) |
| Calculate / Save disabled on newer workflows | **UoP:** Calculate on, Save off. **SSP:** both off | `uop/reportableGuard.ts`, `ssp/reportableGuard.ts`, backend reportable flag |
| UoP staged + migrations | Preview live in API; 0016/0018/0019 prepare/apply state **unknown** (docs: 0019 not applied) | Phase 5E/5E.1 docs; migration headers |
| SSP staged + 0020 | Draft-only in working tree; **not deployed**; Phase 6C calc absent | Untracked SSP; Playwright isolated 6/6; no prod SSP routes |
| Factor library + DESNZ | Workflow coded; DESNZ 2026 electricity/heat candidates; many sources not imported; 0018 apply **unknown** | `factor_library` router; `uop_factor_bind` limited |
| Financed duplicate / instance / authority | Implemented in code; year-aware 0017 apply **unknown** | `financing_instance.py`, `pcafAuthority.ts`, `financedEmissionsReporting.ts` |
| Partial/incomplete labels | Implemented; inventories effectively always partial | `reportingTotals.ts`, dashboard |
| Sovereign / sub-sovereign GDP & emissions | National: PPP GDP table + user emissions; Regional: user-supplied regional GDP+emissions only | `sovereign_pcaf.py`, `uop_sub_sovereign.py`, Phase 5E.1 |
| Completion % vs readiness vs dashboard ESG | Distinct formulas; dashboard renames readiness as ESG Score; E/S/G bars remapped | `scoring.ts`, `DashboardScreen.tsx` |
| Walkthrough observations | Match code for EPA screening, partial label, 22Q ISSB, MRV Preview, CCUS Coming Soon, Supply Chain restricted, overstated public AI claims | See §§3, 8 |

---

## 5. Claim review (marketing vs implementation)

| Claim | Evidence | Verdict | Safe alternative wording | Owner / question |
|---|---|---|---|---|
| AI-powered platform / strategist / insights | No LLM; hardcoded AI Advisor; rule-based dashboard text | **Overstated** | “Guided workflows and rule-based insights” | Marketing + Product: retire “AI-powered” or ship real model |
| Real-time tracking / recommendations | No realtime telemetry subscriptions beyond auth | **Overstated** | “Up-to-date views of data you have entered” | Product |
| Predictive analytics | No predictive engine found | **Unsupported** | “Scenario and readiness tools to support planning” | Marketing |
| Audit-ready inventory / disclosures | Results state not independently verified/audit-approved | **Overstated** | “Traceable calculations and exportable reports to support your audit process” | Methodology + Legal |
| ERP / automated ingestion | No ERP connectors found | **Unsupported** | “Manual and structured data entry today; integrations by scope” | Engineering |
| Supply Chain Intelligence | Stub restricted page | **Not available** | “On the roadmap / not released” | Product |
| Digital MRV IoT/satellite/immutable | Preview external apps; Coming Soon CCUS | **Partial / overstated** | “Preview MRV apps for selected asset types” | Product |
| Carbon credit eligibility / monetisation guarantees | Project wizard heuristics only | **Must not claim** | “Supports project screening; registration and issuance are separate processes” | Commercial + Legal |
| 50+ countries / clients | About Us copy; MVP early-customers wording also present | **Unverified** | State only confirmed clients / offices | CEO / BD |
| Markets tracked 50+ | Marketing stats; DB counts not verified here | **Unverified** | “Catalog of compliance and voluntary mechanisms” | Data ops |
| Peer benchmarking | Claimed in moduleSolutionsData; no engine found | **Unsupported** | “Self-assessment against a maturity rubric” | Product |
| Compliance & audit-ready reporting (Pricing FAQ) | Partial exports; not assurance | **Needs narrowing** | “Exportable reports aligned with recognised practices; assurance remains client/auditor responsibility” | Commercial |
| Enterprise controls & integrations | Org permissions exist; no payment entitlements; integrations thin | **Partial** | “Organisation roles and permissions; integrations scoped per engagement” | Engineering |

---

## 6. Methodologies, data, and trust (evidence notes)

- **Activity data × emission factors × (for financed) attribution factors → tCO₂e.**
- **Deterministic calculations:** GHG and PCAF engines are formula-based. **AI does not calculate emissions.**
- **Factor sources:** EPA tables, UK/DESNZ (selected years), IPCC partial, PPP GDP for sovereign; factor library approval workflow exists but global publication blocked; many libraries not imported.
- **Reporting year:** Present on financed path (0017 prepared); corporate verified ledger uses assessments/activities.
- **Data quality:** PCAF DQ scores 1–5 on financed results; Scope 3 always partial; missing factors error rather than silent substitute on verified Scope 2 path.
- **Double-counting:** financing instance identity; UoP overlap review (depends on 0019); facilitated vs Cat 15 handling.
- **Traceability:** calculation steps / fingerprints on authoritative paths; ESG topics in localStorage are **not** audit records.
- **Estimates vs assurance:** Platform outputs are estimates / client-entered maturity scores unless a third party verifies. No independent assurance product evidenced.

**Standards versions (as referenced in code/docs):** PCAF Part A 2025 Third Edition for UoP/SSP phase work; financed scope breakdown label also references PCAF Part A 2022 2nd in code; GHG Protocol scopes conceptually. Exact live factor dataset versions should be confirmed by methodology owner before client claims.

---

## 7. Technology and delivery (evidence)

| Topic | Verified in code | Documented only | Unknown |
|---|---|---|---|
| Architecture | React SPA + FastAPI + Postgres schemas `app/ref/catalog/public` | Vercel SPA; API Railway vs EC2 vs Vercel conflict in docs | Actual live host graph |
| Production API | Public health ok 2026-11-11 | `api.rethinkcarbon.io` | Full route surface beyond health/OpenAPI probe |
| Security | JWT, bcrypt, org filters, CORS allowlist + `*.vercel.app` | — | Pen test, SOC2, ISO |
| RLS | Not on FastAPI Postgres path | Legacy Supabase RLS mentioned | Live DB policies |
| Backup | — | `db/RUNBOOK.md` recommends pg_dump | Whether backups/restores run |
| Monitoring | Request logging middleware | “Add monitoring” TODOs | APM/alerting |
| Audit log | Factor library audit table | — | General user action audit |
| Pricing packages | SME / Medium / Modular / Enterprise names, no prices | Quote-based FAQ | Actual contracts |

---

## 8. Evidence gaps requiring confirmation

1. Production migration apply status for 0016–0019 (and whether 0020 exists anywhere live).  
2. Live SPA `VITE_USE_JWT_AUTH` and admin key configuration.  
3. Whether DESNZ library rows are approved in production factor library.  
4. Pakistan/UAE verified grid factor rows presence.  
5. Customer list, package entitlements, SLAs, certifications.  
6. Commercial relationship definition: software licence vs advisory SOW.  
7. Ownership of marketing claim cleanup.  
8. MRV external apps’ contractual/security relationship to Rethink Carbon.  
9. Climate TRACE and catalog data licensing/currency.  
10. End-to-end production demo account with non-allowlist expansion plan.

---

## 9. Prior inventory staleness

`RETHINK_CARBON_COMPLETE_CAPABILITY_INVENTORY.md` (26 Oct 2026, untracked) is **stale** for Scope 2 verified engines, Scope 3 Stage 5/6, UoP Phase 5E/5E.1, factor library, and financing-instance identity. Prefer this audit (11 Nov 2026) for those domains.

---

*End of evidence audit.*
