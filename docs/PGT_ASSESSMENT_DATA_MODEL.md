# PGT assessment data model

**Spec version:** `pgt-methodology-2025.2a`.
**Module code:** `pgt_taxonomy`. This is the only identifier for the registry, permissions, API, and a future navigation path.
**Status:** Schema and API prepared in PGT.2B. Migration `0034` is not applied.

The question shape remains `docs/pgt/pgt-2025-requirement-schema.json`. The API does not execute it. `compare` stays false. The runtime reads `fastapi_app/pgt/data/methodology-2025.2a.json` in the backend, not the research files.

## Relationships

```text
organizations
    |
    +-- counterparties (id, organization_id)
            |
            +-- pgt_mss_file
            |       +-- pgt_mss_response     unique (mss_file_id, requirement_id)
            |       +-- pgt_evidence         boundary = entity
            |
            +-- pgt_assessment
                    financing_instance_id text, owned by app.financed_emissions
                    currency, amount_basis, period_start, period_end, reporting_year
                    +-- pgt_assessment_activity
                    |       +-- pgt_activity_objective
                    |       +-- pgt_response          unique (assessment_activity_id, requirement_id)
                    |       +-- pgt_evidence          boundary = activity
                    +-- pgt_revision                  insert only
                    +-- pgt_approval                  preparer <> approver, insert only
                    +-- pgt_audit_event               insert only
```

There is no `financing_instances` table and no foreign key into `app.financed_emissions` or `company_emissions`. Ownership is checked against a non-aggregate financed-emission row for the same organisation and counterparty. `exposures.amount_pkr` is not an amount basis.

`contribution_class` and `alignment` columns are absent. A client that sends either field receives HTTP 422.

## MSS response

`pgt_mss_response` is the entity-level answer. It is not a copy of an activity response.

| Column | Rule |
|---|---|
| `id` | `uuid` primary key |
| `organization_id` | Tenant. Composite foreign key with `mss_file_id` |
| `mss_file_id` | The borrower's safeguard file for one methodology version |
| `requirement_id` | An MSS requirement id. Unique with `mss_file_id`, so two files can hold the same requirement without colliding |
| `answer_type` | `numeric`, `boolean`, `text`, `selection`, or `document` |
| `state` | One of the six response states |
| `numeric_value`, `unit` | Stored. Not compared with a threshold |
| `boolean_value` | Nullable. False is an answer |
| `text_value` | Qualitative text |
| `selection_value` | A selected official option |
| `document_ref` | A document answer's reference. The file bytes are not in this table |

Activity answers use the same value columns on `pgt_response`, keyed by `assessment_activity_id` plus `requirement_id`. The same generic DNSH id can therefore be answered differently on two activities in one assessment.

## Evidence

`valid_from` is required. `valid_until` null means the evidence is not current and is not reusable. Current evidence has `valid_from <= now < valid_until`. `storage_ref` is an organisation-scoped relative key, `org/{organization_id}/pgt/...`. URLs are rejected. No public file store is added.

`document_state` is `metadata_only` in this release. The response also returns `uploaded: false` and `verified: false`. A client cannot set those flags. A later private store would have to confirm the bytes before a row could become `uploaded_unverified` or `verified`. The database check currently allows only `metadata_only`.

## Allocation and revisions

Currency is a three-letter code. Amount basis is `outstanding_financing`, `committed_financing`, `facilitated_amount`, or `other`. The reporting period is `period_start`, `period_end`, and `reporting_year`, and the end is on or after the start.

A null allocation share is not zero and is not added into the total. Shares that are present cannot sum past 1. One `whole_facility` line cannot sit with a `component` line. Explicit zero stays zero.

One draft is allowed for an organisation, counterparty, financing instance, reporting year, and methodology version. `Idempotency-Key` returns that draft. `lock_version` rejects a stale write. Revisions, approvals, and audit rows are insert-only in grants and in a `BEFORE UPDATE OR DELETE` trigger. Each revision stores its own copy of the applicable MSS responses and evidence. A later safeguard edit appends a new revision and does not change the older snapshot.

An approval records `recorded` or `returned`. It does not set alignment. The route requires the `approve` action, which maps to `can_approve`. Edit-only memberships do not have that permission. The approver must also be a different user from the preparer. The database insert policy uses `app.membership_can_approve`, and a trigger rejects a preparer approving the same revision.

The financing instance must already be a non-aggregate `app.financed_emissions` row for the same organisation and counterparty. A facility with no PCAF calculation cannot open a draft yet. The later path is an organisation-owned financing register checked in the same function. The client still cannot invent the id.

## API

Prefix `/api/v1/pgt-taxonomy`. Authentication is JWT through `require_org_context`. Every handler calls `require_module_access` for `pgt_taxonomy`.

| Method and path | Result |
|---|---|
| `GET /catalogue` | Version, 146 activities, 104 practices, counts |
| `GET /activities` | Search by sector, code, and title |
| `GET /assessments` | Paginated register. Filters: `counterparty_id`, `sector`, `reporting_year`, `period_start`, `period_end`, `status`, `limit`, `offset` |
| `POST /assessments` | Draft. Financing instance must already be a trusted record |
| `GET /assessments/{id}` | Draft and its activities |
| `GET /assessments/{id}/revisions` | Immutable revision history, including MSS and evidence snapshots |
| `POST /assessments/{id}/activities` | One or more activities and objectives |
| `GET /assessments/{id}/activities/{activity_id}/requirements` | Applicable tree, including blocked and expert-review items |
| `PUT` and `GET .../responses` | Answers for that activity |
| `GET /mss-requirements` | The 20 official entity-level MSS questions from the frozen package |
| `POST /mss-files` and `PUT` / `GET /mss-files/{id}/responses` | Entity MSS file and answers |
| `POST /evidence` and `GET /evidence` | Metadata only. Activity and MSS evidence stay separate |
| `GET /assessments/{id}/progress` | Answered, unanswered, pending evidence, and in review |
| `POST /assessments/{id}/revisions/{revision_id}/approvals` | `can_approve` only. A different user from the preparer. Not an alignment result |

There is no classify route.

## Frontend

Implemented at `src/features/pgt/` on `/pgt-taxonomy`. The Sustainable Finance group appears only when `VITE_PGT_TAXONOMY_ENABLED=1`, grant navigation is on, access mode is `enforced`, and `pgt_taxonomy` is explicitly entitled. The register uses the assessment list and progress counts. Draft creation offers only non-aggregate financing instance ids already stored on PCAF calculations. Catalogue activities include a description and SDG goals when the frozen package records them. `GET /mss-requirements` returns the 20 official safeguard questions, and the wizard renders those questions.
