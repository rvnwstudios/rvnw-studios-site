# RVNW HQ — Project Roadmap

**Product:** RVNW HQ — operations platform for RVNW Studios
**URL:** `hq.rvnwstudios.com`
**Repo:** `rvnw-studios-site` (restructured to monorepo)
**Type:** Internal product build, single-tenant
**Status:** Not started — Phase 0 pending
**Last updated:** 2026-08-27 (rev 2)

---

## 1. What this is

The system RVNW Studios runs on, and the client-facing experience clients see, on RVNW's own domain under RVNW's own brand.

**It is not** being resold to other agencies. Single tenant, single operator, indefinitely.

**Two jobs:**
1. **Win and keep work.** Proposals, invoices, and the client portal are sales and retention assets. They currently run on a third-party subdomain with a third-party name on the PDF footer.
2. **Replace MonoDesk entirely.** Tasks, planner, and files are in scope because the MonoDesk subscription gets cancelled at V1. If HQ can't run the business, the subscription never dies and the build was pointless.

The earlier scoping rule — *build what the client sees, rent what only you see* — no longer applies. It was correct only while renting was the plan.

---

## 2. Scope

### In V1

| Module | Phase | Notes |
|---|---|---|
| Clients | 1 | Spine |
| Projects | 1 | Spine |
| MCP Server | 1 | Replaces the entire in-app AI spec |
| Proposals | 2 | Only module upstream of close rate |
| Tasks | 3 | Kanban + list |
| Invoices & Payments | 4 | Largest port from THI |
| Client Portal | 5 | |
| Files | 5 | Project storage + client delivery |
| Updates | 6 | |
| Today | 6 | Follow-up engine — see §8 |
| Planner | 7 | Read-only Google Calendar |

### Out of V1

- **Time tracking and timers** — tracked in a native app, never used for billing
- **Teams, roles, member invites, multi-user permissions** — added when a contractor is actually hired, not before
- **Any multi-tenant or reseller capability** — permanently out
- **Discover / pre-call research** — not an app feature. See §3.

### Module scope limits

Each module has an explicit cut list. These are the boundaries that keep a five-month build from becoming a fifteen-month one. Adding anything back requires a written reason in §10.

**Tasks — in:** Kanban + list views, task cards (description, subtasks, comments, labels, start/end date, milestone link), drag-and-drop with fractional-index positioning, archive, mark done.
**Tasks — cut:** swimlanes, custom fields, dependencies, recurring tasks, task templates, saved filters, bulk edit, task-level file attachments (route through Files).

**Files — in:** per-project upload, `visible_to_client` flag, signed download links with expiry, zip export at project close.
**Files — cut:** folder trees, versioning, in-browser preview, comments-on-files, real-time collaboration.

**Planner — in:** week and day views, unscheduled task backlog, drag-to-schedule, Google Calendar events rendered read-only alongside tasks.
**Planner — cut:** two-way calendar sync, writing events back to Google, month view, recurring blocks, multi-calendar subscriptions.

---

## 3. Discovery prep is a skill, not a feature

Pre-call research needs web search and a good prompt. It does not need HQ, a database, or a shipped phase.

Build it as a Claude skill this week and use it on the next discovery call. It does not block anything and nothing in this roadmap gates it.

What belongs in the MCP server (Phase 1) is only the part that reads HQ's own data: pull a client's history before a call, draft proposal scope, log an update, check project status.

---

## 4. Architecture decisions

### ADR-01 — Monorepo, two independent Netlify deploys

```
rvnw-studios-site/
├── apps/
│   ├── site/          # existing marketing site — Netlify + Sanity
│   └── hq/            # new — Netlify + Supabase
├── packages/
│   └── tokens/        # shared design tokens, Tailwind preset
└── package.json       # workspace root
```

Two Netlify sites, one repo, different base directories.

**Why not one deploy:** HQ handles Stripe webhooks, client auth, and live payment pages. The marketing site is Sanity content that changes weekly. Sharing a build means a copy tweak rebuilds the payment surface, and a bad marketing deploy takes down a client's invoice page.

**Why not two repos:** solo operator. One dependency tree, tokens shared by import rather than by copy-paste drift.

### ADR-02 — Supabase

Postgres, plus auth, plus row-level security, plus storage, in one service.

**Why not Neon:** Neon means adding a separate auth provider and a separate storage provider (four vendors instead of two, contradicting the one-vendor reason Netlify was chosen), rewriting all of Phase 3 rather than porting it from THI, and moving every tenant filter into application code where a single missed `WHERE client_id = ?` on a public route exposes another client's data with no database backstop.

