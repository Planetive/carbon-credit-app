# Organization onboarding design

Date: 2 December 2026. This document describes the current customer setup and organization administration experience.

## Organization settings experience

Organization Settings groups customer administration into five tabs:

- **Organization Profile:** current organization details, organization switching, and organization creation.
- **Sites & Facilities:** the existing facility list and facility creation flow.
- **Team & Permissions:** member invitations, roles, and permission controls using the existing organization context APIs.
- **Modules & Access:** read-only capability grants and profile-based recommendations. Customer administrators cannot grant modules or access platform administrator secrets.
- **Setup & Preferences:** saved questionnaire progress and organization reporting preferences, with an administrator link to review setup.

Invited employees use their organization’s saved profile and grants. Module recommendations remain informational and do not change authorization.

Invited people join an organization that already has a workspace. They do not answer the questionnaire again unless an admin asks them to. Their own role still limits what they can open.

## What the questionnaire is allowed to do

It stores organization configuration and recommends modules, navigation, and reports.

It does not:

- grant a module
- change `user_organizations.role` or `permissions`
- turn on a calculator whose registry status is `planned` or `hidden`
- set `profiles.user_type`
- write emission activities
- replace `counterparties.sector`

An operator grants modules after reading the recommendation. Until that grant exists, the API keeps returning 403 for that module.

## Who sees it

The first admin of a new organization sees a short sequence, one topic at a time. Later admins can reopen it from organization settings. Viewers see the resulting workspace, not the editor.

Employees invited afterwards load `organization_profiles`, industries, facilities, and the grants already stored for that organization. The invitation creates a membership. It does not copy another organization’s answers.

## Progress

Each section can be saved and resumed. Nothing in a later section is required to use a module that was already granted. A half-finished questionnaire does not block stationary combustion for an organization that already has that grant.

Store each answer in `onboarding_responses` with `organization_id`, `question_code`, `answer` jsonb, `answered_by`, and `updated_at`. Store the derived workspace fields on `organization_profiles` so the app does not reinterpret free text on every request.

## Questions

Language is for someone who has never completed a greenhouse-gas inventory.

### 1. Organization

| Code | Prompt | Stored as |
| --- | --- | --- |
| `customer_type` | Which best describes your organization? We measure our own operations. We finance or invest in other organizations. We do both. | `corporate_operator`, `financial_institution`, or `mixed` |
| `legal_name` | What is the legal name of the organization we should put on reports? | Organization name, if the admin confirms a change |
| `countries` | In which countries do you operate sites or employ people? | Country codes on the profile |

This replaces the corporate versus financial-institution signup as the tenant classification. The old choice can pre-select an answer. The user can change it here. The change still does not grant PCAF.

### 2. Industry

| Code | Prompt | Stored as |
| --- | --- | --- |
| `primary_industry` | What is the main industry we should use for your workspace? | One `organization_industries` row with `is_primary` |
| `secondary_industries` | Do you also operate in another industry? | Additional rows, not primary |

Options: financial services, oil and gas, chemical manufacturing, agriculture, technology, electronics, other. “Other” asks for a short label and does not invent calculators.

A bank that owns a building still has primary industry financial services. The building’s purchased electricity is a shared module, not a second industry, unless they also operate another business.

### 3. Sites

| Code | Prompt | Stored as |
| --- | --- | --- |
| `site_count` | Do you want results for the whole organization, or also by site? | Profile flag |
| `facilities` | What should we call each site, and in which country is it? | `facilities` rows when they choose by site |

One site is valid. Skipping sites leaves `facility_id` null on activities, which matches today’s rows.

### 4. Why they are here

| Code | Prompt | Stored as |
| --- | --- | --- |
| `objectives` | What do you need this year? A first inventory. A report for customers or lenders. Financed emissions for a portfolio. Something else. | List on the profile |

Multiple answers are allowed. “Financed emissions” recommends PCAF modules. It does not enable them.

### 5. What happens at the organization

Ask only the activities that match the customer type and industries. Use everyday words, then map them to module ids.

| Prompt | Maps to |
| --- | --- |
| We burn fuel in boilers, heaters, furnaces, or generators | `corporate_stationary` |
| We use cars, trucks, or other vehicles and equipment | `corporate_mobile` |
| We buy electricity | `corporate_electricity` |
| We buy steam or heat from another organization | `corporate_heat_steam` |
| Our cooling equipment loses refrigerant | `corporate_refrigerants` |
| We want the wider value chain, such as travel, waste, or purchased goods | `corporate_scope3` |
| We lend, invest, or hold a portfolio | `pcaf_financed` |
| We facilitate deals without holding the loan | `pcaf_facilitated` |
| We assess use of proceeds | `pcaf_uop` |
| We assess securitizations | `pcaf_securitization` |
| We flare or vent gas | `og_flaring_venting` |
| We produce PTA or a similar chemical | `chem_pta_process` |
| We treat wastewater on site | `shared_wastewater` |
| We have electrical equipment that contains SF6 | `shared_sf6` |
| We farm, use fertilizer, or keep livestock | `ag_fertilizer`, `ag_soil`, `ag_livestock` |

If the mapped module is not `active` in the registry, the recommendation says “Not available yet” and does not add a grant. PTA, wastewater, SF6, fire suppression, fertilizer, soil, and livestock are in that group today. Purchased cooling and market-based electricity are not offered.

Oil and gas flaring stays `hidden` from the verified total until a reported method exists. The questionnaire can record interest. It cannot put those tonnes into the inventory.

### 6. Reporting

| Code | Prompt | Stored as |
| --- | --- | --- |
| `reporting_year` | Which calendar year should the first inventory cover? | Profile |
| `consolidation` | Do you report the whole company, or a share of joint operations? | Profile. This does not calculate equity share yet |
| `audiences` | Who will read the report? Internal management, a lender or investor, a regulator, or a customer. | Profile |

### 7. Data they already have

| Code | Prompt | Stored as |
| --- | --- | --- |
| `data_on_hand` | Which of these can you already provide? Fuel bills, vehicle fuel or distance, electricity bills, steam invoices, refrigerant service records, production quantities. | List of source codes |

The workspace uses this to show an empty state (“Electricity is in your plan. Add a bill when you have one.”). It does not create an activity with a zero result.

## Workspace that follows

```mermaid
flowchart TD
  answers[Saved answers]
  recommend[Recommendation list]
  grants[Existing grants only]
  nav[Sidebar and dashboard]
  answers --> recommend
  grants --> nav
  recommend -.->|visible as suggestions| nav
```

The sidebar shows a module when the organization grant is enabled and the registry status is `active` and the person’s permission includes view. Recommendations without a grant appear under “Suggested for you” with no route that calls the API.

Dashboards:

- Corporate operators see the inventory for the selected year and, when facilities exist, a site filter.
- Financial institutions see the portfolio only when `pcaf_financed` is granted.
- Mixed organizations see both areas, each still behind its own grant.
- A chemical manufacturer with `corporate_operator` and no PCAF grant does not see a portfolio, even if someone sets `user_type` to `financial_institution`.

Invited employees inherit that same sidebar, minus anything their permission denies. A viewer sees results and cannot save.

## Authorization reminder

```mermaid
flowchart LR
  question[Questionnaire answer]
  suggestion[Suggestion]
  grant[organization_modules.enabled]
  api[Calculator API]
  question --> suggestion
  grant --> api
  suggestion -.-> api
```

The dashed line does not exist. The API reads the grant, the registry status, and the membership permission. It does not read the questionnaire to allow a request.
