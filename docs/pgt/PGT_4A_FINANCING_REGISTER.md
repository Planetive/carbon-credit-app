# PGT.4A.1 — Independent financing register

**Status:** Architecture complete (PGT.4A.1). Database implementation is in PGT.4A.2 — see `PGT_4A2_FINANCING_REGISTER_DB.md`. Migration `0035` is prepared and verified on disposable PostgreSQL only; not applied to shared databases. No calculation, dashboard, methodology, GHG Inventory, Noventra, or management-preview code is changed.

This note is about the product. The synthetic management preview is a separate static deployment and is not a source of facility records.

The canonical schema and API live in `carbon-credit-backend`. This application repository mirrors the portfolio and PGT client. Its `db/migrations` folder stops at `0020` and several of those files are pointers. Backend migrations continue through `0034_pgt_taxonomy.sql`, which is prepared and is not applied on shared databases.

## 1. Current architecture

### Counterparty register

`public.counterparties` is the borrower register. Each row has `id uuid`, `organization_id`, `user_id`, `name`, `sector`, `geography`, and `counterparty_type`. The organisation is the tenant. Migration `0034` adds a unique index on `(id, organization_id)` so later tables can use a composite foreign key and cannot attach a borrower from another organisation.

There is no facility table under the counterparty. A borrower can already have many exposures and many financed-emission rows.

### PCAF financing identity

`formula_id` is an asset-class key (`business-loan`, `mortgage`, `aggregate`, and the other calculator types). It is not a loan.

The stable loan key is `financing_instance_id`, a text value of at most 128 characters stored in `app.financed_emissions.inputs`. The same value may also appear in calculation steps under `__financing_identity__`. The client generates it once, usually as a UUID string. The server normalises it with a trim and refuses a blank or over-long value.

`app.financed_emissions.exposure_id` is a different UUID. It references `public.exposures.id`. It must not be written with a calculator instance id.

Migration `0014` indexes the JSON instance id and unique-indexes active non-aggregate rows on `(organization_id, counterparty_id, calc_kind, instance id)`. Migration `0017` adds `reporting_year` and replaces that uniqueness with a year-aware index: one non-aggregate row per organisation, counterparty, calculation kind, instance, and reporting year. A missing year coalesces to an empty string so old rows stay unique without being assigned a guessed year. Rows with no instance id stay outside the unique index. They are not backfilled.

Use-of-proceeds and structured-product drafts also carry `financing_instance_id` as the holding identity. Their component rows are not reportable financed-emission totals. `formula_id` remains methodology, not identity.

### Loan and investment records that are not the facility register

| Record | What it actually is |
|---|---|
| `public.exposures` | A credit-risk row: human `exposure_id`, `amount_pkr`, probability of default, loss given default, tenor in months. Currency is implied PKR. `amount_pkr` defaults to 0, so zero is not a reliable “unknown”. |
| `public.emission_calculations` and `public.finance_emission_calculations` | Legacy calculation tables. `0008` copied them into `app.financed_emissions` and left them in place. |
| `app.financed_emissions` | The current PCAF result: formula, inputs, results, financed emissions, attribution factor, data-quality score, status, optional reporting year. |
| `app.uop_structures` and SSP structure tables | Instrument structures for specific PCAF methods. They have their own currency and totals. They are not a general facility master. |
| `public.counterparty_questionnaires` | One emissions and financial-data questionnaire per counterparty, including EVIC and debt fields used by PCAF attribution. Not a facility. |

### PGT assessment financing reference

`public.pgt_assessment.financing_instance_id` is `text`, not a foreign key. `financing_instance_is_owned` accepts it only when a non-aggregate `app.financed_emissions` row for the same organisation and counterparty already contains that exact id. A client-invented id is rejected. A facility with no PCAF calculation cannot open a draft.

The assessment also stores `reporting_year`, `period_start`, `period_end`, a three-letter `currency`, and `amount_basis`: `outstanding_financing`, `committed_financing`, `facilitated_amount`, or `other`. Activity lines store a nullable `allocation_share` and a nullable `allocation_amount`. Null is not zero. One draft is unique per organisation, counterparty, financing instance, reporting year, and methodology version.