**The decisive point:** RLS makes the authorization boundary a reviewable artifact — a list of policies that can be audited. That list is how THI's `public_token` leak was found. Application-code authorization has no equivalent artifact.

Still Postgres. Portable later if it ever matters.

### ADR-03 — Netlify for both apps

One vendor, one bill. Constraints this imposes:

| Constraint | Consequence |
|---|---|
| Stripe webhooks need raw body | `await req.text()` before `constructEvent`. Never `req.json()`. |
| Sync function timeout 10s (26s Pro) | PDFs **and zip exports** generate via background function → Supabase Storage → serve stored file. Never on request. |
| Middleware runs on Netlify Edge | Supabase session refresh there is best-effort. **RLS is the auth boundary.** No route may depend on middleware having run. |
| Scheduled Functions available | Nightly job flags overdue invoices + stale proposals. Feeds Today. |

Watch Supabase Storage egress once design deliverables land. Pro includes 250GB. Cost line, not a blocker.

### ADR-04 — Proposals and invoices are separate entities

**The ruling that must not be gotten wrong.**

At THI a quote and an invoice are one object in two phases. That does not survive here: one accepted proposal spawns multiple invoices (50/30/20 milestone billing).

```
proposal (1) ──accepted──▶ project (1) ──▶ invoice (many)
```

- **Proposal owns:** scope in/out, milestones, pricing, valid-until, accept/decline, versioning
- **Invoice owns:** line items, deposit, payment ledger, payment methods, PDF

The proposal's accepted pricing **seeds** the first invoice. It does not become it.

### ADR-05 — Port from THI, do not rewrite

Already built, debugged across 29+ sessions, security-reviewed. Port it:

- Append-only payments ledger (`kind = payment | refund | correction`, `related_payment_id` chaining)
- `computeInvoicePaidTotal()` correction-aware balance logic
- Stripe PaymentIntent + `setup_future_usage` card-save flow
- Webhook handler as source of truth for payment status
- `public_token` link security for client-facing documents
- Phase-aware document labeling via one `getDocumentLabel()` choke point
- Invoice PDF generation

**Do not port:**
- The single-object quote/invoice model (ADR-04)
- The status-sync database triggers. Three separate bugs at THI came from triggers drifting out of sync with the application status model. Compute status in one server-side function instead.

### ADR-06 — MCP is the entire AI layer

No agent framework, no in-app AI features. A thin read/write MCP server over HQ's Postgres, consumed by Claude and Cursor. Single tenant, single user, no permission model to design.

Ships in Phase 1, immediately after the schema settles.

### ADR-07 — Google Calendar is read-only, one-way

Events render in the Planner alongside tasks. Nothing writes back.

**Why:** two-way sync requires OAuth refresh handling, watch channels that expire weekly and need renewal jobs, incremental sync tokens, conflict resolution, and deleted-event tombstones. Weeks of work plus permanent maintenance, for one user, solving a problem that doesn't exist. Read-only delivers ~90% of the value in about three days.

Calendar read is a sensitive Google scope. Single-user on an owned Workspace account: keep the OAuth app in testing mode and no verification review is needed. Revisit only if users are ever added.

---

## 5. Data model

```
clients
  id, name, industry, website, location, description,
  logo_url, brand_colors jsonb, created_at

contacts
  id, client_id → clients, name, email, phone, role, is_primary

projects
  id, client_id → clients, proposal_id → proposals (nullable),
  name, project_type, status, due_date, overview,
  card_color, billing_type, fixed_price, archived_at

project_milestones
  id, project_id, label, position, status, completed_at

project_scope_items
  id, project_id, kind (included|excluded), label, position

deliverables
  id, project_id, title, description, approval_status,
  due_date, file_id → files

proposals
  id, client_id, title, version, status, valid_until,
  public_token, notes, terms,
  sent_at, viewed_at, accepted_at, declined_at

proposal_line_items
  id, proposal_id, label, description, qty, rate, position

invoices
  id, client_id, project_id, number, issued_date, due_date,
  status, public_token, deposit_amount, notes, terms

invoice_line_items
  id, invoice_id, item, description, qty, rate, position

payments                        -- APPEND ONLY, ported from THI
  id, invoice_id, kind (payment|refund|correction),
  related_payment_id → payments, amount, method,
  stripe_payment_intent_id, recorded_at

portal_users
  id, client_id, email, name, invited_at, accepted_at, last_seen_at

requests
  id, client_id, project_id, title, body, status,
  due_date, responded_at

messages
  id, client_id, project_id, author_type (studio|client),
  author_id, body, created_at

updates
  id, project_id, update_type, body, sent_at

files
  id, project_id, storage_path, filename, size_bytes,
  uploaded_by, visible_to_client bool

tasks
  id, project_id, milestone_id → project_milestones (nullable),
  title, description, stage, position numeric,
  start_date, end_date, completed_at, archived_at

subtasks
  id, task_id → tasks, label, done bool, position

task_comments
  id, task_id, author, body, created_at

labels
  id, name, color

task_labels
  task_id, label_id

events                          -- APPEND ONLY
  id, actor, verb, entity_type, entity_id,
  project_id, client_id, visible_to_client bool, created_at
```

