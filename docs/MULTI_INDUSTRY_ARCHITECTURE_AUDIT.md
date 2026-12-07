# Multi-industry architecture audit

Discovery date: 1 December 2026. Read-only. No application code, schema, or customer records were changed.

This document separates **verified** findings (code or a read-only catalog query) from **assumptions** and from **recommendations**. Calculator methodology gaps for Noventra stay in `docs/NOVENTRA_REQUIREMENTS_GAP_MATRIX.md`. This document answers how industry is represented today.

## Verdict

Rethink Carbon is one web application, one FastAPI backend, and one PostgreSQL database. It is not an industry platform yet.

The only product split that is stored and enforced is `public.profiles.user_type`, and it has two values: `corporate` and `financial_institution`. That flag changes navigation. It does not change calculator APIs, emission factors, or which rows a user may read.

Two other classifications exist and must not be treated as the organization’s industry:

| Classification | Where it lives | What it is for |
| --- | --- | --- |
| Organization product line | `public.profiles.user_type` | Sidebar and a few Scope 3 screens: portfolio, financed emissions, facilitated emissions |
| ESG boundary sector | Browser `localStorage` key `esg_boundary_settings_ui_v2` | A draft on the boundary screen. Not an organization column |
| PCAF counterparty sector | `public.counterparties.sector` (text, required) | Intensity and portfolio classification for a borrower or investee |

There is no industry column on `public.organizations`, no industry on `app.emission_assessments` or `app.emission_activities`, and no industry on the user. A company cannot be recorded as chemical manufacturing, oil and gas, and agriculture at the same time, because it cannot be recorded as any of those.

## Current shape

```mermaid
flowchart LR
  subgraph client [Web app]
    choice[Login and register choice]
    sidebar[Dashboard sidebar]
    boundary[ESG boundary draft]
    calc[EPA and UK calculators]
    pcaf[Portfolio and PCAF screens]
  end
  subgraph api [FastAPI]
    profile["PATCH /me user_type"]
    orgctx[require_org_context]
    calcapis["/calc and /emission-activities"]
  end
  subgraph db [PostgreSQL]
    profiles[public.profiles]
    orgs[public.organizations]
    cp[public.counterparties]
    activities[app.emission_activities]
    refdata[ref.factor_rows]
  end
  choice --> profile --> profiles
  sidebar -->|"reads user_type"| profiles
  boundary -->|"localStorage only"| boundary
  pcaf --> cp
  calc --> orgctx --> calcapis --> activities
  calcapis --> refdata
  orgs --- profiles
```

`public.organizations` has no industry. Membership joins users to organizations. Calculations are stored on the organization, not on an industry.

## 1. How industries and sectors are defined

### Organization

Verified from the SQLAlchemy model `Organization` in `fastapi_app/portfolio_models.py` and from `information_schema.columns` on the live database.

`public.organizations` columns: `id`, `name`, `parent_organization_id`, `description`, `created_at`, `updated_at`, `created_by`, `is_active`, `is_original`.

There is no `industry`, `sector`, `module`, or `entitlement` column. `parent_organization_id` is an optional organization hierarchy (`fastapi_app/routers/organizations.py`). Creating a child requires membership of the parent. It does not copy assessments, activities, or counterparties, and it is not a facility or an industry.

### User product line

`public.profiles.user_type` is text and nullable in the database. The profile patch allowlist is only `corporate` and `financial_institution` (`fastapi_app/routers/profiles.py`).

Live aggregate, 1 December 2026, no names or emails:

| `user_type` | Profiles |
| --- | --- |
| `financial_institution` | 16 |
| `corporate` | 5 |

No other value is stored. The server default used when a profile is created in the JWT path is `financial_institution` (see signup below). The frontend often assumes `corporate` until the profile request returns (`src/components/DashboardSidebar.tsx`, `effectiveUserType`).

`EmissionCalculatorProductLine` in `src/features/emission-calculator/templates/types.ts` is the same two-value union. It is a template label, not an industry registry.

### ESG boundary sector

Verified in `src/features/esg-management/boundary/BoundarySettingScreen.tsx`. The list is hardcoded:

| Id | Label |
| --- | --- |
| `oil_and_gas` | Oil and gas |
| `technology` | Technology |
| `manufacturing` | Manufacturing & industrials (description mentions chemicals) |
| `financial_services` | Financial services |
| `utilities` | Utilities & power |
| `real_estate` | Real estate & construction |
| `agriculture` | Agriculture & food |
| `other` | Other sector |

`OIL_GAS_SECTOR_ID` is the string `"oil_and_gas"`. Choosing it asks for a business segment. The draft is saved by `saveBoundaryDraft` in `src/features/esg-management/boundary/storage.ts` under one browser key, `esg_boundary_settings_ui_v2`. The key is not user-scoped and not organization-scoped. Nothing in the organizations table receives this sector.

### PCAF counterparty sector

`Counterparty.sector` is required text on `public.counterparties` (`portfolio_models.py`). Geography and `counterparty_type` sit beside it. The portfolio screen includes a hardcoded option such as chemicals and petrochemicals; the stored value is still free text supplied for that counterparty.

Sector intensity for PCAF and Use of Proceeds is supplied by the caller for that exposure. It is not read from an organization industry profile. Climate scenario multipliers in `scenario_engine.py` are hardcoded coefficients, not an industry configuration table.

### What was not found

Read-only catalog of tables whose names contain industry, module, entitlement, equipment, or facility:

- The only match was `public.scope3_facilitated_emissions`, because the name contains “facilit”.
- No facility table, no equipment register, no module registry table, no entitlement table.

Equipment type for stationary combustion is a value inside the activity payload (generator, boiler, heater, furnace, cooking, other), not a row in an asset register. That was established in the Scope 1/2 audit.

## 2. Where an industry can be assigned

| Object | Industry or sector field | Verified |
| --- | --- | --- |
| Organization | None | Yes |
| User / profile | `user_type` product line only | Yes |
| Assessment `app.emission_assessments` | None. Columns are organization, user, framework, period, status, totals, legacy note | Yes, `fastapi_app/ghg_models.py` |
| Activity `app.emission_activities` | None. Category and method describe the calculation, not the tenant’s industry | Yes |
| Counterparty | `sector` text | Yes |
| Exposure | No industry column; it belongs to an organization and a counterparty | Yes |
| Browser boundary draft | `sector` in localStorage | Yes |

An organization is not assigned an industry during onboarding. A counterparty can be labelled with a sector later, and that label does not change the organization’s calculators.

## 3. How the product line is selected

Signup and choice screens only offer the two product lines.

- `src/features/auth/screens/RegisterChoice.tsx` and `LoginChoiceScreen.tsx`: corporate or financial institution.
- `Register.tsx` reads `?user_type=` and defaults to corporate.
- The JWT signup path then patches the profile and creates an organization named “My Organization” through `createOrganizationApi`, and sets `profiles.current_organization_id`.
- `src/App.tsx` records that the `/onboarding` route was removed. Comment in that file: finance-emission is used for both flows.

After signup, any member can `PATCH /api/v1/me` and set `user_type` to either allowed value. The API does not check an admin role for that change. Switching `current_organization_id` is rejected unless `user_organizations` contains that user and organization (`profiles.py`).

**Assumption:** the first organization created at signup is the tenant the user will keep. The code allows later organizations and a parent link. Which production organizations are children of another was not queried, because that would list customer names.

## 4. What the product line changes

### Navigation

`DashboardSidebar.tsx` shows the portfolio item only when the resolved `user_type` is `financial_institution`. The same flag is read by `DashboardScreen.tsx`, `BankPortfolioScreen`, `InvestmentsSection.tsx`, `FacilitatedEmissionsSection.tsx`, `AppHeader.tsx`, and `UserAccountMenu.tsx`.

Corporate users still receive the emission calculator group. The calculator children are the EPA inventory and the UK DEFRA/DESNZ inventory for everyone who can open the page. They are not industry-gated.

A hardcoded email denylist in the sidebar hides the portfolio item for one address. That is a one-off exception, not a permission. The address is not repeated here.

Until the profile loads, the sidebar treats the user as corporate, so a financial-institution user can briefly see the corporate navigation.

### Routes