`exposures.amount_pkr` is not an amount basis. There is no `financing_instances` table.

### Access control

Every PGT route uses JWT organisation context and `require_module_access`. `pgt_taxonomy` is a special case: the backend flag must be exactly `1`, organisation access mode must be `enforced`, and `organization_modules` must contain an enabled grant. Legacy mode is denied even if a grant row exists. The module is planned and is not reportable. `module_is_granted` still returns false for planned modules, so other modules are unchanged.

Edit and approval follow `user_organizations.role` and `permissions`. `can_approve` is separate from edit. A preparer cannot approve their own revision. PGT tables use `ENABLE` and `FORCE ROW LEVEL SECURITY`, composite organisation foreign keys, and `ON DELETE RESTRICT`.

### Reporting period and currency

PCAF reporting year is text on the calculation, also mirrored in JSON. It selects which calculation is the result for that year. It is not the origination date.

PGT reporting year is an integer from 1990 to 2200, with an inclusive date period. Currency is an ISO code on the assessment, not on the facility, because no facility row exists.

Exposures have no currency column and no reporting year.

### What to reuse

Reuse `public.organizations`, `public.counterparties`, the composite `(id, organization_id)` key, `app.current_organization_id()`, forced RLS, JWT organisation context, and `require_module_access`.

Reuse the existing text `financing_instance_id` as the shared public key. Do not replace it with `exposures.id` or `formula_id`.

Do not copy PCAF result columns, exposure PD/LGD, or PGT answers into the register. Do not treat `amount_pkr`, outstanding balance, committed amount, disbursed amount, and taxonomy assessment amount as the same number.

## 2. Proposed register

The register is the organisation-owned facility. PCAF and PGT both point at it. Neither has to exist first.

Identity is stable across years. Amounts are observations at a date. A missing amount stays null.

### Entity relationship

```mermaid
erDiagram
  organizations ||--o{ counterparties : tenant
  organizations ||--o{ financing_facility : tenant
  counterparties ||--o{ financing_facility : borrower
  financing_facility ||--o{ financing_position_snapshot : "amounts at a date"
  financing_facility ||--o{ financing_activity_allocation : "economic split"
  financing_facility ||--o{ financed_emissions : "optional PCAF result, same instance key"
  financing_facility ||--o{ pgt_assessment : "optional taxonomy draft, same instance key"
```

The links to `app.financed_emissions` and `public.pgt_assessment` are logical in the first phases. They use the same text instance key. A database foreign key is deferred until existing trusted keys have an explicit facility row. Unlinked historical calculations are not given a guessed key.

### `public.financing_facility`

| Column | Type | Rule |
|---|---|---|
| `id` | `uuid` primary key | Internal key. Same UUID style as counterparties and assessments. |
| `organization_id` | `uuid` not null | Tenant. Foreign key to `organizations`, `ON DELETE RESTRICT`. |
| `counterparty_id` | `uuid` not null | Composite foreign key `(counterparty_id, organization_id)` to `counterparties (id, organization_id)`. |
| `instance_key` | `text` not null | The shared `financing_instance_id`. Trimmed, length 1 to 128. Unique with `organization_id`. Server-generated for new facilities. |
| `facility_reference` | `text` not null | Human reference, such as a loan number. Unique with `organization_id` when present. Not the identity key. |
| `instrument_type` | `text` not null | Business description of the instrument. Not `formula_id`. Vocabulary is an open decision below. |
| `purpose` | `text` null | Why the financing exists. Null when not recorded. |
| `currency` | `text` not null | Three-letter code. The facility’s currency. Not an FX conversion. |
| `origination_date` | `date` null | Contract start. Not a reporting year. |
| `maturity_date` | `date` null | Null when unknown. Must be on or after origination when both are present. |
| `status` | `text` not null | `pipeline`, `committed`, `active`, `closed`, or `cancelled`. |
| `created_by` | `uuid` null | Membership user. |
| `created_at`, `updated_at` | `timestamptz` | |