**`tasks.position` is numeric, not integer.** Fractional indexing means dragging a card writes one row instead of renumbering the column.

**The `events` table** serves three consumers: Today's "since you were away", the project Timeline, and the client portal activity feed. Write to it from every server action that mutates state. Deriving this from `updated_at` across a dozen tables works for one surface and collapses the moment Timeline needs ordering and client-visibility filtering.

### Status enums

| Entity | States |
|---|---|
| Proposal | `draft`, `sent`, `viewed`, `accepted`, `declined`, `expired` |
| Invoice | `draft`, `sent`, `partially_paid`, `paid`, `overdue`, `void`, `refunded` |
| Project | `active`, `paused`, `done`, `archived` |
| Deliverable | `draft`, `pending_approval`, `approved`, `changes_requested` |
| Request | `open`, `responded`, `closed` |
| Task | `todo`, `doing`, `review`, `done` |

---

## 6. Security baseline

The floor. Derived from what actually went wrong on THI.

- **RLS policies in migration 001**, before any client-facing route exists. Portal users scoped to their own `client_id` at the row level, never in application code.
- **The specific THI failure to design against:** an anon RLS policy on invoices let anyone with the public anon key read every invoice's `public_token` — the auth boundary for the whole payments integration — plus saved card details. Every anon-accessible policy gets listed with a written reason for existing.
- Service-role key server-side only. Never in a client component or edge middleware.
- Rate limiting on every public input surface: proposal accept, invoice pay, portal message, request response.
- Idempotency keys on every off-session Stripe charge route.
- Server-computed charge amounts. Never trust a client-supplied amount.
- Deposit amounts ceiling-checked against invoice total.
- Signed, expiring URLs for all file downloads. No public bucket.
- Standard header set: CSP, HSTS, X-Frame-Options.
- Manual `pg_dump` before any schema-touching migration once real client data exists.
- **No agent pushes migrations to a remote database without explicit approval.** This happened on THI.

---

## 7. Phases

Eight phases. Stages: `Backlog` → `In Progress` → `Review` → `Complete`

---

### Phase 0: Foundation

- [ ] **Restructure repo to monorepo** — `apps/site` builds and deploys unchanged from its new path
      Stage: Backlog
- [ ] **Extract shared tokens** — `packages/tokens` holds colors, type scale, Tailwind preset from the live RVNW site; both apps import it
      Stage: Backlog
- [ ] **Scaffold `apps/hq`** — Next.js App Router + TypeScript + Tailwind consuming the token package
      Stage: Backlog
- [ ] **Supabase project + migration 001** — all tables from §5, RLS enabled on every one, no permissive defaults
      Stage: Backlog
- [ ] **Admin auth** — single-user login; session handling verified against the Netlify Edge caveat in ADR-03
      Stage: Backlog
- [ ] **`events` table + write helper** — one function every server action calls
      Stage: Backlog
- [ ] **Second Netlify site + `hq.rvnwstudios.com` DNS** — deploys from `apps/hq` base directory, independent of the site deploy
      Stage: Backlog
- [ ] **RLS policy audit doc** — every anon-accessible policy with a written reason, committed to the repo
      Stage: Backlog

---

---

### Phase 1: Spine + MCP

- [ ] **Client record CRUD** — name, industry, website, location, description; live-editable
      Stage: Backlog
- [ ] **Contacts** — add/edit, set primary, multiple per client
      Stage: Backlog
- [ ] **Client branding** — logo upload, brand color set, drag-to-reorder; first color drives the client card
      Stage: Backlog
- [ ] **Project record CRUD** — client, type, status, due date, overview, card color, billing type
      Stage: Backlog
- [ ] **Milestones** — ordered, labeled, completable; progress derived from completion count
      Stage: Backlog
- [ ] **Scope items** — included / not-included lists, ordered, editable inline
      Stage: Backlog
