-- RVNW HQ — migration 001: full schema from roadmap §5, RLS enabled on
-- every table, no permissive defaults, no `USING (true)`.
--
-- Phase 0 has no portal auth and no public-facing pages yet (those ship
-- in Phase 2/4/5), so every policy in this migration is scoped to the
-- single admin account via admin_users — there are deliberately zero
-- anon-accessible policies here. See apps/hq/docs/rls-audit.md.
--
-- admin_users is not one of the roadmap §5 tables — it's the minimal
-- table this migration needs to express "single admin user" as a
-- reviewable RLS policy instead of `USING (true)` for `authenticated`.
-- Task 5 (admin auth) inserts the one admin row; this migration only
-- creates the table and its policy.
--
-- RLS policies alone are not sufficient for PostgREST access: Postgres
-- checks table-level GRANTs before RLS is even evaluated, and grants
-- are not automatic for new tables. Every table below gets an explicit
-- GRANT to `authenticated` at the end of this file (see "Grants"). This
-- is not a permissive default — it only decides which commands the
-- `authenticated` role may attempt; RLS policies still decide which
-- rows. `anon` gets no grants at all in this migration, matching the
-- zero-anon-policy stance above: a future migration adding an
-- anon-accessible policy must add its GRANT alongside it.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Enums (status fields per roadmap §5 "Status enums" table)
-- ---------------------------------------------------------------------

create type proposal_status as enum ('draft', 'sent', 'viewed', 'accepted', 'declined', 'expired');
create type invoice_status as enum ('draft', 'sent', 'partially_paid', 'paid', 'overdue', 'void', 'refunded');
create type project_status as enum ('active', 'paused', 'done', 'archived');
create type deliverable_approval_status as enum ('draft', 'pending_approval', 'approved', 'changes_requested');
create type request_status as enum ('open', 'responded', 'closed');
create type task_stage as enum ('todo', 'doing', 'review', 'done');
create type payment_kind as enum ('payment', 'refund', 'correction');
create type scope_item_kind as enum ('included', 'excluded');
create type message_author_type as enum ('studio', 'client');

-- ---------------------------------------------------------------------
-- admin_users — backs the single-admin RLS policy used by every table
-- below. auth.uid() = id is the only policy this table needs: an
-- authenticated user can see their own admin row and nothing else,
-- with no recursion risk for is_admin() (defined after this table).
-- ---------------------------------------------------------------------

create table admin_users (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now()
);

alter table admin_users enable row level security;

create policy "self_read" on admin_users
  for select
  to authenticated
  using (auth.uid() = id);

create or replace function public.is_admin()
returns boolean
language sql
stable
as $$
  select exists (select 1 from public.admin_users where id = auth.uid());
$$;

-- ---------------------------------------------------------------------
-- clients
-- ---------------------------------------------------------------------

create table clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  industry text,
  website text,
  location text,
  description text,
  logo_url text,
  brand_colors jsonb,
  created_at timestamptz not null default now()
);

alter table clients enable row level security;

create policy "admin_full_access" on clients
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------
-- contacts
-- ---------------------------------------------------------------------

create table contacts (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients (id) on delete cascade,
  name text not null,
  email text,
  phone text,
  role text,
  is_primary boolean not null default false
);

alter table contacts enable row level security;

create policy "admin_full_access" on contacts
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------
-- proposals
-- ---------------------------------------------------------------------

create table proposals (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients (id) on delete restrict,
  title text not null,
  version integer not null default 1,
  status proposal_status not null default 'draft',
  valid_until date,
  public_token uuid not null default gen_random_uuid() unique,
  notes text,
  terms text,
  sent_at timestamptz,
  viewed_at timestamptz,
  accepted_at timestamptz,
  declined_at timestamptz
);

alter table proposals enable row level security;

create policy "admin_full_access" on proposals
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------
-- proposal_line_items
-- ---------------------------------------------------------------------

create table proposal_line_items (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null references proposals (id) on delete cascade,
  label text not null,
  description text,
  qty numeric(12, 2) not null default 1,
  rate numeric(12, 2) not null default 0,
  position integer not null default 0
);