Indexes: unique `(organization_id, instance_key)`; unique `(organization_id, facility_reference)`; index `(counterparty_id, organization_id)`; unique `(id, organization_id)` for composite children.

A borrower may have many facilities. The unique key is the organisation plus `instance_key`, not the borrower alone.

### `public.financing_position_snapshot`

One row is one recorded view of the facility at a reporting boundary. The four amounts are separate columns. Any of them may be null. Null is not zero and is not copied from another column.

| Column | Type | Rule |
|---|---|---|
| `id` | `uuid` | Primary key. |
| `organization_id` | `uuid` | Composite foreign key with `facility_id`. |
| `facility_id` | `uuid` | Composite foreign key `(facility_id, organization_id)`. |
| `reporting_year` | `integer` | Same year bounds as PGT, 1990 to 2200. |
| `period_start`, `period_end` | `date` | End on or after start. |
| `as_of_date` | `date` | The balance date. May differ from the period end. |
| `committed_amount` | `numeric(20, 2)` null | Amount the institution agreed to provide. |
| `disbursed_amount` | `numeric(20, 2)` null | Amount actually drawn. |
| `outstanding_amount` | `numeric(20, 2)` null | Amount still outstanding. |
| `taxonomy_assessment_amount` | `numeric(20, 2)` null | Amount the taxonomy file will assess. Not implied by the other three. |
| `currency` | `text` | Must equal the facility currency in this phase. No conversion table. |
| `source` | `text` | `register_entry`. A later phase may allow `linked_exposure` only as provenance, not as a live formula. |
| `recorded_at` | `timestamptz` | Insert time. |

Unique `(facility_id, reporting_year, as_of_date)`. Historical rows stay. A new snapshot does not update an older one. Corrections are a new row or an explicit amendment policy, which is unresolved.

Check: each amount is null or greater than or equal to zero. The database does not require `outstanding <= disbursed <= committed`, because revolving facilities and fees can break that story. The API can warn. It must not rewrite the stored numbers to force the inequality.

### `public.financing_activity_allocation`

Economic split of a facility. This is not a PGT activity line and not a PCAF formula.

| Column | Type | Rule |
|---|---|---|
| `id` | `uuid` | Primary key. |
| `organization_id`, `facility_id` | `uuid` | Composite tenant foreign key. |
| `snapshot_id` | `uuid` null | Optional link to the snapshot whose amounts are being split. |
| `label` | `text` | Economic activity description. |
| `share` | `numeric(12, 8)` null | Present shares on one snapshot cannot sum past 1. Null is excluded from the sum. |
| `amount` | `numeric(20, 2)` null | Not derived from share when share is null. |
| `amount_kind` | `text` | Which snapshot column the amount refers to: `committed`, `disbursed`, `outstanding`, or `taxonomy_assessment`. |

PGT `allocation_share` and `allocation_amount` remain on `pgt_assessment_activity`. They describe the taxonomy file. They are not overwritten from this table.

### Amounts that stay where they are

| Amount | Home | Not used as |
|---|---|---|
| `exposures.amount_pkr` | Credit-risk exposure | Outstanding, committed, or taxonomy amount |
| `app.financed_emissions.financed_emissions` | PCAF result in tCO2e | A financing balance |
| Attribution inputs inside PCAF JSON | That calculation only | Facility master data |
| PGT `amount_basis` plus activity `allocation_amount` | One assessment | The facility’s outstanding balance |

## 3. Integration

### PGT without a PCAF calculation

`financing_instance_is_owned` gains a second trusted source: a `financing_facility` row for the same organisation and counterparty whose `instance_key` equals the requested id. The financed-emission check remains. Either source is enough. An id that appears in neither is still rejected.

Creating an assessment does not insert a PCAF row. Creating a PCAF calculation does not insert an assessment.

### Preserve existing PCAF identifiers

New facilities get an `instance_key` from the server. When a user links a calculation that already has `inputs.financing_instance_id`, the facility reuses that string. The JSON on the calculation is not rewritten. The year-aware unique index is not changed.