- [ ] **Project timeline** — reads from `events`, filtered to the project
      Stage: Backlog
- [ ] **MCP server** — read/write over HQ Postgres: client history, project status, draft scope, log update
      Stage: Backlog
- [ ] **MCP install config** — Claude and Cursor
      Stage: Backlog

---

---

### Phase 2: Proposals

Sequenced before invoices deliberately. The only HQ surface a **prospect** sees, and therefore the only module upstream of close rate.

- [ ] **Proposal builder** — title, client, contact, valid-until, line items with qty/rate, total
      Stage: Backlog
- [ ] **Scope + milestones on the proposal** — carried to the project on acceptance
      Stage: Backlog
- [ ] **Notes & terms** — blanket defaults, editable per proposal, editable globally in settings
      Stage: Backlog
- [ ] **Public proposal page** — `public_token` secured, RVNW-branded, mobile-first
      Stage: Backlog
- [ ] **Accept / decline flow** — client-side action, timestamped, immutable once accepted
      Stage: Backlog
- [ ] **Accepted → project** — one action creates the project with scope and milestones prefilled (ADR-04: seeds, does not become)
      Stage: Backlog
- [ ] **Proposal PDF** — background function → Supabase Storage → served file
      Stage: Backlog
- [ ] **Proposal actions** — edit, client preview, share link, mark accepted/declined, duplicate, rename, archive
      Stage: Backlog
- [ ] **View tracking** — `viewed_at` on first public-page load; feeds Today
      Stage: Backlog

---

---

### Phase 3: Tasks

The MonoDesk-replacement phase. Nothing here is client-visible. Lower technical risk than Invoices, which makes it a reasonable landing spot after the Proposals push.

- [ ] **Task CRUD** — title, description, project, milestone link, start/end dates
      Stage: Backlog
- [ ] **Kanban view** — four stages, drag-and-drop, fractional-index positioning
      Stage: Backlog
- [ ] **List view** — sortable, filterable by project and stage
      Stage: Backlog
- [ ] **Task card** — expand/collapse, description, subtasks with progress, comments, activity
      Stage: Backlog
- [ ] **Labels** — create, assign, color, filter by
      Stage: Backlog
- [ ] **Archive + mark done** — archived tasks hidden from active views, recoverable
      Stage: Backlog

---

---

### Phase 4: Invoices & Payments

Largest phase. Mostly ported from THI (ADR-05), not written fresh.

- [ ] **Invoice builder** — linked client + project, bill-to, number, issued/due dates, currency
      Stage: Backlog
- [ ] **Line items, discount, tax** — port
      Stage: Backlog
- [ ] **Partial payment config** — 100 / 50-50 / 50-30-20; deposit staff-editable, ceiling-checked
      Stage: Backlog
- [ ] **Payments ledger** — port append-only model with correction chaining
      Stage: Backlog
- [ ] **Status computation** — single server-side function, no database triggers (ADR-05)
      Stage: Backlog
- [ ] **Stripe integration** — PaymentIntent, `setup_future_usage`, webhook as source of truth, raw-body handler
      Stage: Backlog
- [ ] **Manual payment entry** — cash, Venmo, CashApp, transfer; one unified history tagged by method
      Stage: Backlog
- [ ] **Payment method toggles** — per-invoice control over offered methods
      Stage: Backlog
- [ ] **Public invoice page** — `public_token` secured, RVNW-branded, pay inline
      Stage: Backlog
- [ ] **Invoice PDF + receipt** — background function; label from one `getDocumentLabel()` choke point
      Stage: Backlog
- [ ] **Invoice actions** — edit, log payment, mark sent/paid, view project, view client, duplicate, rename, archive
      Stage: Backlog

---

---

### Phase 5: Client Portal + Files

- [ ] **Portal auth** — magic-link invite, `client_id`-scoped RLS, no application-code access checks
      Stage: Backlog
- [ ] **Invite flow** — email + name, send link, copy link, track invited/accepted, resend
      Stage: Backlog
- [ ] **Portal dashboard** — current phase, next milestone, count of items waiting on the client
      Stage: Backlog
- [ ] **Project plan view** — milestones with progress, scope included/excluded
      Stage: Backlog
- [ ] **File upload + storage** — per-project, `visible_to_client` flag, signed expiring download links
      Stage: Backlog
- [ ] **Deliverables + approval** — client reviews, approves, or requests changes
      Stage: Backlog
- [ ] **Zip export at project close** — background function → Storage → served file (ADR-03)
      Stage: Backlog
