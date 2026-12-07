# Proposed modular architecture

Discovery date: 1 December 2026. This is a design. It does not add tables, routes, or calculators.

The working rule: extend `public.organizations`, `public.user_organizations`, and `app.emission_activities`. Do not add a second calculator store, a second factor store, or a database per industry.

## What stays

- One PostgreSQL database.
- `ref.*` for published scientific factors shared by every tenant.
- `ref.factor_library_entries.organization_id` for a tenant’s own factors. Null organization id means a platform-approved shared factor. Approval already refuses to publish a tenant factor globally.
- `app.emission_assessments` and `app.emission_activities` as the inventory. New methods are new `method` and `legacy_source` values, as in `docs/NOVENTRA_PROPOSED_IMPLEMENTATION_PLAN.md`.
- `require_org_context` and the organization filter on activity reads and writes.
- PCAF, facilitated emissions, Use of Proceeds, and securitization tables and routes. They become modules that an organization is granted, not code that is rewritten.
- `profiles.user_type` until navigation reads entitlements. After that it is a legacy product-line hint, not an industry.

## What is added

```mermaid
flowchart TD
  org[public.organizations]
  industries[organization_industries]
  modules[Code module registry]
  grants[organization_modules]
  member[user_organizations.permissions]
  facility[public.facilities]
  api[Existing calc routers plus new methods]
  activity[app.emission_activities]
  refdata[ref.factor_rows and factor library]
  org --> industries
  org --> grants
  modules --> grants
  org --> member
  org --> facility
  grants --> api
  member --> api
  facility --> activity
  api --> activity
  api --> refdata
```

### 1. Organization industry profile

Add `public.organization_industries`:

| Column | Purpose |
| --- | --- |
| `organization_id` | Tenant. Foreign key to `organizations`. Cascade on delete |
| `industry_code` | Stable code: `financial_services`, `oil_and_gas`, `chemical_manufacturing`, `agriculture`, `other` |
| `is_primary` | One primary row per organization. More rows allowed |
| `created_at` | Audit |

Primary key `(organization_id, industry_code)`.

This is not `counterparties.sector` and not `profiles.user_type`. A bank that also operates a physical site can hold `financial_services` and another code. Noventra holds `chemical_manufacturing` only, unless the client later needs a second code.

Labels and descriptions can live in the same code registry as modules. A `ref.industries` table is optional and not required for the first client.

`parent_organization_id` stays a legal-entity hierarchy. It does not grant the parent’s modules or the parent’s activities to the child.

### 2. Module registry

Keep the registry in code (`fastapi_app` module list and a matching TypeScript list), not in a table that tries to store Python. The code is the implementation. The table in the next section only records grants.

Each entry:

| Field | Example |
| --- | --- |
| Module id | `chem_pta_process` |
| Name | PTA process carbon balance |
| Applicable industries | `chemical_manufacturing` |
| Methodologies | `pta_process_v1` |
| Permission | `can_calculate` to run, `can_export` to export |
| Frontend route | Section inside the existing EPA inventory, not a new site |
| Backend endpoints | Existing `/calc` prefix plus the new save function |
| Status | `planned`, `active`, `hidden` |
| Reporting | Included in `buildReportingTotals` or explicitly excluded |

Seed the registry with the modules already in production: stationary, mobile, refrigerants, electricity, heat and steam, Scope 3, financed emissions, facilitated emissions, Use of Proceeds, securitization. Mark flaring and venting as `hidden` from the verified total until a reported method exists. Mark PTA, off-gas, oxidation, wastewater, fire suppression, SF6, fertilizer, soil, and livestock as `planned`.

Shared modules list several industries. They are not copied.

### 3. Organization module entitlements

Add `public.organization_modules`:

| Column | Purpose |
| --- | --- |
| `organization_id` | Tenant |
| `module_code` | Id from the registry |
| `enabled` | Boolean |
| `granted_at` | When it was turned on |
| `granted_by` | User id, nullable for a migration backfill |

Primary key `(organization_id, module_code)`.

Industry suggests a default set. The grant is what the API checks. A chemical organization does not receive `pcaf_financed` just because a user changes `user_type`. A financial institution keeps every module it uses today through a one-time backfill, so existing screens do not go blank.

Check order on a calculation route:

1. Authenticated user.
2. `require_org_context`.
3. `organization_modules` contains this module and `enabled` is true.
4. Membership role or `permissions` allows the action.
5. Existing engine and organization filter.

Missing grant returns 403. It does not return another tenant’s data.