Calculations with no instance id stay unlinked. This design does not invent keys for them, including the case of one legacy row per formula.

### Several facilities for one borrower

Each facility has its own `instance_key` and `facility_reference`. Assessments and calculations already distinguish facilities by that text plus counterparty. The register makes the distinction visible without using `formula_id` or `exposures.id`.

### History without duplication

A facility is one row. Each reporting position is a snapshot. PCAF may store many calculation rows for the same `instance_key` across years; those rows remain the emission results. The register does not copy `financed_emissions` onto the snapshot.

Linking is an equality match on `(organization_id, counterparty_id, instance_key)`. A foreign key from `pgt_assessment.financing_instance_id` to `financing_facility.instance_key` waits until `0034` is applied on the target database and every existing assessment key has a facility row. Until then the service check is the constraint.

### Reporting-year integrity

The facility is not year-scoped. Snapshots and PGT drafts are. A 2026 snapshot cannot be selected as the 2025 assessment position. PCAF continues to select its own row with the year-aware index. The register does not change `created_at` into a reporting year.

### Entitlements and tenant isolation

Recommended module code: `financing_register`, status `planned`, not reportable, no calculation method.

| Action | Rule |
|---|---|
| Read a facility | Caller is in the organisation, access mode is `enforced`, and the organisation is entitled to `financing_register`, `pgt_taxonomy`, or `pcaf_financed`. |
| Create or edit a facility or snapshot | Entitled to `financing_register`, with the same edit permission pattern as PGT (`can_edit_activities`, or admin, owner, editor). |
| Open a PGT draft | Existing `pgt_taxonomy` grant, plus the widened ownership check. |
| Save a PCAF calculation | Existing PCAF grant. The calculation may store an `instance_key` that already exists. It does not require a facility row in the first implementation phase. |

This avoids “PCAF before PGT” and “PGT before PCAF”. A bank can register a facility and assess it before any PCAF save. A bank can keep calculating PCAF before the register is entitled. Linking is optional until a later phase requires it.

Forced RLS uses `organization_id = app.current_organization_id()`. Composite foreign keys repeat the organisation on every child. Deletes are restricted. No route accepts an organisation id from the body as the tenant.

## 4. API design

Prefix `/api/v1/financing-facilities`. JWT organisation context on every route. No classify route and no PCAF formula route.

| Method and path | Result |
|---|---|
| `GET /financing-facilities` | Paginated list. Filters: `counterparty_id`, `status`, `reporting_year` (snapshot existence), `q` on reference and borrower name. |
| `POST /financing-facilities` | Creates the facility and its first snapshot. Server assigns `instance_key` unless the body supplies an existing trusted PCAF instance key for that counterparty. |
| `GET /financing-facilities/{id}` | Facility, latest snapshot, allocations. |
| `POST /financing-facilities/{id}/snapshots` | Appends a position. Does not update older snapshots. |
| `PUT /financing-facilities/{id}/allocations` | Replaces allocations for one snapshot. Rejects present shares that sum past 1. |
| `GET /financing-facilities/{id}/links` | Read-only list of PCAF rows and PGT drafts that use the same `instance_key`. |

`POST /api/v1/pgt-taxonomy/assessments` stays as it is, except `financing_instance_is_owned` also accepts a facility. The request still cannot invent an id.

The PCAF save contract is unchanged in the first phase.

## 5. Frontend integration

Add a financing register under Sustainable Finance, beside Pakistan Green Taxonomy. Do not place it on the banking dashboard and do not change dashboard totals.

The register lists facilities for the active organisation. Creating one asks for borrower, reference, instrument, purpose, currency, dates, status, and the four amounts for one reporting period. Empty amount fields submit null.

The PGT new-assessment screen currently lists only non-aggregate PCAF instance ids. It should list facility `instance_key` values as well, labelled with `facility_reference` and borrower. Selecting one still posts that text key. The screen does not create a PCAF calculation.

PCAF screens keep generating or reusing their current instance id. A later phase can offer “use an existing facility” without making it mandatory.

