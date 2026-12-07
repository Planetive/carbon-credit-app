# Rethink Carbon — Version 2 retrospective audit

**Audit date:** 2 December 2026  
**Purpose:** Evidence base for a management-facing Version 2 release note. This file records what the repositories, migrations, tests, and deployment records show. It is not the release note itself.  
**Method:** Read-only. No application code, database rows, or production infrastructure were changed. Suites were not re-run for this audit. Test results below are the results already written in repository documents or in a successful GitHub Actions log.

## How to read status words

| Word | Meaning in this audit |
| --- | --- |
| Committed | Present on `main` in the named repository at the stated commit. |
| Working tree only | Edited locally and not on `main`. Not a release. |
| Preview | A user can exercise part of the flow. Reportable portfolio or inventory save is gated off, or the document set says the result must not be promised. |
| Prepared migration | SQL file exists. This audit did not query `public.schema_migrations` on the live database, so apply state is unknown unless a source explicitly records it. |
| Deployed code | A production deploy job for that commit succeeded. Feature flags and migrations are separate. A deployed commit can still leave a feature switched off. |

---

## 1. Version boundaries

### Version 1 cutoff — the 25 March 2026 backup

Version 1 is the backup repository [Planetive/rethink-carbon-backup](https://github.com/Planetive/rethink-carbon-backup.git). Its description is: “Backup snapshot of carbon-credit-app from commit 97340c5 (2026-03-25).”

That commit is in the current frontend history:

| Field | Value |
| --- | --- |
| Commit | `97340c565129b710be5b17a841b4c1479dd13559` |
| Subject | Add Mari-specific gas breakdown table and strengthen dynamic emissions report logic |
| Author date | 25 March 2026, 21:46 +0500 |
| What it is | Last commit **included** in Version 1 |

GitHub’s repository `createdAt` for `rethink-carbon-backup` is 25 May 2026, 05:25 UTC, and `pushedAt` is one minute later. The snapshot content is the 25 March commit named in the description. Version 1 is that snapshot, not the later upload time. There is still no git tag and `package.json` is still `1.0.0`; the backup repository is the version marker.

The separate backend repository did not move on that day. Its latest commit on or before 25 March 2026 is `12a5cbc` (15 December 2025, Railway start-command fix). Version 1’s API is that Railway-era service. The next backend commit is `c9d353f` on 3 August 2026, which is Version 2.

**Already in the Version 1 tree** (`97340c5:src/pages` and the repo root): portfolio and climate-risk scenarios, financed and facilitated emission screens, EPA / UK choice / IPCC calculators, the Mari Energies EPA+IPCC results path including the gas-breakdown PDF, Scope 3 screens, ESG health check and admin scoring, explore catalogs (projects, CCUS, BESS, markets), organizations and invitations, supply-chain and AI-advisor pages, Supabase SQL, and a FastAPI tree still inside the app repo. IPCC flaring and venting for that Mari flow is Version 1. It is not a Version 2 invention and it is not the later Noventra chemical-manufacturing work.

### Version 2 boundary

Version 2 is development **after** `97340c5` and **before** the Version 3 chemical and enterprise-architecture work.

| Edge | Repository | Commit | Date |
| --- | --- | --- | --- |
| First commit after Version 1 | Frontend `Planetive/carbon-credit-app` | `eb1acb9` — Update branding assets and add legal consent surfaces | 27 March 2026 |
| First backend commit after Version 1 | `Planetive/carbon-credit-backend` | `c9d353f` — Add self-hosted JWT auth on EC2 Postgres with org context | 3 August 2026 |
| Last product commit before Version 3 | Frontend `main` | `410ebec` — Simplify SSP eligibility success copy and wizard step labels | 19 November 2026 |
| Last product commit before Version 3 | Backend `main` | `10966ed` — Soften SSP draft conflict messages without changing concurrency rules | 19 November 2026 |

There are 123 frontend commits after `97340c5` through `410ebec`. Backend `main` was unchanged from 15 December 2025 until 3 August 2026; calculation work in that gap stayed in the frontend repo and was ported in the August commits.

In the sections below, “previous” means the Version 1 snapshot unless a sentence gives an earlier date. Dates before 25 March 2026 explain how Version 1 was reached. They are not Version 2 deliverables. The October and November 2026 product write-ups (`RETHINK_CARBON_COMPLETE_CAPABILITY_INVENTORY.md`, `docs/RETHINK_CARBON_PRODUCT_EVIDENCE_AUDIT.md`) sit inside Version 2. The 11 November audit is stale on securitization because SSP was committed later that month.

### Version 3 boundary — excluded from this audit

Version 3 is the enterprise multi-industry platform and the chemical-manufacturing expansion. It starts in uncommitted work dated 1–2 December 2026. It is not on the 19 November `main` commits above.

Excluded from Version 2 claims:

- Noventra / PTA / chemical-manufacturing plans: `docs/NOVENTRA_*.md`, `docs/INDUSTRY_MODULE_MAPPING.md`, `docs/MULTI_INDUSTRY_ARCHITECTURE_AUDIT.md`, `docs/PROPOSED_MODULAR_ARCHITECTURE.md`.
- Organization platform design and Phase A/B implementation notes dated 2 December 2026: `docs/RETHINK_CARBON_TARGET_ARCHITECTURE.md`, `docs/ORGANIZATION_ONBOARDING_DESIGN.md`, `docs/ORGANIZATION_MODULE_REGISTRY.md`, `docs/ARCHITECTURE_PHASE_A_*.md`, `docs/ARCHITECTURE_PHASE_B_*.md`, `docs/ARCHITECTURE_IMPLEMENTATION_ROADMAP.md`.
- Backend package `fastapi_app/platform/` (untracked).
- Migrations `db/migrations/0021_organization_platform.sql` and `db/migrations/0022_reviewed_entitlements_TEMPLATE.sql` in the backend repo. The 0021 header says it was prepared only and must not be applied to production from that change set.
- Phase B edits on already-tracked backend files that add module gates (`auth_org.py`, `org_permissions.py`, `routers/financed_emissions.py`, `routers/emission_activities.py`, and the small gate edits on UoP and SSP routers). Those edits are local diffs on top of `10966ed`, about 22 tracked files, and are not Version 2 behaviour.

The 1 December 2026 multi-tenancy security audit is a Version 3 discovery document. One finding from it is cited in the security section because it describes the live database as inspected that day, which is the database the Version 2 API was using. The remediation design in that audit is Version 3 and is not treated as a Version 2 deliverable.

The Mari Energies IPCC flaring and venting flow, through commit `97340c5`, is Version 1. Version 2 later rolled that calculator out to all users (`6fe3d2d`, 17 May 2026) and then kept flaring and venting out of the verified annual headline. That is a different effort from the December Noventra chemical-manufacturing programme, which stays in Version 3.

---

## 2. Repositories and deployment paths

Two git repositories. The frontend README tells operators not to run a backend from the SPA repo. Copies of SQL also exist under the frontend `db/migrations/` tree. Backend migration headers from 0016 onward say to apply the backend file only.

| Path | What the code and jobs show |
| --- | --- |
| SPA | Vite + React. `vercel.json` builds the static site. Domain referenced in code and docs: `rethinkcarbon.io`. No GitHub Actions deploy workflow for the SPA. Vercel deployment of `410ebec` was **not** verified in this audit. |
| API | FastAPI. Early hosting attempts: Vercel Mangum and Railway (October–December 2025). Current job: `.github/workflows/deploy.yml`, “Deploy to EC2”, on push to `main`, added in `ac4ec3b` (2 November 2026). The job SSHs `GITHUB_SHA` and then requires `GET https://api.rethinkcarbon.io/health` to return `status=ok` and `database_status=connected`. |
| Database | Supabase Postgres plus Auth for the original app. From August 2026, EC2 Postgres is the ledger the new migrations target (`db/README.md`; migration 0016 says hosted Supabase is not the ledger). `fastapi_app/database.py` still contains the Supabase client. |
| Auth switch | `.env.example` still says leave `VITE_USE_JWT_AUTH` false for production and points the API comment at Railway. That example is older than the EC2 job. Whether the live SPA build sets the flag was already unknown on 11 November 2026 and was not re-checked. |

**Verified backend deploys (GitHub Actions, successful, health check included in the job):**

| Run | Commit on `main` | Time (UTC) |
| --- | --- | --- |
| 44500617276 | `10966ed` SSP conflict-message copy | 2026-11-19 09:53 |
| 44494414950 | `81965a9` SSP multi-pool engine and reportable Save path | 2026-11-19 09:13 |
| 43000925327 | `22be179` SSP deal-lock siblings | 2026-11-11 10:07 |
| 42993756298 | `8cdc2d0` SSP preview calculation engine | 2026-11-11 09:16 |

Those successes deploy **source**. They do not apply SQL, and they do not by themselves turn on `SSP_REPORTABLE_SAVE_ENABLED` or `UOP_REPORTABLE_SAVE_ENABLED`. Both constants default to false in the deployed modules, with an environment override. The server environment was not read.

---

## 3. Chronology

### Version 1, through 25 March 2026

| Period | What was already in the backup | Representative commits |
| --- | --- | --- |
| Oct–Nov 2025 | Portfolio, climate-risk scenarios, first FastAPI service, Vercel static SPA, Scope 3 category UI, company allowlist | Frontend `d29a961`, `97ee4c4`, `cfe903d`, `7479c9d`. Backend `3e0a8d9`, `cb2f01f`. |
| Dec 2025 | Organizations and signup; ESG automated scoring; finance and facilitated UI; backend moved toward Railway. This is the backend state frozen in Version 1 (`12a5cbc`) | Frontend `b15fcdc`, `27d8589`, `6768313`. Backend `f28aac8`, `12a5cbc`. |
| Jan–25 Mar 2026 | EPA Scope 1 fuel factors, UK/EPA choice, heat and steam, public signup locked, IPCC calculator, Mari Energies EPA+IPCC results and gas-breakdown PDF | Frontend `7c32b1f`, `d301bec`, `3e4c743`, `a122358`, `97340c5`. |

### Version 2, 27 March 2026 through 19 November 2026

| Period | What landed after the backup | Representative commits |
| --- | --- | --- |
| 27 Mar–May 2026 | Legal consent pages; UK fuel, refrigerant, passenger, and delivery factors; Scope 3 category 15/16 alignment; ISSB readiness flow; EPA+IPCC rolled out beyond the Mari account; ESG readiness-only schema | Frontend `eb1acb9`, `3b54b80`, `eb5a4fa`, `490cdba`, `6fe3d2d`. |
| Jun–Jul 2026 | EPA refrigerant leakage UI; ESG topic modules; marketing and navigation rebuild; MRV cards that launch external apps | Frontend `8a3e224`, `8477998`, `0c77e8d`, `cbe4928`. |
| Aug 2026 | JWT auth and `/api/v1` on EC2 Postgres; GHG, PCAF, Scope 3, and IPCC formulas ported to FastAPI; sovereign PPP GDP; motor-vehicle sheet alignment starts | Backend `c9d353f` through `b44edf1`, `1d109ba`. Frontend `9e3d49d`, `94d6f27`, `f94bcae`. |
| Sep 2026 | PCAF motor scores 2–5 wired to imported sheets; data-quality labels; refrigerant fugitive split | Frontend `45b274e`, `6283857`, `0b46750`. Backend `4fc3246`. |
| Oct 2026 | Scope 1 activity screening; backend-authoritative EPA stationary combustion | Frontend `f9e1c4e`, `3eb2b75`. Backend `3211644`, `f7a47e2`. |
| 2–19 Nov 2026 | Checked EC2 deploy; financed Scope 1/2/3 breakdown; UoP preview including sub-sovereign; SSP preview calculate, then reportable Save code with the flag defaulting off | Backend `ac4ec3b`, `8447b73`, `4999b93`, `8cdc2d0`, `81965a9`. Frontend `1cc95f8`, `6314e7f`, `d229616`, `6fe31bb`. |

---

## 4. Development record

Comparisons in this section use the Version 1 snapshot as the previous state. Hosting attempts before 25 March 2026 are how Version 1 was deployed. The Version 2 infrastructure change is the move from that Railway and Supabase setup to EC2 Postgres and the checked deploy job.

### 4.1 Infrastructure and deployment

**What changed.** Version 1’s API was the Railway service at backend `12a5cbc`, after earlier Vercel Mangum deploys. Version 2 added an EC2 process and a GitHub Actions gate (2 November 2026). The SPA stayed a Vite build aimed at Vercel. Supabase remained in the client and in `fastapi_app/database.py`, while new ledger tables were written for EC2 Postgres schemas `app`, `catalog`, and `ref`.

**Why.** Vercel function deploys in November–December 2025 were failing (Python version, Mangum, dependency install). Railway then needed repeated start-command fixes. The November 2026 workflow was added so a push to backend `main` compiles the app, runs a fixed offline test list, and only then SSHs the commit and checks `/health`.

**Previous versus updated.**

| | Version 1 (25 March 2026) | Version 2 (by 19 November 2026) |
| --- | --- | --- |
| API host | Railway, at backend `12a5cbc`. Vercel Mangum was the earlier attempt already superseded inside Version 1 | EC2 via `.github/workflows/deploy.yml` |
| SPA host | Vercel static | Still Vercel-shaped (`vercel.json`). Live SHA not re-proven |
| System of record | Supabase, as described in `docs/architecture/AWS_CONSULTANCY_ARCHITECTURE_BRIEF.md` | EC2 Postgres for the ledger migrations; Supabase client still in the bundle |
| Deploy check | Manual redeploy commits (`1de186a`, `e70ace8`) | Check job plus health check. Check job sets `DATABASE_URL` empty so CI does not touch production |

**Impact.** Operators have a repeatable API deploy. The consultancy brief is out of date if it is read as the current host map. `DEPLOYMENT_PORTABILITY_PAKISTAN.md` (26 October 2026) already recorded that a bank-network install would still call Supabase, EmailJS, Climate TRACE, and other hosts, and that no Docker or systemd unit is in either repo. That portability gap is unchanged on `main`.

**Evidence.** Frontend `8ee4f51`, `7000e81`, `62ada9a`. Backend `f28aac8`, `12a5cbc`, `c9d353f`, `ac4ec3b`, `689af43`. Actions runs in section 2. `db/README.md`. `docs/architecture/AWS_CONSULTANCY_ARCHITECTURE_BRIEF.md`.

**Implementation status.** Committed.

**Deployment status.** Backend `main` through `10966ed` has a successful EC2 deploy job. SPA deploy of `410ebec` is **not verified**. Production migration apply state is **not verified** by those jobs.

**Limitations.** Two database clients remain. `.env.example` still documents Railway and “JWT off in production.” The workflow does not migrate the database.

### 4.2 Backend architecture

**What changed.** The first service calculated finance emissions, facilitated emissions, and climate-risk scenarios. On 3–6 August 2026 the backend gained self-hosted JWT auth, org-scoped `/api/v1` CRUD, a factor service, and ports of the GHG formulas. On 2 November 2026 (`8447b73`) that API surface was extended with GHG record routes, PCAF financing identity, and a financed Scope 1/2/3 breakdown, with an explicit commit message that history was not rewritten. UoP and SSP routers were added in November as separate modules beside `ghg_calc/`.

**Why.** The SPA had been calculating and reading Supabase directly. A server-side engine was required so factors and totals could be rejected when the client sent them, and so portfolio writes could be tied to an organization.

**Previous versus updated.** Browser and Supabase writes for many calculator paths, with a small FastAPI service for finance and scenarios. Updated: FastAPI owns EPA stationary, mobile, and refrigerant records, location-based Scope 2, verified Scope 3 saves, PCAF calculation, and the UoP/SSP preview engines. `routers/calc.py` still mixes HTTP, factor loading, and persistence. That mix is unchanged on `10966ed`. The Version 3 target architecture says not to split that file until a router is already being changed for authorization.

**Impact.** New corporate and PCAF numbers can be produced on the server. Old Supabase entry tables were left in place for dual-read (migration 0009). Callers that still use the legacy routes get a different authority story from the three live EPA forms.

**Evidence.** Backend `c9d353f`, `7c17c31`, `b45d7a1`, `3cd0e51`, `7be5e28`, `94cf25e`, `b44edf1`, `8447b73`, `4999b93`, `8cdc2d0`, `81965a9`. Frontend `9e3d49d`, `6314e7f`, `d229616`.

**Implementation status.** Committed for the modules named above.

**Deployment status.** The API process that served `/health` after the 19 November jobs contains this code. Which routes a production user actually hits still depends on `VITE_USE_JWT_AUTH` in the SPA build, which is unknown.

**Limitations.** `database.py` (Supabase) and `db.py` (SQLAlchemy) both remain. Generic financed-emission create is a different path from the UoP and SSP routers and rejects their formula ids so those products cannot be saved through the generic route.

### 4.3 Database and reference data

**What changed.** Two migration generations exist.

1. **Supabase SQL** under `supabase/migrations/` (frontend repo): organizations and RLS experiments (January 2025 filenames), EPA and IPCC entry tables (February–March 2026 filenames), UK factor tables and RLS (April 2026), ESG readiness columns (May 2026), refrigerant framework fields (June 2026), `ppp_adjusted_gdp` (`20260812120000`).
2. **EC2 evolutionary SQL** under `db/migrations/`:

| File | Role | Apply note in the file or a later doc |
| --- | --- | --- |
| `0001`–`0004` | Schemas, tenancy backfill, `organization_id` not null | Frontend repo. Live apply not re-queried |
| `0005`–`0007` | Move catalog and `ref` factor tables; ETL into factor datasets | Same |
| `0008_phase3a_financed_emissions_unify.sql` | `app.financed_emissions` for `finance` and `facilitated`; old tables kept | Dual-read by design |
| `0009_phase4a_emission_assessments_activities.sql` | `app.emission_assessments` and `app.emission_activities`; backfill from scope and IPCC tables; old tables kept | Dual-read by design |
| `0010`, `0011` | Phase 5A status and keep-versus-drop classification | Not a product feature |
| `0012_ref_ppp_adjusted_gdp.sql` | Country PPP-adjusted GDP for 2024 and 2025 | Used by sovereign and UoP. Regional GDP is not in this table |
| `0013_scope1_activity_screening.sql` | `scope1_screening` jsonb on calculator preferences | Header says SPA and FastAPI expect the column |
| `0014_financed_emissions_financing_instance.sql` | Unique financing instance for non-aggregate rows | 0016 header says this index should already be present and describes it as applied on the EC2 ledger at the time 0016 was written. Not re-queried here |
| `0015_financed_scope_breakdown.sql` | Nullable `financed_scope1/2/3` columns. No backfill. NULL stays “missing,” not zero | 0016 header says already applied on that ledger. Not re-queried here |
| `0016_uop_structures.sql` | UoP draft tables. Does not alter `app.financed_emissions` | Header: do not apply from the SPA copy; do not run from that review |
| `0017_financed_emissions_reporting_year.sql` | Year-aware unique index. Fills `reporting_year` only from JSON already stored | Header: **prepared, not applied** |
| `0018_emission_factor_library.sql` | Library on `ref.factor_datasets` / `ref.factor_rows`. No overwrite of existing values. Does not enable UoP save | Header: **prepared, not applied** |
| `0019_uop_overlap_reviews.sql` | Overlap review records. No automatic subtraction | Phase 5E (7 November 2026): **not applied** |
| `0020_ssp_structures.sql` | SSP draft hierarchy. Checks force draft rows to stay non-reportable | Header still says calculate and reportable save stay disabled and the file is unapplied to staging. Application code later turned preview calculate on. The checks on `ssp_*` were not dropped |

`0021` and `0022` are Version 3 and are out of scope.

**Why.** Portfolio and activity data had grown as many public tables. The `app` schema gives one financed row and one activity row without deleting the old tables. Identity indexes were added so a second save of the same financing instance does not create a silent duplicate. Year was added so two reporting years of one holding can coexist, but only after 0017.

**Previous versus updated.** Per-screen Supabase tables and two finance tables (`emission_calculations`, `finance_emission_calculations`). Updated: unified activity and financed tables, with legacy rows preserved and excluded from verified headlines when the reporting code says so.

**Impact.** Historical rows remain readable. New verified totals depend on the new tables and on the SPA using the API path. A database that has 0014 but not 0017 can store only one year per financing instance; a second year conflicts. That behaviour is documented in `docs/SSP_FINAL_RELEASE_VERIFICATION.md` and applies to any financed row, not only SSP.

**Evidence.** Files above. Frontend commit `c66677b` (Scope 1 fuel factors table). Backend `1d109ba` (PPP GDP catalog). Product audit section 0: production `schema_migrations` was unknown on 11 November 2026.

**Implementation status.** SQL is committed through 0020 on backend `main`. 0001–0011 are in the frontend repo.

**Deployment status.** **Not independently verified** for 0016–0020. 0014 and 0015 are described as already on the EC2 ledger only inside the 0016 comment. 0017, 0018, and 0019 are explicitly prepared-only in their headers or in the 7 November UoP report. 0020 is described as unapplied to staging in its own header. This audit did not open production.

**Limitations.** SPA copies of these files can drift from the backend copies. Applying the SPA file is forbidden by the backend headers. Reference data in Postgres was not re-read; EPA factor documents say live rows were **not verified** against the 15 January 2025 hub during the final Scope 1 check.

### 4.4 Scope 1 calculations

**What changed.** Scope 1 grew from UK-style fuel screens into three layers that must not be collapsed into one “complete Scope 1” claim:

1. **UK / DESNZ fuel, passenger, delivery, and refrigerant screens** (April 2026, `3b54b80`, `eb5a4fa`), with Supabase factor tables and RLS.
2. **EPA+IPCC.** The Mari Energies flow, including flaring and venting and the gas-breakdown PDF, is the Version 1 snapshot (`97340c5`). Version 2 rolled that calculator out to all users on 17 May 2026 (`6fe3d2d`). Research in `EPA_SCOPE1_FLARING_VENTING_METHOD_RESEARCH.md` later found that those screens are not EPA Subpart W. `productionAnnualAssignment` leaves `scope1Keys` empty, so flaring and venting do not enter the annual headline. That exclusion is a Version 2 reporting change, not a new industrial method.
3. **Backend-authoritative EPA** for stationary combustion, mobile combustion, and refrigerant leakage. Accounting versions recorded in the capability inventory and the final verification note: `epa_stationary_biogenic_v1`, `epa_mobile_biogenic_v1`, `epa_refrigerant_v1`. Biogenic CO2 is outside Scope 1. Peat CO2 stays in Scope 1. GWP values used in the golden tests are AR5 (CO2 1, CH4 28, N2O 265). Caller-supplied factors and totals are discarded.

Activity screening (`stationary`, `vehicles_mobile`, `leaks_releases`, `industrial_other`) was added in October 2026 (`f9e1c4e`, migration 0013) so users mark a source before the form is treated as in the inventory.

**Why.** Early screens calculated in the browser from factor maps whose publication year was not stored on the row. The reset was required so a saved tonne matched the server, a failed API call did not fall back to a browser total, and industrial methods that were not EPA Subpart W could not inflate the headline.

**Previous versus updated.** Browser EPA forms and a customer IPCC path could contribute numbers that looked like one inventory. Updated: the three live forms (`StationaryEntryForm.tsx`, `VehiclesMobileSection.tsx`, `EpaRefrigerantEmissions.tsx`) call the record APIs only. Older components (`FuelEmissions.tsx`, on-road and non-road screens) still exist and are not mounted by `EpaCalculatorScreen.tsx`. The UK refrigerant screen was outside the final EPA verification and still has a factor fallback.

**Impact.** A reporting year can show a verified Scope 1 subtotal from stationary, mobile, and refrigerant tonnes. Process emissions, wastewater, and agriculture remain “coming soon” in the 11 November product audit. Flaring and venting remain on hold for the verified total.

**Evidence.** `EPA_SCOPE1_FINAL_VERIFICATION.md`. `RETHINK_CARBON_COMPLETE_CAPABILITY_INVENTORY.md` section 5. Backend `f7a47e2`. Tests named there: `tests/test_epa_scope1_independent_golden.py` (expectations taken from the hub, not copied back from the engine). CI allow-list includes `test_stationary_combustion.py`, `test_mobile_combustion.py`, `test_refrigerant_leakage.py`.

**Implementation status.** The three EPA methods are committed and covered by golden tests. Flaring and venting are committed and **excluded from the headline**. UK Scope 1 is committed and only partly aligned to the same authority rules.

**Deployment status.** Stationary engine code has been on backend `main` since 22 October 2026 and would have been included in later EC2 deploys. Browser acceptance of the three forms was **not verified** in the final EPA note. Live factor-row names for mobile fuels were **not verified**.

**Limitations.** Stationary API allows a missing period even though the form requires `YYYY-MM` (defect recorded in the final verification). Blends and municipal solid waste fail closed. A fuel whose CO2 row and CH4/N2O row use different names fails closed. Refrigerant blend rows are read at runtime from `epa_refrigerant_gwp` and were not re-queried.

### 4.5 Scope 2 calculations

**What changed.** Purchased electricity and purchased heat/steam are calculated on the server as location-based methods.

| Engine | Accounting version |
| --- | --- |
| `ghg_calc/scope2_electricity.py` | `scope2_location_electricity_v1` |
| `ghg_calc/scope2_heat_steam.py` | `scope2_purchased_heat_steam_v1` |
| `ghg_calc/scope2_uk_electricity.py` | `scope2_uk_location_electricity_v1` |
| `ghg_calc/scope2_uk_heat_steam.py` | `scope2_uk_purchased_heat_steam_v1` |

Heat and steam location is taken from organization data (`805e751`, 2 November 2026) instead of assuming the UK. UK DESNZ electricity accepts specific factor years only. Supplier-specific factors are excluded. Purchased cooling is not implemented. Market-based electricity is not implemented. Both exclusions are repeated in the November product audit and in the 2 December architecture roadmap, which leaves them deferred.

**Why.** Scope 2 had been a UK-oriented form with a hardcoded geography. Location-based factors need the site country, and market-based instruments need a residual-mix method that was not specified.

**Previous versus updated.** Heat/steam screens and EPA unit work in February 2026 (`72351e1`, `4b09f46`, migrations `20250209000000`, `20250209100000`). Updated: server engines with a stored accounting version, and a heat/steam country taken from the organization.

**Impact.** Location-based electricity and heat/steam can enter the corporate total. A market-based claim cannot be produced by this code. A purchased-cooling claim cannot be produced.

**Evidence.** Files above. Backend `94cf25e`, `b44edf1`, `a09e2c2`. Frontend `805e751`. `docs/RETHINK_CARBON_PRODUCT_EVIDENCE_AUDIT.md` section 3.5.

**Implementation status.** Location-based electricity and heat/steam: committed. Market-based and cooling: absent.

**Deployment status.** Engines are in the deployed API source. End-to-end production entry was not re-tested here.

**Limitations.** UK and EPA Scope 2 are separate engines. A result label must keep the publisher (DESNZ versus EPA). The results UI has historically said “DEFRA / GHG Protocol” on the UK screen (`UKResultsScreen.tsx` as of the capability inventory).

### 4.6 Scope 3 calculations

**What changed.** Scope 3 began as a large browser section (November 2025 refactor, `cfe903d`) and was split into feature folders through mid-2026 (`docs/architecture/emission-calculator/migration-history.md` describes UI extraction waves; that note is about file ownership, not scientific sign-off).

By the committed Stage 6 note (`SCOPE3_STAGE6_STATUS.md`), verified annual tonnes come only from `app.emission_activities` where `scope=3` and `legacy_source=scope3_verified_activity_v1`, for categories **1, 2, 4, 5, 6, 7, 9, and 12**. The reporting year is read from `raw.activity_meta.period` (`YYYY-MM`), never from `created_at`. The same fingerprint updates one row on retry. Categories 3, 8, 10, 11, 13, 14, and 15 are unsupported, awaiting factors, or reference-only. Legacy `scope3_*` tables are listed and never added. The Scope 3 inventory flag stays partial even when a subtotal is non-zero.

Category 15 in the corporate sense is not the same thing as financed-emission Category 15 reporting. Portfolio Category 15 is the financed module (section 4.7 and 4.10).

**Why.** The browser section could not show whether a category was a verified activity, a legacy row, or an unsupported method. Annual reports were at risk of adding undated legacy rows.

**Previous versus updated.** One orchestrator calculated and saved many categories into per-category tables. Updated: a verified subset with server records and an explicit partial label. The UI extraction moved JSX into `src/features/emission-calculator/scope3/` and left orchestration in `Scope3Section`.

**Uncommitted work after 19 November 2026, still not Version 3.** The working trees contain a large unpublished Category 3 fuel-and-energy implementation (Activities A well-to-tank fuels, B upstream well-to-tank of electricity and heat, C transmission and distribution losses, DESNZ 2026 kg CO2e/kWh checks) in `fastapi_app/ghg_calc/scope3_category3.py` and `routers/scope3_verified.py`, plus frontend edits to fuel-and-energy, leased assets, and sold-products sections. `git diff --stat` shows roughly 1,851 backend lines and 2,086 frontend insertions on top of `main`. This is corporate Scope 3, not the chemical-manufacturing programme. It is **not on `main` and not deployed.**

**Impact.** Committed reports can show a verified Scope 3 subtotal and must still say the inventory is partial. Waste categories 5 and 12 need reviewed waste metadata before they populate production totals (Stage 6 blocker). Unpublished Category 3 code must not be described as a released method.

**Evidence.** `SCOPE3_STAGE6_STATUS.md` (15 pytest + 15 vitest recorded as passed in that note). `SCOPE3_STAGE5_STATUS.md`. Frontend `584b77d` (categories 15 and 16 workflow alignment, April 2026). Backend Stage 6 files named in the status note: `ghg_calc/scope3_records.py`, `routers/scope3_verified.py`.

**Implementation status.** Verified categories 1, 2, 4, 5, 6, 7, 9, 12: committed, always partial. Other categories: not in the verified total. Category 3 A/B/C: working tree only.

**Deployment status.** Committed Stage 6 code is in the API source that deployed on 19 November only to the extent those files were already on `main` before that date. Stage 6’s own note says no production SQL and no deploy was performed as part of that stage. The later EC2 deploys ship whatever was on `main`; they do not prove the waste-metadata blocker was cleared. Unpublished Category 3 is not deployed.

**Limitations.** Stage 6 lists six release blockers, including assessment framework (UK draft versus EPA-only tenants) and the rule not to invent totals for categories 3, 14, and 15. A 2 December regression (section 4.16) found the committed-or-dirty Category 3 function no longer matches `tests/test_scope3_stage4.py`.

### 4.7 PCAF financed emissions

**What changed.** Core asset classes are calculated in the backend `CalculationEngine` and stored on `app.financed_emissions` with `calc_kind=finance`. Classes covered in the 11 November audit and in the September–November commits: listed and unlisted equity and bonds, business loans, project finance, mortgages, commercial real estate, motor vehicles, and sovereign debt.

Motor vehicles moved from a single option to PCAF scores wired to imported sheets (September 2026): fuel-based Score 1, distance and efficiency scores, make/model, vehicle type, and CC-band efficiency. Sovereign debt uses `ref.ppp_adjusted_gdp` (prefer 2025, with a fallback that UoP later refused to do silently) plus user-confirmed territorial emissions. Option 3b asset-based paths were removed from project finance, business loans, and corporate bonds (`55fb0ae`, 12 August 2026).

Identity: migration 0014, one non-aggregate row per organization, counterparty, calc kind, and financing instance. Migration 0017 adds reporting year and is prepared, not confirmed live. Scope columns from 0015 store a breakdown when present; NULL is historical or missing, not zero. Commit `1cc95f8` (2 November 2026) reports financed Scope 1, 2, and 3 separately. Frontend `pcafAuthority.ts` blocks a reportable save of a purely local preview; the server result is the one that may be stored when the JWT path is in use.

**Why.** Browser previews and two legacy finance tables could double-count the same loan or present a local total as the portfolio number. Banks need an attribution factor, a data-quality score, and a stable instance id.

**Previous versus updated.** October 2025 portfolio scenarios and a FastAPI `/finance-emission` route, with SPA formula configs. Updated: server engine, unified table, instance identity, motor-vehicle score sheets, sovereign GDP catalog, and separate scope columns.

**Impact.** A financial-institution user on the authoritative path can calculate the core classes and store them as portfolio rows. Year-to-year history of the same instance is safe only after 0017 is applied. Sovereign results still require a territorial emissions figure; GDP alone is not an emissions result.

**Evidence.** Backend `4fc3246`, `1d109ba`, `a322a0f`, `8447b73`, `b9f4c2e`. Frontend `f94bcae`, `45b274e`, `94d6f27`, `6283857`, `1cc95f8`, `5e073d0`. Migrations 0008, 0012, 0014, 0015, 0017. CI allow-list: `test_pcaf_golden.py`, `test_property_pcaf.py`, `test_motor_sovereign_pcaf.py`, `test_pcaf_phase3a_formula_consistency.py`, `test_pcaf_phase3c_scope_breakdown.py`, `test_financing_instance_identity.py`.

**Implementation status.** Core classes: committed. Year-aware uniqueness: SQL prepared.

**Deployment status.** Engine code is in the deployed API. Whether production users reach it depends on the SPA JWT flag (unknown). Whether 0014, 0015, and 0017 are applied was not re-queried. The 11 November audit already marked full production reportable path as unknown for that reason.

**Limitations.** Sub-sovereign geography is not in the core sovereign catalog (it is a UoP path that demands user-supplied regional data). Motor-vehicle scores are only as good as the imported sheets documented in `docs/motor_vehicle_*.md`. Facilitated rows share the table and are separated by `calc_kind`, not by a second product database.

### 4.8 Facilitated emissions

**What changed.** Facilitated emissions are a separate calculation from financed emissions. `app.financed_emissions.calc_kind` allows `finance` and `facilitated` (migration 0008). The backend module `facilitated_emission_configs.py` is the port of `facilitatedEmissionFormulaConfigs.ts`. The formula uses a facilitated amount, EVIC or total equity plus debt, a weighting factor, and the counterparty’s emissions. Dashboard code is required to show facilitated totals separately and not to fold them into Category 15 financed totals (11 November audit, section 3.7).

The original route `POST /facilitated-emission` has existed since the first backend. August 2026 UI work improved facilitated PCAF inputs (`5eaf7d8`). December 2025 refined the facilitated flow (`27d8589`).

**Why.** PCAF treats facilitated (arranging) exposure differently from an on-balance-sheet financed exposure. Storing both shapes in one table without `calc_kind` would merge them in a portfolio total.

**Previous versus updated.** A dedicated SPA page and a FastAPI route. Updated: the same math persisted on the unified table with an explicit kind, and listed separately in reporting.

**Impact.** An arranger’s figure can be calculated and stored without being added to the financed headline, if the reporting queries keep the kind filter. This audit did not re-execute that dashboard query.

**Evidence.** `fastapi_app/facilitated_emission_configs.py`. `fastapi_app/main.py` route `/facilitated-emission`. Migration 0008. Frontend `5eaf7d8`, `27d8589`. Product audit section 3.7.

**Implementation status.** Committed. The 11 November audit called it implemented and partially tested.

**Deployment status.** Route is in the deployed API. Production use was **unknown** in the November audit and was not re-checked.

**Limitations.** The weighting factor is an input to the formula in code. This audit does not restate a PCAF weighting percentage, because the operational value depends on the option and the standard edition the engine selects. Module-grant checks seen in the dirty `financed_emissions.py` are Version 3 local edits and are not on `10966ed`.

### 4.9 Use of Proceeds

**What changed.** Between 2 and 7 November 2026 the product gained a Use of Proceeds workflow aligned to PCAF 2025 Part A §§5.7, 5.9, and 5.10:

- Draft structure tables (migration 0016): structures, investments, underlying assets, asset calculations.
- Preview calculation reusing sovereign, motor-vehicle, and economic engines (`uop_sovereign.py`, `uop_nested.py`).
- Overlap review that records an evidenced split and does **not** auto-subtract (migration 0019, not applied as of 7 November).
- Sub-sovereign path that accepts only user-provided regional GDP and regional emissions, refuses national catalog GDP as if it were regional, and caps the attribution factor at 1 (Phase 5E.1).
- Reportable portfolio save **implemented and left off**. `UOP_REPORTABLE_SAVE_ENABLED = False` in `uop_reportable.py`. Frontend `UOP_REPORTABLE_SAVE_AVAILABLE` is false in the phase tests.

**Why.** Look-through of a labelled instrument is a different object from a general-purpose business loan. Calculating it in the browser would not bind an approved factor or keep an unresolved overlap out of the portfolio.

**Previous versus updated.** No UoP module in the October 2025 portfolio product. Updated: draft, preview calculate, and a blocked reportable save.

**Impact.** An analyst can structure a use-of-proceeds deal and see a preview. That preview is not an official portfolio balance while the flag is off. Phase 5E.1’s own decision was: preview deployment conditional; apply 0019 no-go; enable reportable save no-go.

**Evidence.** Backend `b9f4c2e`, `4999b93`. Frontend `f665b27`, `6314e7f`. `docs/PHASE_5E_UOP_REMAINING_CAPABILITIES_REPORT.md`. `docs/PHASE_5E1_METHODOLOGY_VERIFICATION.md` (43 pytest passed in that session: `test_uop_phase5e.py`, `test_uop_phase5e1.py`, `test_uop_calculate.py`). Migrations 0016, 0018, 0019.

**Implementation status.** Preview calculate: committed. Reportable save: committed and **gated off**. Overlap table: SQL prepared.

**Deployment status.** Backend UoP code is in the 7 November and later EC2 deploys. The 11 November product audit said production OpenAPI included `/api/v1/uop/*` and the UI was labelled preview. That probe was not repeated on 2 December. Flags default off in source. Migration 0019 was not applied as of the 7 November report.

**Limitations.** No regional PPP table. Economic intensity fails closed without an approved library row for currency, price year, and unit. Gallons are rejected. Nested deals without child assets stay incomplete. Unresolved overlap cannot be reported. Licensed EEIO coverage is not claimed.

### 4.10 Securitization

**What changed.** Securitization (SSP, PCAF §5.8) was built in November 2026 after the 11 November CEO pack had correctly called it unreleased.

| Date | State on `main` |
| --- | --- |
| 11 November morning, product audit | SSP files uncommitted. `SSP_CALCULATE_AVAILABLE` was false. Production OpenAPI had no `/ssp`. Safe wording: not released. |
| 11 November | Preview calculate committed (`8cdc2d0`, frontend `d229616`) and deployed to EC2 (Actions run 42993756298). |
| 19 November | Multi-pool engine, reportable Save path, and UI committed (`81965a9`, `6fe31bb`, `410ebec`) and the API deploy jobs succeeded. |

Calculation methods that passed the 19 November parity note include mortgage and CRE options, motor-vehicle options, and business-loan and corporate-bond options. Unsupported on purpose: company option 3c (it would double-count attribution), other-hard-asset without Scope 1/2, and the Figure 5.8-6 amortization fallback. Pool-of-pools stays non-reportable regardless of flags.

Reportable save writes one parent row to `app.financed_emissions` with `results.reporting_role = ssp_parent`. Draft tables from migration 0020 keep `ssp_holdings_not_reportable_chk` and `ssp_calculations_not_reportable_chk`. The generic financed route rejects SSP formula ids.

Flags in source: `SSP_REPORTABLE_SAVE_ENABLED = False` unless the environment variable is set; frontend `SSP_REPORTABLE_SAVE_AVAILABLE` is true only when `VITE_SSP_REPORTABLE_SAVE_AVAILABLE` is true. Unit tests expect the frontend flag to be false. `SSP_CALCULATE_AVAILABLE = true` in `reportableGuard.ts`, so **preview calculate is on in code** and **portfolio save is off** unless both flags are enabled in the environment.

**Why.** A securitization holding is not a single loan. Collateral, pools, tranches, and the investor’s share have to be stored without writing a reportable tonne until the method and the database indexes are accepted.

**Previous versus updated.** No securitization product through October 2026. Updated: a wizard, draft persistence, a preview engine, and a save path that stays dark.

**Impact.** Demonstrations can show a preview calculation. Management should not say securitization is in the official portfolio. The 19 November verification’s own verdict was GO for isolated verification and **NO-GO** for production reportable save until 0017 is confirmed, the flags are explicitly authorized, and a spot-check is done. This audit found no evidence that those flags were turned on.

**Evidence.** `docs/PHASE_6A_SECURITIZATION_FRONTEND.md` through `docs/SSP_FINAL_RELEASE_VERIFICATION.md`. Backend `8cdc2d0`, `81965a9`, `10966ed`. Frontend `d229616`, `6fe31bb`, `432e2e4`, `410ebec`. Migration 0020. Actions runs in section 2. Recorded tests in the final verification: `test_ssp_final_release.py` 11 passed, `test_ssp_reportable.py` 14 passed, `test_ssp_reportable_postgres.py` 5 passed, Playwright `e2e/ssp-final-release.spec.ts` 2 passed. Phase 6C.3A note: 88 method-parity tests passed and 113 combined SSP calc tests passed, on an isolated stack, with reportable save still disabled at that stage of the day.

**Implementation status.** Preview calculate: committed. Reportable save: committed and **gated off**. Draft SQL: prepared; header says unapplied to staging.

**Deployment status.** API source through `10966ed` was deployed. SPA source through `410ebec` was **not** verified on Vercel. Production flags were **not** verified and default to save-off. Migration 0020 apply state was **not** verified. The final verification document says not to deploy or enable reporting from that task; the later push did deploy the API source via the standing workflow, which is a code deploy, not an authorization to enable the flag.

**Limitations.** 0017 is required before multi-year holdings can be saved safely. Pool-of-pools cannot be reported. The migration 0020 header is stale relative to the code: it still says calculate stays disabled, while `SSP_CALCULATE_AVAILABLE` is true.

### 4.11 Emission factors and scientific methodologies

**What changed.** Factors entered the product as Supabase tables and hardcoded UK maps, then as `ref` datasets (migrations 0006, 0007, 0018). Published methodologies that the code and notes actually name:

| Area | Methodology handling |
| --- | --- |
| EPA Scope 1 | Hub dated 15 January 2025 in the final verification. AR5 GWPs. Biogenic CO2 out of Scope 1. Peat CO2 in Scope 1. |
| UK / DESNZ | Fuel, refrigerant, passenger, delivery, electricity, heat. Publisher year is not uniformly stored on every legacy map. `EmissionFactors.ts` was called out in the capability inventory as not naming a DEFRA year. |
| IPCC flaring and venting | Implemented, then held out of the verified headline because the method research did not support treating it as EPA Subpart W. |
| PCAF | 2025 Part A is the edition cited by the UoP and SSP phase notes (third edition language in the 5E report). Data-quality scores are stored. Motor scores follow imported sheets, not a single global factor. |
| Sovereign | PPP-adjusted GDP for 2024 and 2025. Territorial emissions are a separate input. |
| Factor library | 0018 adds an approval layer. Approved values are immutable; a revision is a new row. The migration says it does not enable UoP reportable save. The November CEO briefing said only a narrow DESNZ set should be described as an approval candidate, and only after a live-database check. |
| ICE educational factors | `docs/emission_factors_data_brief.md` documents a hand-consolidated ICE Educational V5.0 file and states the educational licence is not a commercial licence. |

**Why.** Browser maps could not show which publication a tonne used. Financial calculations need a factor row that has been approved for a currency and a price year, or they need to fail closed.

**Previous versus updated.** Hardcoded factors and per-screen tables. Updated: dataset and row ids, accounting-version strings on Scope 1 and Scope 2 saves, and a prepared library. Historical `emissions_tco2e` is not rewritten when a later factor is published (stated as the rule in the 2 December target architecture, and consistent with 0015’s “no backfill” and 0018’s “no overwrite”).

**Impact.** A saved activity can name its method. It cannot be described as audited to the live factor table, because the final EPA note did not re-read `ref.factor_rows`. Commercial use of the ICE educational file is a licensing question, not a solved one.

**Evidence.** `EPA_SCOPE1_FINAL_VERIFICATION.md`, `docs/EPA_FUEL_TABLES_REFERENCE.md`, `docs/emission_factors_data_brief.md`, migration 0018, `docs/PHASE_5E_UOP_REMAINING_CAPABILITIES_REPORT.md` section 4.

**Implementation status.** Engines and tables: committed. Library approval workflow: SQL prepared. Live row parity: not verified.

**Deployment status.** Unknown for 0018. Factor APIs shipped with the August 2026 backend (`3cd0e51`) and are in later EC2 deploys.

**Limitations.** Do not claim a full DESNZ 2025 or 2026 factor census is loaded. Do not claim ICE factors are licensed for customer use. Do not claim market-based residual mixes exist.

### 4.12 Calculation accuracy and data integrity

**What changed.** Integrity controls that are actually in the committed code and SQL:

- Server engines drop client-supplied factors and totals on the three EPA forms.
- Fail-closed behaviour when a factor row is missing, duplicated, or unit-incompatible (EPA verification matrix).
- Financing-instance uniqueness (0014) and optional reporting year (0017, prepared).
- Scope breakdown columns that do not default NULL to zero (0015).
- Scope 3 fingerprint so a retry updates one verified row and a different input in the same month creates another row.
- UoP and SSP parents are the only reportable rows; child and draft tables are marked non-reportable.
- Overlap is not auto-subtracted.
- Biogenic CO2 excluded from Scope 1; legacy Scope 3 tables excluded from verified annual totals; flaring and venting excluded from the headline.
- Organization id on activity and financed queries when the JWT org context is in use. A 1 December 2026 read-only inspection (`docs/MULTI_TENANCY_SECURITY_AUDIT.md`) found row-level security **off** on `app.emission_activities` and `app.emission_assessments`, and found the API role with `rolbypassrls = true`. Isolation is application-level.

**Why.** The product had accumulated parallel tables and browser math. The integrity work is what makes a second save, a legacy row, or a client-sent total not silently change the headline.

**Previous versus updated.** Client-side totals and multiple tables, with organization filters added unevenly. Updated: server authority on the verified EPA forms and on PCAF when the API path is used, plus identity indexes. Database-enforced tenant isolation was not added.

**Impact.** Verified headlines are narrower and more defensible than the 2025 browser totals. They are not a complete inventory, and they are not protected by Postgres row-level security on the connection the API uses.

**Evidence.** `EPA_SCOPE1_FINAL_VERIFICATION.md` executive summary (calculation PASS, live factor catalog NOT VERIFIED, browser acceptance NOT VERIFIED). Migrations 0014, 0015, 0017. `SCOPE3_STAGE6_STATUS.md`. `docs/MULTI_TENANCY_SECURITY_AUDIT.md` (discovery 1 December 2026; no customer rows selected). `docs/SSP_FINAL_RELEASE_VERIFICATION.md` sections on fingerprint conflicts and org isolation, recorded against an isolated database.

**Implementation status.** Controls above are committed, except 0017 apply state.

**Deployment status.** Code is in the deployed API. Production index state and RLS state: RLS was observed off on 1 December 2026. Index apply state for 0017 was not queried.

**Limitations.** Dashboard isolation across two organizations was not proven (the 2 December regression note says the in-memory test double cannot apply the outer join). A failed Scope 1 load is specified as Unavailable rather than zero; that behaviour was checked in code and tests, not in a production browser session for this audit.

### 4.13 Dashboards and reporting

**What changed.** The company dashboard aggregates emissions, ESG readiness, and, for financial-institution user types, portfolio sections. November 2026 commits kept the overview compact (`3a1804e`) and made calculator reporting follow the backend (`1cc95f8`). `buildReportingTotals` is the shared total for the sidebar, results, dashboard, both PDFs, and CSV (EPA final verification: PASS for that shared function). Rules that the function encodes:

- Scope 1 headline = verified stationary + mobile + refrigerant.
- Scope 2 = location-based electricity and heat/steam when those rows qualify.
- Scope 3 = verified categories only, and the scope stays partial.
- Legacy rows, flaring, and venting stay out.
- A failed load is Unavailable, not a zero total.
- Financed and facilitated figures are not added into the corporate verified total (Stage 6 rule).

ESG readiness is a separate 22-question flow (`490cdba`, May 2026) with completion percent distinct from a readiness score. Topic questionnaires and parts of ESG boundary storage remain in the browser (`localStorage`), as recorded in the capability inventory and the November audit. PDF export is client-side (jsPDF). Climate-risk PDFs contain TCFD narrative text; they are not an ISSB filing.

**Why.** Early dashboards could show a single tonne that mixed verified, legacy, and unallocated rows, and could flash a hardcoded user name (`a971d1e`).

**Previous versus updated.** Mixed client totals and sample reports (`9e42f7c` added hardcoded sample reports in January 2026). Updated: one reporting function with an explicit partial inventory, and financed scopes shown separately when the API path is used.

**Impact.** A dashboard number can be explained as partial. It should not be described as a complete annual inventory or as an assured report.

**Evidence.** `src/features/emission-calculator/results/reportingTotals.ts` (named by the EPA note and Stage 6). Frontend `3a1804e`, `1cc95f8`, `f9ad1ef`, `28a6e92`. `docs/ESG_AUTOMATED_SCORING_DOCUMENTATION.md`. Product audit sections 3.1 and 3.2.

**Implementation status.** Aggregation and partial labels: committed. Full enterprise reporting pack: not claimed by the code.

**Deployment status.** SPA deployment of the November reporting UI is **not verified**. The 11 November walkthrough, cited in the product audit, observed a partial emissions label. That observation predates some of the 19 November SSP UI.

**Limitations.** Emissions trend chart was intentionally hidden (November audit). “Active monitoring modules” was hardcoded empty. AI insight text on the dashboard is a template, not a model. ESG topic answers in `localStorage` are not an audit store.

### 4.14 Authentication and security

**What changed.**

| Control | When | Behaviour |
| --- | --- | --- |
| Company allowlist | 18 November 2025 `7479c9d`, reinforced 2 February 2026 `4e0c934` and 18 December 2025 `31fb7de` | Emails outside the list and outside `@planetive` are limited to Explore. The list is in frontend `roleUtils.ts`. |
| Supabase Auth | Original path | Email and password, reset, and confirmation, when `VITE_USE_JWT_AUTH` is false. |
| Organizations and invitations | December 2025–January 2026, then JWT endpoints 6 August 2026 `da13350` | Membership roles `admin`, `user`, `editor`, `viewer` and permission flags exist in the UI. The November audit found permission gates largely unused on routes. |
| Public signup | Locked 4 February 2026 `bcba4e0`. Register routes commented out (November audit). | Invite or allowlist rather than open registration. |
| FastAPI JWT | 3 August 2026 `c9d353f` | Token carries `sub`, `iat`, `exp`, and email. Organization id is resolved on the server from membership, not taken from the client as a claim. Password reset for JWT was “not available yet” in the 26 October portability note. |
| Org context required | 2 November 2026 `b166d3d` | Calculator saves that use this dependency fail without a membership. |
| Admin ESG | `VITE_ADMIN_PASSWORD` / `X-Admin-Key` | A `VITE_` secret is compiled into the public bundle if it is set. The portability note says the fallback string in the client is a placeholder, not a live key. |
| Row-level security | Supabase migrations experimented with policies in 2025. EC2 ledger, inspected 1 December 2026 | RLS off on the activity and assessment tables; API role bypasses RLS. |

**Why.** The product holds customer inventories and portfolio exposures. The 2025 app was a shared Supabase project with client keys. The 2026 API adds an organization check in application code. It does not yet add a database role that cannot see another tenant.

**Previous versus updated.** Supabase session and a small API with broad CORS (`058472a` allowed all origins without credentials). Updated: optional JWT, required org context on the new routes, and an allowlist that still decides who may open the company UI.

**Impact.** Allowlisted users can reach calculators. Everyone else is steered to Explore. Cross-tenant isolation depends on every query remembering `organization_id`. The 1 December audit lists neighbouring paths that still isolate by user id rather than organization. Those paths were marked untested against a second organization.

**Evidence.** Commits above. `DEPLOYMENT_PORTABILITY_PAKISTAN.md`. `PERMISSION_SYSTEM.md`. `docs/MULTI_TENANCY_SECURITY_AUDIT.md`. `.env.example` lines that still say production stays on Supabase Auth. Frontend `d3ff0e4` (11 November 2026) sends portfolio reads to the EC2 API during JWT sessions so those screens stop calling a retired Supabase project.

**Implementation status.** Dual auth and allowlist: committed. Database-enforced tenancy: not implemented on the EC2 role that was inspected.

**Deployment status.** JWT-on versus JWT-off in the live SPA build: **unknown**. API auth code: deployed with the EC2 app. RLS finding: observed on the live database on 1 December 2026 during a read-only Version 3 discovery. No penetration test was part of that audit or of this one.

**Limitations.** `@planetive` emails receive full frontend access by string match. That is not an organization grant. Version 3’s module-grant design is the intended replacement and is not Version 2 behaviour. Service-role keys must not be placed in `VITE_` variables.

### 4.15 Frontend and user experience

**What changed.** The SPA is the only user interface for Version 2. Major UX episodes on `main`:

- Marketing and solutions pages rebuilt in July 2026 (`0c77e8d`, `7c46c0d`, `44273d4`), including module landing pages.
- Corporate versus financial-institution navigation (`bff031f`, `71f5425`, `27b7a4b`).
- Calculator choice between UK and EPA (`d301bec`), then EPA activity screening and a sticky sidebar (`f9e1c4e`, `c6580dd`, `def022f`).
- Feature-folder moves for explore, projects, and marketing (`6b295a8`, `d2fa216`, `7d54905`) so routes could stay stable while files moved. Documented in `docs/architecture/`.
- MRV cards renamed Terra, Helios, and Sequest (`a2cefdb` and follow-ups). They launch external apps or say coming soon. They are not in-repo monitoring engines.
- Supply-chain page exists; the November audit classifies Supply Chain Intelligence as a restricted stub.
- AI advisor rewritten as a guided question flow (`4ad77ba`). The November audit classifies it as a guided demo, not a generative model.
- SSP and UoP wizards added in November, with preview labelling and save controls tied to the flags in sections 4.9 and 4.10.
- Portfolio company add flow and financed-emission reopen behaviour (`5474c4d`, `e6c5199`, `5e073d0`).

**Why.** The October 2025 app was a portfolio and scenario tool with a carbon-credit framing. Buyers needed a calculator, a bank workflow, and a public site that did not over-claim methods that were still partial.

**Previous versus updated.** A single dashboard and portfolio. Updated: two product lines in the sidebar, EPA and UK calculators, ESG topics, explore catalogs (projects, CCUS, BESS, markets, country emissions), and financial wizards. Registration UI was removed from the mounted routes.

**Impact.** The interface can demonstrate corporate measurement and financial-institution workflows. Several tiles (MRV, supply chain, AI, securitization save, UoP save) are previews or external links. The July marketing copy is not evidence that those tiles calculate inside this repository.

**Evidence.** Commits above. `docs/architecture/folder-structure.md`, `routing.md`, ADRs 001–003. Product audit sections 3.11–3.20 (MRV, supply chain, AI, explore, projects).

**Implementation status.** Screens listed as mounted in the 26 October capability inventory remain the right map, with the November UoP and SSP screens added on top. Preview flags override any impression that a button saves a reportable result.

**Deployment status.** Vercel is the intended SPA host. The commit actually served on `rethinkcarbon.io` after 11 November 2026 was **not** verified. Backend UX that depends on the API is only live when the SPA points at `https://api.rethinkcarbon.io` and, for portfolio reads, when JWT mode is on.

**Limitations.** React major version moved to 19 in July 2026 (`57b567a`, `0c769e8`) to unblock the Vercel install. That is a build change, not a methodology change. Uncommitted Scope 3 section edits (section 4.6) are not part of the shipped UI.

### 4.16 Testing and quality assurance

**What changed.** Three layers of tests exist. They do not all run in production deploy.

| Layer | What runs | What it does not prove |
| --- | --- | --- |
| Backend deploy check | On every `main` push since 2 November 2026: compile, import `fastapi_app.main:app` with a dummy JWT and an empty `DATABASE_URL`, then pytest allow-list: financing identity, PCAF golden, fuel golden, property, motor/sovereign, phase 3A and 3C, historical reconciliation, stationary, refrigerant, mobile | No API `TestClient` routes, no live Postgres, no Scope 2/3 suite, no UoP/SSP suite. A green deploy does not mean those suites passed |
| Phase notes (local or isolated Postgres) | UoP 43 passed (7 November note). SSP final 11 + 14 + 5 pytest and 2 Playwright (19 November note). SSP method parity 88 and combined calc 113 (6C.3A note). Scope 3 Stage 6: 15 pytest and 15 vitest. EPA golden tests named in the final verification | Isolated databases. Not production. Several notes say the task itself must not deploy |
| 2 December 2026 regression | Recorded in `docs/ARCHITECTURE_PHASE_A_REGRESSION_RESULTS.md` while Version 3 Phase A added only `tests/test_phase_a_tenant_isolation.py` (8 passed). Backend unit/API excluding disposable Postgres: **682 passed, 2 failed**. Disposable Postgres: **52 passed, 2 failed**. Frontend `npm test`: **457 passed, 2 failed** | This run is a Version 3 boundary measurement. It saw the working tree, including unpublished Category 3 code. It is not a Version 2 release certificate. Playwright was not run |

**Failures recorded on 2 December, described there as existing contract drift rather than edited scientific expectations:**

- `tests/test_scope3_stage4.py` still expects a `success` key. Category 3 now returns `ok`, `save_allowed`, and `status`.
- Two SSP Postgres tests in `test_ssp_calc_phase6c2_postgres.py` sent camelCase `financingInstanceId` and received 422.
- Frontend waste parity case `waste_explicit` no longer matches the fixture.
- `reportingBoundary.test.ts` expects a complete inventory from a legacy waste row; `buildReportingTotals` correctly stays partial without verified Scope 3.

The same regression note says the deploy allow-list would stay green because none of those four files are in the allow-list. That matches the workflow comments.

**Why.** The product’s scientific claims rest on golden tests and on phase notes. The deploy job was deliberately kept offline so a push cannot query production.

**Previous versus updated.** Little automated coverage in the October 2025 portfolio app. Updated: golden tests in CI, plus large phase suites that run only when someone starts them, often against disposable Postgres (`tests/pg_isolated.py` refuses a non-local URL).

**Impact.** A green EC2 deploy supports the allow-listed engines. It does not support a claim that UoP, SSP, Scope 3, or browser flows passed on that commit. The 19 November SSP document is the evidence for SSP, and it is an isolated-stack result.

**Evidence.** `.github/workflows/deploy.yml` lines that name the allow-list. Phase documents cited above. `docs/ARCHITECTURE_PHASE_A_REGRESSION_RESULTS.md`. `e2e/vitest-regression.log` shows the waste and reporting-boundary failures; the Phase A note is the counted summary (457 passed, 2 failed) and should be preferred over a raw log that may include extra local runs.

**Implementation status.** Tests are committed for the allow-list and for the phase modules. Four known mismatches were open on 2 December.

**Deployment status.** Allow-list tests ran inside the successful 19 November deploy jobs (the check job is `needs` for deploy). Full pytest and vitest did not.

**Limitations.** No production browser login was part of this audit. ESG scoring tests are not in the deploy allow-list. Password-reset and login HTTP flows were listed as not proven in the 2 December note.

---

## 5. Deployment matrix for release wording

| Capability | Code on `main` 19 Nov 2026 | Production API process | Safe to call operational |
| --- | --- | --- | --- |
| EC2 API health | Yes | Deploy jobs on 19 Nov passed `/health` | The process was up after those deploys. This audit did not call `/health` again |
| EPA stationary, mobile, refrigerant | Yes | In deployed source | Calculation code yes, with the exclusions in section 4.4. Live factor rows and browser sign-off not verified |
| Flaring and venting | Yes, and excluded from the headline | In source if those routes shipped | **No** as a verified Scope 1 tonne |
| Location-based Scope 2 | Yes | In deployed source | Yes as location-based only. Market-based and cooling **no** |
| Verified Scope 3 subset | Yes | In deployed source for files already on `main` | Partial only. Categories outside 1, 2, 4, 5, 6, 7, 9, 12 **no** |
| Category 3 Activities A/B/C | Working tree only | No | **No** |
| Core PCAF classes | Yes | In deployed source | Only on the JWT/API path, and only if the identity migrations in use match what the release note assumes. 0017 apply state unknown |
| Facilitated emissions | Yes | Route deployed | Separate from financed. Production usage not re-verified |
| Use of Proceeds preview | Yes | In deployed source since 7 Nov | Preview only. Reportable save **off** by default |
| Use of Proceeds portfolio save | Code present, flag false | Flag not shown to be enabled | **No** |
| Securitization preview calculate | Yes since 11 Nov | API deployed 11 Nov and 19 Nov | Preview. SPA deploy of the 19 Nov UI not verified |
| Securitization portfolio save | Code present, flag false | Flag not shown to be enabled | **No** |
| Module grants, industries, chemical / PTA methods | Not on these commits | No | **No.** Version 3 |
| Row-level security on the ledger | Not enabled on the tables inspected 1 Dec | Observed off | **No** |

---

## 6. Remaining limitations that a Version 2 release note should keep

1. Version 1 is the backup snapshot `97340c5` (25 March 2026) in `Planetive/rethink-carbon-backup`. GitHub records that repository as created on 25 May 2026; the version line follows the snapshot commit named in the repository description, not the upload timestamp. Anything already in that tree, including the Mari EPA+IPCC flow, is not a Version 2 deliverable.
2. Inventories are partial by design. Purchased cooling, market-based Scope 2, process emissions, wastewater, and agriculture are not verified methods.
3. Flaring and venting must stay out of the verified headline until a reported method is accepted. That acceptance is not in Version 2.
4. UoP reportable save and SSP reportable save are built and switched off. Preview calculate for both is in the API that deployed. Calling either one “live in the portfolio” is not supported.
5. Migrations 0017, 0018, 0019, and 0020 are not confirmed on production. 0016’s comment is the only statement that 0014 and 0015 were already on the EC2 ledger, and it was not re-checked.
6. The SPA’s auth mode in production is unknown. `.env.example` still says Supabase Auth and Railway.
7. Tenant isolation is application code. The API role inspected on 1 December 2026 bypasses row-level security, and RLS was off on the activity tables.
8. The deploy job’s tests are a subset. Four mismatches were open on 2 December outside that subset.
9. Unpublished Scope 3 Category 3 and leased-asset edits are local work, not a release.
10. ICE educational factors are documented as educational-licence data.
11. MRV, supply-chain intelligence, and the AI advisor are not calculation engines in this repository.
12. Version 3 files must not be folded into the Version 2 note: Noventra, PTA, organization industries, module grants, and migrations 0021–0022.

---

## 7. Primary sources

| Source | Use |
| --- | --- |
| `Planetive/rethink-carbon-backup`, commit `97340c5` | Version 1 cutoff. Repository description dates the snapshot 25 March 2026. GitHub `createdAt` is 25 May 2026 |
| `git log` on both `main` branches | Chronology. Commits through `97340c5` are Version 1. Commits from `eb1acb9` / `c9d353f` through 19 November 2026 are Version 2 |
| `gh run list` for `Planetive/carbon-credit-backend` | EC2 deploy success |
| `db/migrations/0008`–`0020` and `supabase/migrations/` | Schema intent and “prepared, not applied” headers |
| `EPA_SCOPE1_FINAL_VERIFICATION.md`, `SCOPE3_STAGE6_STATUS.md`, Phase 5E, 5E.1, 6A–6D, and `SSP_FINAL_RELEASE_VERIFICATION.md` | Method status and recorded test counts |
| `RETHINK_CARBON_COMPLETE_CAPABILITY_INVENTORY.md`, `docs/RETHINK_CARBON_PRODUCT_EVIDENCE_AUDIT.md` | Earlier snapshots. The 11 November SSP paragraphs are superseded by the 19 November commits |
| `docs/MULTI_TENANCY_SECURITY_AUDIT.md` | Live RLS observation on 1 December 2026 |
| `docs/ARCHITECTURE_PHASE_A_REGRESSION_RESULTS.md` | 2 December test counts, including known failures |
| `DEPLOYMENT_PORTABILITY_PAKISTAN.md`, `.env.example`, `.github/workflows/deploy.yml` | Host and auth assumptions |
| Version 3 document set listed in section 1 | Boundary only. Not Version 2 scope |