- [ ] **Requests** — studio asks, client responds; drives the portal action-items count
      Stage: Backlog
- [ ] **Messages** — threaded per project, both directions, email notification on new message
      Stage: Backlog
- [ ] **Per-project visibility toggle** — control which projects appear in a client's portal
      Stage: Backlog
- [ ] **Admin "view as client"** — preview the exact portal state a given client sees
      Stage: Backlog

---

---

### Phase 6: Updates + Today

- [ ] **Update composer** — four types: status update, milestone announcement, ready for review, waiting on you
      Stage: Backlog
- [ ] **Rich text editor + delivery** — draft, refine, copy to clipboard, or send to the portal thread
      Stage: Backlog
- [ ] **Nightly scheduled function** — flags overdue invoices and stale proposals, writes to `events`
      Stage: Backlog
- [ ] **Today — two columns** — ball in my court / ball in their court (§8)
      Stage: Backlog
- [ ] **Today — hero item** — deterministic ranking rule, no AI (§8)
      Stage: Backlog
- [ ] **Today — supporting blocks** — since you were away, active projects, recent with view-all
      Stage: Backlog

---

---

### Phase 7: Planner

Last. Nothing to plan until tasks exist.

- [ ] **Week view** — day columns, all-day row, time-of-day layout
      Stage: Backlog
- [ ] **Unscheduled backlog** — tasks with no date, searchable, drag out to schedule
      Stage: Backlog
- [ ] **Drag to schedule** — assign a date by dropping a task into a day
      Stage: Backlog
- [ ] **Google Calendar OAuth** — testing-mode app, read-only scope (ADR-07)
      Stage: Backlog
- [ ] **Calendar events rendered alongside tasks** — visually distinct, never editable
      Stage: Backlog
- [ ] **Day view + hide weekends toggle**
      Stage: Backlog

---

---

## 8. Today screen specification

Not a dashboard. **A follow-up engine with a calm face.** It exists because follow-up cadence is a real revenue gap, not because a home screen looks nice.

### Two columns

Every row links into the thing it references.

**Ball in my court** — open portal requests, unread client messages, deliverables due, milestones past due, proposals sitting in draft.

**Ball in their court** — proposals sent unopened, proposals opened not accepted, invoices sent unpaid, invoices overdue, deliverables pending approval, portal invites never accepted.

### Supporting blocks

- **Since you were away** — `events` since `last_seen_at`
- **Active projects** — status chips, links out
- **Recent** — with view-all

### The hero item

Deterministic, ranked by money at risk × time static. First match wins.

1. Invoice overdue — largest amount first
2. Proposal sent, unopened, >5 days
3. Proposal opened, not accepted, >3 days
4. Deliverable pending approval, >7 days
5. Own milestone past due

No AI, no scoring model, testable with a fixture set.

---

## 9. Definition of done for V1

- [ ] A prospect can receive, read, and accept a proposal on `hq.rvnwstudios.com` with zero third-party branding
- [ ] An accepted proposal produces a project with scope and milestones intact
- [ ] A client can pay an invoice by card and receive a correctly-labeled receipt PDF
- [ ] A client can log in, see project status, and approve a deliverable
- [ ] Final files deliver from HQ, not Google Drive
- [ ] Marcos runs a full week of task management in HQ without opening MonoDesk
- [ ] Today accurately surfaces every unpaid invoice and unopened proposal
- [ ] Lux214 has run start-to-finish through HQ as the first real client
- [ ] **MonoDesk subscription cancelled**

---

## 10. Open items and guardrails

- **Copy is written fresh.** Every string in this product gets written from scratch. No transcription from any existing tool's UI or marketing copy — that ships someone else's product with an RVNW logo on it, which is the opposite of the goal.
- **First tenant is Lux214.** Real project, real invoices, real portal access. Not a fixture.
- **Migration from MonoDesk** — not yet scoped. Decide whether historical proposals and invoices import or archive as PDFs. Resolve before Phase 4 ships.
- **Tasks sequencing** — placed at Phase 3, immediately after Proposals, at Marcos's call. Proposals still ships first so the kill criterion below is unaffected; Invoices moves back roughly 4–6 weeks as a result.
- **Realistic duration:** 5–7 months of evening work at this scope.
- **Kill criterion:** Proposals live and in front of a real prospect within **10 weeks** of Phase 0 starting. If that date passes with nothing client-facing shipped, the build is consuming hours that belong to pipeline. Stop and re-cut scope.
- **Scope additions require a written reason recorded here.** The cut lists in §2 are the reason this is five months and not fifteen.