alter table proposal_line_items enable row level security;

create policy "admin_full_access" on proposal_line_items
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------
-- projects
-- ---------------------------------------------------------------------

create table projects (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients (id) on delete restrict,
  proposal_id uuid references proposals (id) on delete set null,
  name text not null,
  project_type text,
  status project_status not null default 'active',
  due_date date,
  overview text,
  card_color text,
  billing_type text,
  fixed_price numeric(12, 2),
  archived_at timestamptz
);

alter table projects enable row level security;

create policy "admin_full_access" on projects
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------
-- project_milestones
-- ---------------------------------------------------------------------

create table project_milestones (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects (id) on delete cascade,
  label text not null,
  position integer not null default 0,
  status text not null default 'pending',
  completed_at timestamptz
);

alter table project_milestones enable row level security;

create policy "admin_full_access" on project_milestones
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------
-- project_scope_items
-- ---------------------------------------------------------------------

create table project_scope_items (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects (id) on delete cascade,
  kind scope_item_kind not null,
  label text not null,
  position integer not null default 0
);

alter table project_scope_items enable row level security;

create policy "admin_full_access" on project_scope_items
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------
-- files
-- ---------------------------------------------------------------------

create table files (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects (id) on delete cascade,
  storage_path text not null,
  filename text not null,
  size_bytes bigint not null,
  uploaded_by uuid references admin_users (id) on delete set null,
  visible_to_client boolean not null default false,
  created_at timestamptz not null default now()
);

alter table files enable row level security;

create policy "admin_full_access" on files
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------
-- deliverables
-- ---------------------------------------------------------------------

create table deliverables (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects (id) on delete cascade,
  title text not null,
  description text,
  approval_status deliverable_approval_status not null default 'draft',
  due_date date,
  file_id uuid references files (id) on delete set null
);

alter table deliverables enable row level security;

create policy "admin_full_access" on deliverables
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------
-- invoices
-- ---------------------------------------------------------------------

create table invoices (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients (id) on delete restrict,
  project_id uuid references projects (id) on delete set null,
  number text not null unique,
  issued_date date not null default current_date,
  due_date date,
  status invoice_status not null default 'draft',
  public_token uuid not null default gen_random_uuid() unique,
  deposit_amount numeric(12, 2),
  notes text,
  terms text
);

alter table invoices enable row level security;

create policy "admin_full_access" on invoices
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------
-- invoice_line_items
-- ---------------------------------------------------------------------

create table invoice_line_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references invoices (id) on delete cascade,
  item text not null,
  description text,
  qty numeric(12, 2) not null default 1,
  rate numeric(12, 2) not null default 0,
  position integer not null default 0
);

alter table invoice_line_items enable row level security;

create policy "admin_full_access" on invoice_line_items
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------
-- payments — APPEND ONLY. Only INSERT/SELECT policies exist below; with
-- no UPDATE or DELETE policy defined, RLS denies both by default even
-- for the admin. Correction-aware balance logic lives in application
-- code (ADR-05), not in the database.
-- ---------------------------------------------------------------------

create table payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references invoices (id) on delete restrict,
  kind payment_kind not null,
  related_payment_id uuid references payments (id) on delete restrict,
  amount numeric(12, 2) not null,
  method text not null,
  stripe_payment_intent_id text,
  recorded_at timestamptz not null default now()
);

alter table payments enable row level security;

create policy "admin_insert" on payments
  for insert
  to authenticated
  with check (public.is_admin());

create policy "admin_select" on payments
  for select
  to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------
-- portal_users
-- ---------------------------------------------------------------------

create table portal_users (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients (id) on delete cascade,
  email text not null,
  name text,
  invited_at timestamptz,
  accepted_at timestamptz,
  last_seen_at timestamptz
);

alter table portal_users enable row level security;

create policy "admin_full_access" on portal_users
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------
-- requests
-- ---------------------------------------------------------------------

create table requests (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients (id) on delete cascade,
  project_id uuid references projects (id) on delete set null,
  title text not null,
  body text,
  status request_status not null default 'open',
  due_date date,
  responded_at timestamptz
);

