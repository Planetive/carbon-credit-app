# Rethink Carbon target architecture

Date: 2 December 2026. Phase A design. No production code was moved.

This updates `docs/PROPOSED_MODULAR_ARCHITECTURE.md`. The earlier document is still the right shape. Two decisions change:

- Do not infer module grants from `profiles.user_type`. That field is self-editable, and a financial-institution value is not evidence that the organization was sold PCAF.
- Extend `fastapi_app/org_permissions.py` and `user_organizations.permissions`. Do not add a second permission system.

Purchased cooling and market-based electricity stay deferred. Noventra calculators stay deferred.

## Current system

```mermaid
flowchart LR
  react[React routes and sidebar]
  api[FastAPI routers]
  engines[ghg_calc and PCAF engines]
  db[(PostgreSQL app public ref)]
  react -->|JWT sub and email| api
  api -->|require_org_context| engines
  engines --> db
```

`fastapi_app/main.py` registers every router on one process. `ghg_calc/` holds corporate and Scope 3 engines. PCAF, Use of Proceeds, and securitization sit as top-level modules beside them. `routers/calc.py` both accepts HTTP and loads factors. `database.py` is the old Supabase client. `db.py` is the SQLAlchemy pool. Industry is not stored. Navigation uses `user_type` and an email allowlist.

## Target system

One modular monolith. Same React app, same FastAPI process, same PostgreSQL database.

```mermaid
flowchart TD
  subgraph client [React workspace]
    onboard[Onboarding questionnaire]
    nav[Navigation from entitlements]
  end
  subgraph api [API layer]
    http[Thin routers and typed schemas]
    authz[Authorization]
  end
  subgraph domain [Domain services]
    tenancy[Organizations memberships facilities]
    modules[Module registry and grants]
    corporate[Corporate GHG]
    financial[Financial emissions]
    industrial[Sector methods]
    reporting[Reporting]
  end
  science[Scientific engines factors GWP units]
  data[(PostgreSQL)]
  onboard --> http
  nav --> http
  http --> authz --> domain
  corporate --> science
  financial --> science
  industrial --> science
  domain --> data
  science --> data
```

## Dependency rules

| From | May use | Must not use |
| --- | --- | --- |
| Routers | Schemas, authorization, one domain service | Factor SQL, formula arithmetic, another router |
| Authorization | Membership, grants, permission keys | Calculation engines |
| Corporate, financial, industrial services | Scientific engines, repositories | Each other’s private tables, except through a stored activity or an explicit import |
| Scientific engines | Factor reads, unit conversion, version constants | Organization lookups, HTTP, grants |
| Reporting | Stored results and their formula version | A silent recalculation with today’s factor |
| Platform tenancy | Organizations, facilities, onboarding answers | Emission formulas |
| React | Entitlement API | A local email list as the source of access |

Scientific code receives an organization id only when it must read a private factor. It does not decide whether the module is entitled. The router does that before the engine runs.

## Four separate axes

These are not synonyms.

| Axis | Stored on | Question it answers | Example |
| --- | --- | --- | --- |
| Customer type | Organization | What kind of customer is this legal entity? | `corporate_operator`, `financial_institution`, `mixed` |
| Industry | Organization, one primary and zero or more secondary | What does the organization operate in? | Primary `chemical_manufacturing` |
| Module applicability | Code registry | Which industries and activities can use this calculator? | Stationary combustion applies to many industries |
| Grant and permission | `organization_modules` and membership `permissions` | Is this organization licensed, and may this person run it? | Viewer may view, not save |

`counterparties.sector` stays the PCAF classification of a borrower. It is not the organization’s industry.

`profiles.user_type` stays until the workspace reads grants. It is a legacy hint. It must not create grants and must not satisfy an authorization check.

## Data model

```mermaid
erDiagram
  organizations ||--o{ organization_industries : classified
  organizations ||--o{ organization_modules : granted
  organizations ||--o{ facilities : operates
  organizations ||--o{ user_organizations : members
  organizations ||--o| organization_profiles : configured
  organizations ||--o{ onboarding_responses : answered
  facilities ||--o{ emission_activities : optional
  emission_assessments ||--o{ emission_activities : contains
  organizations ||--o{ emission_assessments : owns
```

`organization_profiles` holds customer type, countries, objectives, and reporting flags. Industries are rows, not a single text column, so a secondary industry does not overwrite the primary. Exactly one `is_primary = true` per organization, enforced by a partial unique index.

`organization_modules` is the only grant. A row is inserted by an operator after review, or by a migration that lists named organizations explicitly. A migration that says “every `financial_institution` profile gets PCAF” is not allowed.

`onboarding_responses` stores the questionnaire. Answers may recommend modules. They do not set `enabled = true`, and they do not mark a `planned` module as usable.

`facilities.organization_id` is required. `emission_activities.facility_id` is nullable so current rows remain valid. `parent_organization_id` remains a legal-entity link. A child organization does not inherit activities, grants, or facilities.

## Module authorization

```mermaid
sequenceDiagram
  participant User
  participant Router
  participant Authz
  participant Engine
  participant DB
  User->>Router: POST calculation
  Router->>Authz: membership status active
  Authz->>Authz: module granted and status active
  Authz->>Authz: permission can_calculate
  Authz->>Engine: inputs only
  Engine->>DB: factor version pinned on the row
  Engine->>DB: insert activity for this organization
```

