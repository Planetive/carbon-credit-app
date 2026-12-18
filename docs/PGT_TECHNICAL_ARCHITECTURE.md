# PGT technical architecture

**Spec version:** `pgt-methodology-2025.2a`.
**Module code:** `pgt_taxonomy`.
**Status:** Evidence-collection backend prepared. The migration is not applied. The frontend is not built. Classification remains off.

## What PGT.2B is allowed to do

The methodology review still forbids an alignment flag and a Green, Amber, or Red result from a numerical comparison. PGT.2B stores the official question, a draft answer, and evidence metadata. It does not compare a number with a threshold and it does not resolve an open discrepancy.

| Kind of blocker | What stays stopped |
|---|---|
| Methodology | Alignment, traffic-light comparison, and a pass on a blocked or expert branch |
| Unverified criteria | Treating text-layer extracts as if every symbol had been seen on the page |
| Expert assessment | Closing Table 8, the Annex 6 plan, cement limits, and the other open discrepancies |

Blank is not compliant. Automatic eligibility does not skip DNSH or minimum social safeguards. Green and Amber are not stored and are not added together.

## What the backend reuses

| Existing piece | Use |
|---|---|
| `public.organizations.id` | Tenant on every PGT row |
| `public.counterparties (id, organization_id)` | Borrower, with a new unique index so composite foreign keys can enforce the same organisation |
| `app.financed_emissions.inputs.financing_instance_id` | The only trusted facility key today. The service checks organisation, counterparty, and a non-aggregate formula. Arbitrary ids are rejected. A later organisation-owned financing register can be added to that same check for facilities that do not yet have a PCAF calculation |
| `app.current_organization_id()` and `FORCE ROW LEVEL SECURITY` | The industrial-register isolation pattern |
| JWT and `require_module_access` | The only API path |

`pgt_taxonomy` is registered as `planned`, with permissions `can_view`, `can_edit_activities`, and `can_approve`, and with no calculation method. It is not reportable. `module_is_granted` still returns false for every planned module, so existing modules are unchanged. Record approval uses the existing `approve` action. An editor, whose default `can_approve` is false, cannot approve. A preparer cannot approve their own revision even when they hold `can_approve`.

`require_module_access` special-cases only `pgt_taxonomy`. The route is available when `PGT_TAXONOMY_ENABLED` is exactly `1`, the organisation access mode is `enforced`, and `organization_modules` contains an enabled grant. Legacy mode is denied even when a grant row exists. Other modules still follow the previous legacy shortcut.

The runtime catalogue is `fastapi_app/pgt/data/methodology-2025.2a.json`. A build script projects the research catalogues into that file. The API does not import `docs/pgt`.

## Assessment identity

One financing facility can hold many activities, and one activity can name many of the seven environmental objectives. Responses are unique per activity and requirement. MSS responses are unique per safeguard file and requirement.

Currency, amount basis, and the reporting period live on the assessment because they describe that financing allocation. Activity rows hold a nullable share and a nullable amount. Missing stays null. Present shares cannot exceed one, and a whole-facility line cannot be combined with a component line.

Evidence with no `valid_until` is not current. That corrects the earlier note which treated a missing end date as reusable.

Primary keys are `uuid`. Amounts are `numeric`. Times are `timestamptz`.

## Safe boundary of this release

The API can list the catalogue, including recorded descriptions and SDG mappings, open a draft, add activities including the transversal route, return the requirement tree, return the 20 official MSS questions, store five answer types, store evidence metadata, store entity MSS answers, and count completion. Progress is answered, unanswered, pending evidence, and in review. The interface lives at `src/features/pgt/` and opens only for an explicitly entitled organisation in enforced mode while `VITE_PGT_TAXONOMY_ENABLED=1`. Workspace capabilities report that entitlement only when the backend flag, enforced access, and the explicit grant are all present. The module stays planned and is not callable.

Final classification fields stay unset. No route accepts them.

PCAF, the GHG Inventory, Noventra, industrial operations, and the banking dashboard are outside this change, apart from the access function's PGT branch and the module registry entry.