`/emission-calculator-epa` and `/emission-calculator-uk` are wrapped in `CompanyProtectedRoute` (`src/App.tsx`). `/emission-calculator-ipcc` redirects to the EPA screen.

`CompanyProtectedRoute` does not read `user_type`, organization, or industry. It calls `isCompanyUser` in `src/utils/roleUtils.ts`, which allows a hardcoded email list plus any address containing the `@planetive` domain substring. `LoginScreen` and the header use the same helper. Customer addresses in that list are not repeated here.

`usePermission` treats that same email helper as full access, so the frontend permission check returns true before organization permissions are consulted.

Direct navigation to a calculator URL therefore depends on the email list. It does not depend on chemical, oil and gas, agriculture, or financial-services configuration, because that configuration does not exist.

### Calculators and questionnaires

Backend calculation routes (`fastapi_app/routers/calc.py`, `calc_extended.py`, `scope3_verified.py`) depend on `require_org_context`. They do not read `user_type`. A corporate member and a financial-institution member of the same organization hit the same engines.

Questionnaires are loaded for a counterparty that belongs to the current organization (`fastapi_app/routers/questionnaires.py`). They are not selected by an organization industry.

Scope 1 source screening is stored per `user_id` in `localStorage` (`rc_scope1_screening_v1:${userId}`) and in `emission_calculator_preferences` by `user_id` (`src/integrations/supabase/scope1ActivityScreeningClient.ts`). It is not stored per organization and not per industry.

### Industry-specific routes and components

No route or component tree is named for chemical manufacturing, PTA, agriculture, livestock, fertilizer, or wastewater. Oil and gas appears in two places that are not an industry module:

- The ESG boundary option above, stored only in the browser.
- Flaring and venting inside the EPA industrial “other” section (`EpaCalculatorScreen.tsx` and `IndustrialOtherSection`). Those screens are mounted for anyone who can open the EPA calculator. They are not limited to an oil and gas organization, and their results are not in the verified annual total (see the Noventra gap matrix).

## 5. Can one company operate in several industries?

**Verified:** the data model cannot represent that. There is no multi-value industry on the organization.

**Verified:** one user can belong to several organizations (`user_organizations`). Each organization is a separate tenant for emission activities. That is multi-organization membership, not a multi-industry company.

**Verified:** one organization can have many counterparties with different `sector` values. That is the PCAF portfolio case. It does not mean the organization itself operates in those industries.

**Recommendation:** add an organization industry profile that allows more than one industry, and keep `counterparties.sector` as the PCAF classification. Do not overload `user_type`.

## 6. Hardcoded or database-driven?

| Mechanism | Driven by |
| --- | --- |
| Product line | Database column, but the allowed set is hardcoded in `profiles.py` and in the choice screens |
| Sidebar portfolio | Hardcoded comparison to `financial_institution`, plus one hardcoded email exception |
| Calculator page access | Hardcoded email allowlist and domain substring |
| ESG sectors | Hardcoded array in the boundary screen |
| PCAF sector list in the UI | Hardcoded select options; stored value is free text |
| Scenario multipliers | Hardcoded in Python |
| Emission factor catalog | Database (`ref.factor_datasets`, `ref.factor_rows`, `ref.factor_library_entries`) |
| Which calculator runs | Hardcoded routes and React sections, not a module table |

Industry selection is hardcoded. Factor selection for an existing engine is database-driven once the user is already inside that engine.

## 7. Relationship to keep

```mermaid
erDiagram
  organizations ||--o{ user_organizations : has
  profiles }o--o| organizations : current_organization_id
  organizations ||--o{ counterparties : owns
  organizations ||--o{ emission_assessments : owns
  emission_assessments ||--o{ emission_activities : contains
  counterparties ||--o{ exposures : has
  counterparties {
    text sector
    text geography
  }
  profiles {
    text user_type
  }
  organizations {
    uuid id
    text name
    uuid parent_organization_id
  }
```

`user_type` describes the signed-in profile. `counterparties.sector` describes a financed or facilitated counterparty. Neither is an organization industry profile. Future chemical, oil and gas, and agriculture configuration should attach to the organization (and then to facilities), not to the counterparty sector and not to `user_type`.