The management preview is out of scope.

## 6. Existing record compatibility

1. Do not update `app.financed_emissions` rows as part of creating the register.
2. Do not assign `financing_instance_id` to historical rows that lack one.
3. Do not copy `exposures.id` into `instance_key`.
4. Do not backfill snapshot amounts from `amount_pkr` or from `financed_emissions`.
5. An optional later link job may insert a facility only for an instance key that already exists on a non-aggregate calculation, copying counterparty and organisation and leaving all four amounts null. That job is a separate approved task.
6. `0034` and `0017` stay on their current application rules. This design does not apply them.
7. PGT methodology version, classification flags, and requirement packages stay as they are.

## 7. Security

- Tenant column on every table, composite foreign keys, `ON DELETE RESTRICT`.
- `FORCE ROW LEVEL SECURITY` for the application role, following the PGT and industrial register pattern.
- Server-generated `instance_key` for facilities that do not already have a trusted PCAF key.
- Human `facility_reference` is not accepted as proof of identity.
- Module entitlement checked in the API, not only in the client.
- Planned module does not become reportable and does not change `module_is_granted` for existing modules.
- Amount fields are `numeric`, never floating point. Null stays null.
- Audit of facility and snapshot inserts can follow `pgt_audit_event` later. It is not required to open the register.

## 8. Implementation phases

| Phase | Work | Still untouched |
|---|---|---|
| 4A.1 | This document | Schema, API, UI |
| 4A.2 | Migration for the four tables, RLS, indexes, audit foundation, isolated verification — done, not applied on shared DBs | PCAF formulas, PGT methodology, dashboard |
| 4A.3 | Register API and the second branch in `financing_instance_is_owned` — see `PGT_4A3_FINANCING_REGISTER_API.md` | Rewriting historical calculations |
| 4A.4 | Register screen and the extra source on the PGT draft picker | Banking dashboard |
| 4A.5 | Optional explicit link of already-identified PCAF keys, amounts left null | Guessed ids, exposure backfill |

## 9. Risks and unresolved decisions

| Topic | Why it is open |
|---|---|
| Instrument vocabulary | PCAF `formula_id` values are methods, not a complete facility catalogue. A closed list should be chosen before the check constraint is applied. Until then, `instrument_type` is free text with a length limit. |
| Who may write | The recommendation is a new `financing_register` grant. Sharing write access with both PCAF and PGT edit rights is simpler and couples the register to whichever module the user happens to hold. |
| Snapshot correction | Append-only is safer for history. It is awkward when the first outstanding amount was typed wrong. An amendment flag is not designed yet. |
| Inequality of amounts | The database will not force outstanding to be less than or equal to disbursed. The product needs a stated warning, not a silent clamp. |
| Foreign key timing | Adding a foreign key from `pgt_assessment` before every existing key has a facility row will fail. The service check comes first. |
| `0017` application | Year-aware PCAF identity depends on that index. This discovery did not query a live database. |
| Exposure zero default | `amount_pkr` defaults to 0. It cannot be mined as “unknown outstanding”. |
| Currency | Snapshots must use the facility currency. Multi-currency facilities and FX are out of scope. |
| Use of proceeds and SSP | Those structures already have their own instance ids. Whether each holding is one facility or a child of a structure is unresolved. They should not be flattened into `outstanding_amount` in the first migration. |
| Primary key form | Existing tenant tables use `uuid` with `gen_random_uuid()`. New financing tables should match that so composite foreign keys stay consistent. A time-ordered UUID would be a platform-wide change, not a financing-only one. |

## 10. Boundaries of this phase

PGT.4A.1 produced this architecture only. PGT.4A.2 adds the prepared `0035` migration and disposable verification documented in `PGT_4A2_FINANCING_REGISTER_DB.md`. Neither phase changes `financing_instance_is_owned`, PCAF calculations, the banking dashboard, the PGT methodology package, the GHG Inventory, Noventra, or the management preview. Nothing is committed, pushed, or deployed from these phases unless separately requested.