Frontend navigation reads the same grant list. Hiding a link is not the control.

### 4. User permissions

Do not add a new role table. Extend the jsonb already on `public.user_organizations.permissions`.

| Key | Action |
| --- | --- |
| `can_calculate` | Run and save a granted module |
| `can_edit_activities` | Update and delete activities |
| `can_approve` | Approve a submission or a factor review |
| `can_export` | Download dashboard and inventory exports |
| Existing `can_invite_users` and `can_manage_organizations` | Unchanged |

`admin` and `owner` keep full access inside their organization. `viewer` defaults to read. The live database has one viewer; today that viewer is not blocked by the calc routes. The new check closes that gap for every role, not only for Noventra.

Map these keys on the SQLAlchemy model so the raw SQL exception in `_membership_permissions` is no longer the only reader.

### 5. Facilities

Add a thin `public.facilities` table when the first industrial tenant has more than a name in a text field:

| Column | Purpose |
| --- | --- |
| `id` | Primary key |
| `organization_id` | Tenant. Required |
| `name` | Site name |
| `country_code` | Factor geography hint |
| `status` | `active` or `inactive` |

Add nullable `facility_id` on `app.emission_activities`. Null means “not yet assigned”, which keeps every existing row valid. Do not build an equipment-maintenance system. Equipment type can remain in `raw` until a register is justified.

One Noventra site can be a single facility row. Reporting then filters on that id. A later site is another row in the same table, not another organization, unless it is a separate legal entity.

## Request path after the change

```mermaid
sequenceDiagram
  participant User
  participant App
  participant API
  participant Grants as organization_modules
  participant Engine
  participant DB as app.emission_activities
  User->>App: Open PTA calculator
  App->>API: GET entitlements
  API->>Grants: enabled for this organization
  Grants-->>App: chem_pta_process
  User->>App: Enter activity data
  App->>API: POST calc with assessment id
  API->>API: membership, grant, permission
  API->>Engine: server-side factors only
  Engine->>DB: insert organization_id, method, facility_id
  DB-->>User: saved activity in the annual total
```

## Data placement

| Data | Where | Isolation |
| --- | --- | --- |
| Published factors, GWP tables used by engines | `ref.factor_rows` and code constants | Shared. No organization id |
| Tenant custom factors | `ref.factor_library_entries` with `organization_id` | Current organization on read, match, and review |
| Industry codes and grants | `organization_industries`, `organization_modules` | Per organization |
| User rights | `user_organizations.role` and `permissions` | Per user per organization |
| Facilities | `public.facilities` | Per organization |
| Activity inputs and results | `app.emission_activities` | Per organization. Optional facility |
| Assessment totals | `app.emission_assessments` | Per organization |
| PCAF, SSP, Use of Proceeds | Existing `app` tables | Unchanged, then gated by module grant |
| Evidence files | Not present for GHG activities. Provenance is `raw` plus factor ids | When files are added, the object key must include `organization_id` and the API must check it |
| Browser drafts | Should move to an organization-scoped preference row | Today they are localStorage |

One shared database is enough. A separate database per industry would split factors, membership, and the activity store without adding an isolation property the organization id does not already provide. No contractual or regulatory requirement for a separate database was identified in this codebase.

## Backfill so current tenants do not break

**Recommendation, not a migration executed here.**

For each existing organization, look at the `user_type` values of its members only as a temporary hint:

- If any member is `financial_institution`, grant the modules that those screens already call: corporate Scope 1 and 2 engines they can already open, Scope 3, financed emissions, facilitated emissions, Use of Proceeds, and securitization.
- If members are only `corporate`, grant the corporate engines and Scope 3, and do not grant PCAF modules.
- Do not set `chemical_manufacturing` on any existing organization in that backfill.

Then change the PCAF routers to require the grant. Organizations included in the backfill keep working. A new chemical organization without the grant receives 403 on `/financed-emissions` even if someone sets `user_type` to `financial_institution`.

Apply the same pattern before hiding sidebar items, so the API and the navigation cannot disagree.

## Consolidated gap matrix