alter table requests enable row level security;

create policy "admin_full_access" on requests
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------
-- messages
-- ---------------------------------------------------------------------

create table messages (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients (id) on delete cascade,
  project_id uuid references projects (id) on delete set null,
  author_type message_author_type not null,
  author_id uuid,
  body text not null,
  created_at timestamptz not null default now()
);

alter table messages enable row level security;

create policy "admin_full_access" on messages
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------
-- updates
-- ---------------------------------------------------------------------

create table updates (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects (id) on delete cascade,
  update_type text not null,
  body text,
  sent_at timestamptz
);

alter table updates enable row level security;

create policy "admin_full_access" on updates
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------
-- tasks — position is numeric (not integer): fractional indexing means
-- a drag-and-drop reorder writes one row instead of renumbering the
-- column (explicit roadmap §5 requirement).
-- ---------------------------------------------------------------------

create table tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects (id) on delete cascade,
  milestone_id uuid references project_milestones (id) on delete set null,
  title text not null,
  description text,
  stage task_stage not null default 'todo',
  position numeric not null default 0,
  start_date date,
  end_date date,
  completed_at timestamptz,
  archived_at timestamptz
);

alter table tasks enable row level security;

create policy "admin_full_access" on tasks
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------
-- subtasks
-- ---------------------------------------------------------------------

create table subtasks (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references tasks (id) on delete cascade,
  label text not null,
  done boolean not null default false,
  position integer not null default 0
);

alter table subtasks enable row level security;

create policy "admin_full_access" on subtasks
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------
-- task_comments
-- ---------------------------------------------------------------------

create table task_comments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references tasks (id) on delete cascade,
  author text not null,
  body text not null,
  created_at timestamptz not null default now()
);

alter table task_comments enable row level security;

create policy "admin_full_access" on task_comments
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------
-- labels
-- ---------------------------------------------------------------------

create table labels (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  color text not null
);

alter table labels enable row level security;

create policy "admin_full_access" on labels
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------
-- task_labels — join table, composite primary key per roadmap §5 (no
-- surrogate id column listed there).
-- ---------------------------------------------------------------------

create table task_labels (
  task_id uuid not null references tasks (id) on delete cascade,
  label_id uuid not null references labels (id) on delete cascade,
  primary key (task_id, label_id)
);

alter table task_labels enable row level security;

create policy "admin_full_access" on task_labels
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------
-- events — APPEND ONLY, per roadmap §5: "write to it from every server
-- action that mutates state." Only INSERT/SELECT policies exist below;
-- no UPDATE/DELETE policy means RLS denies both by default.
-- ---------------------------------------------------------------------

create table events (
  id uuid primary key default gen_random_uuid(),
  actor text not null,
  verb text not null,
  entity_type text not null,
  entity_id uuid not null,
  project_id uuid references projects (id) on delete set null,
  client_id uuid references clients (id) on delete set null,
  visible_to_client boolean not null default false,
  created_at timestamptz not null default now()
);

alter table events enable row level security;

create policy "admin_insert" on events
  for insert
  to authenticated
  with check (public.is_admin());

create policy "admin_select" on events
  for select
  to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------
-- Grants — required alongside RLS policies, not instead of them. See
-- the header note above: without these, PostgREST/postgres denies
-- `authenticated` before RLS policies are ever evaluated. `anon` is
-- deliberately granted nothing here.
-- ---------------------------------------------------------------------

grant usage on schema public to authenticated;

grant select, insert, update, delete on
  admin_users,
  clients,
  contacts,
  proposals,
  proposal_line_items,
  projects,
  project_milestones,
  project_scope_items,
  files,
  deliverables,
  invoices,
  invoice_line_items,
  payments,
  portal_users,
  requests,
  messages,
  updates,
  tasks,
  subtasks,
  task_comments,
  labels,
  task_labels,
  events
to authenticated;

-- Ensures any table added by a later migration also gets this grant
-- automatically, so this class of bug can't recur silently.
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