Missing membership, inactive membership, missing grant, or missing permission returns 403. Another organization’s assessment id returns 404, as it does today. The generic `POST /emission-activities` path must use the same check once methods are registered. Until a method is in the registry, that endpoint must reject it rather than store it. Existing saved methods stay in the registry as `active`.

## Backend folders

Target, reached by moving one domain at a time and leaving a re-export at the old path until imports are gone.

```text
fastapi_app/
  main.py
  platform/
    auth/            # auth_security, auth_deps, auth_routes
    tenancy/         # organizations, membership, facilities, org context
    access/          # org_permissions, module checks
    onboarding/
  corporate_ghg/
    routers/
    services/
    engines/         # current ghg_calc corporate and scope 3
  financial/
    pcaf/
    facilitated/
    use_of_proceeds/
    securitization/
  industrial/
    engines/         # empty until a method is approved
  science/
    factors/
    units/
    versions/
  reporting/
  infrastructure/
    db.py
    migrations/
  routers/           # temporary re-exports during the move
  ghg_calc/          # temporary re-exports during the move
```

### What stays where it is for now

| Area | Treatment |
| --- | --- |
| `ghg_calc/stationary_combustion.py`, `mobile_combustion.py`, `refrigerant_leakage.py`, `scope2_electricity.py`, `scope2_heat_steam.py` and their record modules | Unchanged. Later moved under `corporate_ghg/engines` with the same formula ids |
| `calculation_engine.py`, `property_pcaf.py`, `motor_vehicle_pcaf.py`, `sovereign_pcaf.py`, `uop_*`, `ssp_*` | Unchanged. Later grouped under `financial/` |
| `factor_library.py`, `factor_models.py`, `factor_service.py`, `unit_conversions.py` | Unchanged. Later grouped under `science/` |
| `auth_org.py`, `routers/deps.py`, `org_permissions.py` | Behaviour changes in a later phase. Files stay until the access package exists |
| `ghg_models.py` `app` schema | Stays the inventory |
| Frontend EPA, UK, Scope 3, PCAF, Use of Proceeds, and securitization screens | Stay. Navigation later reads grants |

### What is mixed today

| File | Mixed responsibilities |
| --- | --- |
| `routers/calc.py` | HTTP, factor loading, engine calls, and persistence |
| `main.py` | Process startup, CORS, and the full route map |
| `database.py` and `db.py` | Two database clients |
| `schemas_v1.py` | Profile, organization, portfolio, and inventory contracts in one module |
| `DashboardSidebar.tsx` and `roleUtils.ts` | Navigation, product line, and a hardcoded email list |
| `org_permissions.py` | Project permissions that the calculation routes never read |

Split `calc.py` only when a router is already being changed for the authorization gate. Do not reorder the file as a standalone cleanup.

## Scientific versioning

Every saved activity already has `method`, `legacy_source`, `factor_dataset_id`, and `factor_row_id`. New methods add `formula_version` inside `raw` the same way the current engines store `epa_stationary_biogenic_v1`. Reporting displays the stored result. A later factor publication creates a new row and a new version. It does not update historical `emissions_tco2e`.

Scope 3 saves already use `activity_input_fingerprint` in `ghg_calc/scope3_records.py` and update the same row on retry. Scope 1 and 2 generic creates do not. New writes, including the generic endpoint once it is gated, use the same fingerprint rule: the same organization, assessment, method, period, facility, and input hash update one row.

An engine that can describe the same tonne as another engine, such as fuel in a boiler and process carbon, must declare that boundary in the method record. The reporting total includes a method only when the registry says it is reportable. Flaring and venting stay unreported until that flag is set.

## Engineering standards

| Topic | Standard |
| --- | --- |
| Layout | One domain package. Routers stay thin. Old paths re-export until callers move |
| Contracts | Pydantic models for every new request and response. No raw dicts on new routes |
| Authorization | One dependency: active membership, grant, permission. Routers do not reimplement it |
| Validation | Engines reject unknown units and geographies. They ignore client-supplied totals |
| Versions | Formula id and factor row id stored on the activity. History is not rewritten |
| Transactions | One transaction per save. `SET LOCAL` tenant id inside it when row-level security arrives. Roll back the whole save if the reportable flag cannot be written |
| Retries | Fingerprint lookup before insert, as Scope 3 already does |
| Errors | 403 for authorization, 404 when the id is outside the organization, 422 for a scientific refusal. Do not return another tenant’s row in an error body |
| Logging | Structured event with request id, organization id, method, and formula version. No quantities in info logs. Audit table for grant changes and factor review, extending `factor_library_audit` |
| Migrations | Forward-only SQL in `db/migrations`, applied by `rethink_migrate` on a disposable database first. Never a migration that grants modules from `user_type` |
| Tests | Scientific golden tests stay. New security tests use synthetic ids. Postgres tests use `tests/pg_isolated.py` and refuse the production host |
| CI | The deploy workflow’s check job stays offline. Add the Phase A file only when it has no database. Do not point CI at production |
| Secrets | `DATABASE_URL`, `JWT_SECRET`, and admin keys stay in the environment. The browser does not receive a service-role key |

## Connection pooling

The pool is five connections plus ten overflow. Authorization and row-level security must assume a connection is reused. Tenant context is transaction-local. Check-in resets it. Details are in `docs/ARCHITECTURE_PHASE_A_SECURITY_BASELINE.md`.
