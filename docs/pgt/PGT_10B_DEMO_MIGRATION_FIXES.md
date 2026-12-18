# PGT.10B — Finalized migration fixes (isolated PGT demo)

**Do not execute until you choose to.** This document is the runbook only.  
**Target:** isolated PGT demo `127.0.0.1:55434` / database `pgt_local`  
**Not:** AWS production · **Not:** rehearsal `55435/rethinkcarbon_rehearsal`  
**Package:** `pgt-evaluation-package-2025.2a.5`  
**Label:** Local Pilot — Not Reportable · Noventra deferred · official classification off  

---

## The two fixes

| ID | File | What it fixes |
|----|------|----------------|
| **0024b** | `carbon-credit-backend/db/migrations/0024b_enterprise_rls_view_safe_resume.sql` | Completes enterprise RLS when `0024` fails because `public.financed_emissions` (or any `organization_id` relation) is a **VIEW**. Only touches base tables (`relkind = 'r'`). |
| **0029b** | `carbon-credit-backend/db/migrations/0029b_membership_can_edit_bridge.sql` | Installs `app.membership_can_edit` + `user_organizations.permissions` **without** industrial tables / Noventra (extracted from `0029`). Required by PGT `0034` and Financing Register `0035`. |

Also finalized in-repo (no separate apply step if you re-apply a fresh `0024`):

- `db/migrations/0024_enterprise_rls.sql` — tenant loop now skips views (`cls.relkind = 'r'`).

Rollbacks (ledger / bridge only):

- `db/migrations/0024b_enterprise_rls_view_safe_resume_rollback.sql`
- `db/migrations/0029b_membership_can_edit_bridge_rollback.sql`

Legacy rehearsal copy (superseded by `db/migrations/0024b_…`):  
`scripts/sql/pgt_10b_0024_enterprise_rls_view_safe_resume.sql` — do not use for new applies.

---

## Execution order (isolated demo)

Apply **only these two** if demo already has `0024` helpers / PGT / FR from `pgt_local_environment.py bootstrap` (typical). Both are idempotent.

| Step | File | When |
|-----:|------|------|
| 1 | `0024b_enterprise_rls_view_safe_resume.sql` | Always safe on demo; required if org FORCE RLS incomplete or a prior `0024` hit a view |
| 2 | `0029b_membership_can_edit_bridge.sql` | Always safe; required before/alongside PGT+FR if `membership_can_edit` missing |

**Full greenfield order** (new empty DB shaped like production — not needed for current demo):  
`0019` → `0021` → `0023` → `0024` → **`0024b`** (if view failure) → `0025` → `0026` → `0027`/`0028` if missing → **`0029b`** → `0034`…`0041`  
Skip `0029`–`0033` (Noventra/industrial).

---

## Deployment commands (PowerShell) — demo only

Working directory: `carbon-credit-backend`.

```powershell
# 0) Preconditions (do not skip)
$env:PGGSSENCMODE = "disable"
$env:PGSSLMODE = "disable"
# Refuse production host markers
if ($env:DATABASE_URL -match "18\.211\.235\.71") { throw "Refusing production DATABASE_URL" }

# 1) Ensure isolated demo cluster is up (55434 / pgt_local)
python scripts\pgt_local_environment.py start

# 2) Resolve psql for the demo cluster binaries
$pgBin = (Get-ChildItem "$env:TEMP\pgt-disposable-postgres" -Recurse -Filter "psql.exe" |
  Select-Object -First 1 -ExpandProperty DirectoryName)
if (-not $pgBin) { throw "Demo psql not found under %TEMP%\pgt-disposable-postgres" }
$psql = Join-Path $pgBin "psql.exe"

# 3) Optional preflight (counts / presence only — no row dumps)
& $psql -h 127.0.0.1 -p 55434 -U postgres -d pgt_local -At -c "SELECT current_database(), inet_server_port();"
& $psql -h 127.0.0.1 -p 55434 -U postgres -d pgt_local -At -c "SELECT to_regprocedure('app.membership_can_edit(uuid)') IS NOT NULL;"
& $psql -h 127.0.0.1 -p 55434 -U postgres -d pgt_local -At -c "SELECT c.relforcerowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname='organizations';"

# 4) Apply fix 1 — 0024b
& $psql -h 127.0.0.1 -p 55434 -U postgres -d pgt_local -v ON_ERROR_STOP=1 -f "db\migrations\0024b_enterprise_rls_view_safe_resume.sql"

# 5) Apply fix 2 — 0029b
& $psql -h 127.0.0.1 -p 55434 -U postgres -d pgt_local -v ON_ERROR_STOP=1 -f "db\migrations\0029b_membership_can_edit_bridge.sql"

# 6) Post-check
& $psql -h 127.0.0.1 -p 55434 -U postgres -d pgt_local -At -c "SELECT version FROM public.schema_migrations WHERE version LIKE '0024b%' OR version LIKE '0029b%' ORDER BY 1;"
& $psql -h 127.0.0.1 -p 55434 -U postgres -d pgt_local -At -c "SELECT to_regprocedure('app.membership_can_edit(uuid)') IS NOT NULL;"
& $psql -h 127.0.0.1 -p 55434 -U postgres -d pgt_local -At -c "SELECT to_regclass('public.industrial_equipment') IS NOT NULL;"  -- expect f
```

### Expected post-check

- Ledger rows: `0024b_enterprise_rls_view_safe_resume`, `0029b_membership_can_edit_bridge`
- `app.membership_can_edit(uuid)` exists
- `public.industrial_equipment` does **not** exist (`f`)
- Still listening only on `127.0.0.1:55434`

---

## Notes for this demo

- Current `pgt_local` bootstrap already injects a membership helper string; **0029b** still formalizes the ledger + matches production-path SQL.
- Demo usually has no `public.financed_emissions` view; **0024b** remains safe/idempotent and aligns demo with the production-clone path.
- Do **not** point these commands at `55435` (production-restore rehearsal) unless intentionally refreshing that clone.
- Do **not** run against AWS. No commits/pushes/deploys in this step.
