# RLS Policy Audit

Last updated: 2026-08-28
Covers: `apps/hq/supabase/migrations/001_initial_schema.sql`

## Tables and RLS status

All 23 tables below have `ALTER TABLE ... ENABLE ROW LEVEL SECURITY`, verified by
querying `pg_class.relrowsecurity` against a local `supabase db reset` (not
asserted — see the Task 4 and Task 6 commit messages for the actual query
output). `admin_users` is not one of the roadmap §5 tables — it's the
minimal table this migration needs to express "single admin user" as a
reviewable policy instead of `USING (true)`.

| Table | RLS enabled | Policies |
|---|---|---|
| admin_users | yes | self_read (authenticated, `auth.uid() = id`) |
| clients | yes | admin_full_access (authenticated, admin only) |
| contacts | yes | admin_full_access (authenticated, admin only) |
| proposals | yes | admin_full_access (authenticated, admin only) |
| proposal_line_items | yes | admin_full_access (authenticated, admin only) |
| projects | yes | admin_full_access (authenticated, admin only) |
| project_milestones | yes | admin_full_access (authenticated, admin only) |
| project_scope_items | yes | admin_full_access (authenticated, admin only) |
| files | yes | admin_full_access (authenticated, admin only) |
| deliverables | yes | admin_full_access (authenticated, admin only) |
| invoices | yes | admin_full_access (authenticated, admin only) |
| invoice_line_items | yes | admin_full_access (authenticated, admin only) |
| payments | yes | admin_insert, admin_select (authenticated, admin only — no update/delete policy, append-only by default-deny) |
| portal_users | yes | admin_full_access (authenticated, admin only) |
| requests | yes | admin_full_access (authenticated, admin only) |
| messages | yes | admin_full_access (authenticated, admin only) |
| updates | yes | admin_full_access (authenticated, admin only) |
| tasks | yes | admin_full_access (authenticated, admin only) |
| subtasks | yes | admin_full_access (authenticated, admin only) |
| task_comments | yes | admin_full_access (authenticated, admin only) |
| labels | yes | admin_full_access (authenticated, admin only) |
| task_labels | yes | admin_full_access (authenticated, admin only) |
| events | yes | admin_insert, admin_select (authenticated, admin only — no update/delete policy, append-only by default-deny) |

"admin only" means `USING (public.is_admin())` / `WITH CHECK (public.is_admin())`,
where `is_admin()` checks `auth.uid()` against the single row in `admin_users`.
No table in this migration uses `USING (true)` for any role.

## Grants (required alongside RLS, not instead of it)

A policy alone does not grant access: Postgres checks table-level `GRANT`s
before RLS is evaluated, and grants are not automatic for new tables. This
migration grants `SELECT, INSERT, UPDATE, DELETE` on all 23 tables to
`authenticated` only. **`anon` receives no grants on any table in this
migration** — the same zero-anon-access stance as the policies above,
enforced at both layers.

This was found the hard way: the first version of migration 001 had every
RLS policy above but no grants, so even the admin account got `permission
denied` on every table until the grants were added (see the Task 6 commit).
Both layers — grant and policy — are load-bearing.

## Anon-accessible policies

**None as of Phase 0.** No anon-facing feature exists yet — public proposal
pages (Phase 2) and public invoice pages (Phase 4) are the first features
that will require an anon-accessible policy, and the first that will
require a matching anon `GRANT`. Every future anon policy (and its grant)
must be added to this table with a written justification before it ships,
matching the incident this doc exists to prevent:

> At THI, an anon RLS policy on `invoices` allowed anyone with the public
> anon key to read every invoice's `public_token` — the auth boundary for
> the entire payments system — plus saved card details. The policy scoped
> `SELECT` too broadly instead of to a single row matched by token.

| Table | Policy | Grant | Justification | Added |
|---|---|---|---|---|
| _(none yet)_ | | | | |

## Review process

Before any anon-accessible policy is added to a migration:

1. Add it to this doc's "Anon-accessible policies" table in the same
   commit as the migration change, with a one-sentence justification for
   exactly what unauthenticated access it grants and why that's safe
   (e.g. "SELECT scoped to a single row matched by an unguessable
   `public_token`, not the whole table").
2. Confirm the migration adds both the `GRANT` and the `CREATE POLICY` —
   neither one alone is sufficient, per the "Grants" section above.
3. Demonstrate the new anon access with an actual query against a local
   `supabase db reset`, scoped as narrowly as the policy claims (e.g. a
   valid token returns one row; a guessed/missing token returns nothing).
