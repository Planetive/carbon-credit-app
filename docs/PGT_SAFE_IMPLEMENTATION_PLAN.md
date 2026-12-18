# PGT safe implementation plan

**Spec version:** `pgt-methodology-2025.2a`.
**Module code:** `pgt_taxonomy`.
**Status:** PGT.3B keeps the module hidden on shared databases. An isolated local cluster can enable it when `PGT_TAXONOMY_ENABLED=1`, `VITE_PGT_TAXONOMY_ENABLED=1`, grant navigation is on, access mode is `enforced`, and `pgt_taxonomy` has an explicit grant. Migration 0034 remains unapplied on shared databases.

## Decisions

| Scope | Decision |
|---|---|
| Evidence collection | Implemented as metadata only. A missing end date is not current |
| Recording a number or a qualitative answer | Implemented. The operator is not applied |
| Numerical comparison that emits Green, Amber, or Red | Not implemented |
| Final alignment | Not implemented |
| Catalogue, drafts, blocked labels, and progress counts | Implemented behind `PGT_TAXONOMY_ENABLED=1` and an explicit grant |
| Frontend | Implemented at `src/features/pgt/`. Descriptions, recorded SDG mappings, and the 20 MSS questions come from the frozen package |

## Completed in PGT.2B

1. The registry, the access check, and the API use `pgt_taxonomy`.
2. Migration `db/migrations/0034_pgt_taxonomy.sql` and its rollback are written. They are not applied.
3. Read and draft routes exist. There is no classify route.
4. Tests cover organisation isolation, the legacy denial, entitlement, financing-instance ownership, multiple activities, shared requirement ids, MSS evidence, allocation, blocked criteria, immutable history, and the absence of classification fields.

## Still out

- Choosing an Amber year for M1 or M4.
- Comparing window and door U-values.
- Treating a lifecycle sentence as either Scope 1 and 2 only, or as full lifecycle.
- Scoring the WA4 “does degrade” sentence.
- Passing or failing Table 8 or the Annex 6 plan.
- Treating the four tourism strategies as a mandatory closed list.
- Requiring every bullet in a grouped land-use list.
- Summing a missing allocation share, or summing a whole facility with its components.
- Granting the module to an organisation whose access mode is `legacy`.
- A portfolio alignment percentage.

## Apply the migration only on an isolated database

Leave `PGT_TAXONOMY_ENABLED` unset on every shared environment. Do not point this work at production or the existing development database, and do not read `DATABASE_URL`.

From `carbon-credit-backend`, the isolated check is:

```powershell
python scripts/verify_pgt_0034.py
```

That command downloads PostgreSQL 16.10 binaries into the temp directory, initialises a new data directory, listens only on `127.0.0.1:55433`, and deletes the data directory afterwards. The embedded binaries do not include `psql`, so the script sends SQL with the PostgreSQL wire protocol. It checks forward migration, forced RLS as `rethink_app`, cross-organisation read and write denial, the composite counterparty foreign key, allocation limits including a concurrent transaction, metadata-only evidence, preparer and edit-only approval denial, immutable revision, approval and audit records, rollback refusal while rows exist, and a second forward migration after the empty rollback.

The rollback script still refuses while any PGT row exists. Revision, approval, and audit rows cannot be deleted by the application role. A cluster owner can empty a disposable database only by disabling those three reject triggers first.

The disposable command above deletes its data directory. A persistent local cluster is separate and is started with:

```powershell
python scripts/pgt_local_environment.py bootstrap
python scripts/run_pgt_local_api.py
```

That cluster listens only on `127.0.0.1:55434`, keeps its data directory, applies migration 0034, and does not read `DATABASE_URL`. The API process for that cluster uses `PGT_TAXONOMY_ENABLED=1`. The seeded organisation is named `PGT Isolated Test Organisation`, with enforced access and an explicit `pgt_taxonomy` grant. It is not the Planetive organisation.

The frontend can be designed against the API register in `docs/PGT_ASSESSMENT_DATA_MODEL.md`. It should not compute a class in the browser. Navigation waits until `navConfig` is changed on purpose.

PCAF, the GHG Inventory, Noventra, industrial operations, and the enterprise dashboard stay as they are.

Nothing in this phase was committed, pushed, or deployed.