| Capability | Current implementation | Existing evidence | Gap | Proposed change | Priority |
| --- | --- | --- | --- | --- | --- |
| Organization industry | Not stored | `organizations` columns; no industry, module, or facility table | Cannot represent chemical manufacturing or multi-industry tenants | `organization_industries` | P0 before Noventra calculators |
| Product line | `profiles.user_type`, two values | Profile patch allowlist; 16 financial-institution and 5 corporate profiles | Used as if it were an industry. Self-service. Defaults disagree until the profile loads | Keep for current navigation, then read grants | P0 |
| ESG sector | Hardcoded list, browser draft | `BoundarySettingScreen.tsx`, `storage.ts` key not scoped to user or org | Not tenant configuration. Shared on one browser profile | Leave the draft. Do not use it as the industry profile | P2 |
| PCAF counterparty sector | Free text on the counterparty | `counterparties.sector` | Must stay independent of the tenant’s industry | No change to the column | P2, do not merge |
| Multi-industry organization | Unsupported | No multi-value field | A mixed group cannot be represented | Several rows in `organization_industries` | P1 |
| Calculator visibility | Email allowlist and domain substring | `roleUtils.ts`, `CompanyProtectedRoute` | Noventra cannot be onboarded by adding another address. API ignores the list | Membership plus module grant | P0 |
| Portfolio visibility | `user_type` plus one hardcoded email exception | `DashboardSidebar.tsx` | Frontend only. API still serves PCAF to any member | Grant `pcaf_*` modules | P0 for new tenants, P1 to enforce on existing routes after backfill |
| Module registry | None | Routes and engines are hardcoded | No status, industry, or permission metadata | Code registry | P0 |
| Entitlements | None | Calc routes use membership only | Any member can call any engine | `organization_modules` checked on the route | P0 |
| Calculate / edit / approve / export rights | Role stored; calc ignores it | `require_org_context` has no role check. One viewer membership | Viewer can save. Export is not a permission | Keys on existing `permissions` jsonb | P1 before customer go-live, P0 if more than one Noventra user needs different rights |
| Facilities | Equipment text in `raw` | No facility table. `parent_organization_id` is not a site | No site filter or site report | `facilities` and nullable `facility_id` | P1. P0 if Noventra reports more than one site at launch |
| Activity isolation | Application filter on `app.emission_activities` | `_get_org_assessment`, `_get_org_activity` | Not penetration-tested. RLS off | Keep the filter. Add synthetic tests | P0 test, no redesign |
| Row-level security | Off on live `app` and `public` tenant tables. API role has `rolbypassrls` | `pg_class` and `pg_roles` catalog | Policies would not bind this connection | Non-bypass role in a later change. Do not block calculators on it | P1 |
| Second emission tables | `public.emission_activities` and `public.emission_assessments` also exist | `information_schema` | Risk of a future writer choosing the wrong schema | Confirm unused. Write only `app` | P0 check |
| Bank-level company emissions | Scoped by `user_id`, not organization | `company_emissions.py` | Cross-organization visibility for a user who has two memberships | Add organization id or stop using the table for corporate inventories | P1 |
| Dashboard and legacy export | Mix of organization activities and user-scoped legacy reads | `dashboardEmissions.ts`, `fullEmissionReportExport.ts` | A user-level export is not a tenant export | Export from `app.emission_activities` for the current organization | P1 |
| Browser drafts | localStorage | Boundary key; screening key is user id | Leaks across organizations on one profile | Organization-scoped server preference | P2 |
| Private factors | Implemented | `_visible_entries`, approve checks organization | Untested with two synthetic orgs | Keep. Add a test | P1 |
| Shared factors | `ref.factor_rows`, no organization id | Factor router ignores organization on purpose | Correct for public science | Keep | — |
| GHG evidence files | No attachment table | Provenance in `raw` and factor ids | No file isolation to design yet | If added, key by organization and check it | P2 |
| PTA, off-gas, oxidation, wastewater, fire, SF6 | Not implemented | Noventra gap matrix | No industrial module | New methods on the existing activity table, behind grants | P0 design gate, then the implementation plan |
| Oil and gas flaring and venting | Unreported screen | `IndustrialOtherSection` | Easy to mistake for a module, and easy to double-count later | Keep out of the total until a granted method exists | P1 |
| Agriculture methods | Boundary label only | Sector id `agriculture` | No calculators | Future modules, same grant mechanism | P2 |
| Duplicate rows | Scope 1 and 2 saves do not fingerprint | Scope 3 does | Repeat POST creates another activity | Fingerprint for new methods; do not double-count fuel and process | P0 with the first new method |
| Platform admin key | Shared header secret | `require_platform_admin` | Outside tenant roles | Leave. Do not use it as Noventra access | — |

Priorities: **P0** is required before Noventra calculation endpoints are exposed. **P1** is required before that tenant’s real data is used in production. **P2** can follow the first inventory.
