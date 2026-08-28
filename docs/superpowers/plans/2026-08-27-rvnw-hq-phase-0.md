# RVNW HQ — Phase 0 (Foundation) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restructure `rvnw-studios-site` into a monorepo (`apps/site`, `apps/hq`, `packages/tokens`), stand up `apps/hq` as an empty-but-real Next.js/Tailwind/Supabase app, get migration 001 (all §5 tables, RLS on every one) running locally, wire admin auth, the `events` write helper, a second Netlify site on `hq.rvnwstudios.com`, and a committed RLS audit doc — without breaking the live marketing site's deploy.

**Architecture:** `git mv` the existing Next.js app into `apps/site` with a scripted, single-shot move (not incremental file-by-file edits) so the working tree only exists in a "half-moved" state for one commit's staging window. `packages/tokens` is extracted from `apps/site/src/app/globals.css` + `Design Tokens.md` into a real importable package (Tailwind v4 CSS-first `@theme` values, not JS constants) that both apps `@import`. `apps/hq` is scaffolded fresh (not ported) since nothing in it exists yet. Supabase schema work happens against the Supabase CLI's **local** Postgres via `supabase start` — nothing touches a remote/hosted project this session. Netlify changes (second site, DNS) are prepared as config/instructions because this session has no Netlify dashboard or DNS registrar access — those two tasks end in a manual checklist for Marcos, not an automated action.

**Tech Stack:** Next.js 16.3.1 (App Router), React 19.2.8, TypeScript 5, Tailwind CSS 4 (CSS-first `@theme`), Supabase (Postgres + Auth + RLS), npm workspaces, Netlify.

**Spec:** `/Users/marcos/Documents/Projects/rvnw-studios-site/RVNW-HQ-ROADMAP.md` (§4 architecture decisions are locked — do not re-litigate; §5 is the exact table list; §6 is the security baseline; §7 Phase 0 is the task checklist this plan implements 1:1).

## Global Constraints

- **Local-first migrations only.** Never push a migration to a remote/hosted Supabase project without Marcos's explicit approval, even for "just Phase 0 setup." (Roadmap §6, "Hard rules")
- **RLS enabled on every table in migration 001, no exceptions.** No `USING (true)`, no permissive default, no "tighten later." A table without a considered policy does not ship in the migration. (Roadmap §6)
- **Every anon-accessible policy gets a written justification** in the committed RLS audit doc — this is what would have caught THI's `public_token` leak. (Roadmap §6)
- **Service-role key is server-side only.** Never referenced in a client component, never in Netlify Edge middleware, never checked into a bundle-visible env var (i.e. never `NEXT_PUBLIC_*`).
- **RLS is the authorization boundary, not middleware.** Netlify runs middleware on Edge where Supabase cookie/session handling is unreliable (ADR-03). No route in `apps/hq` may assume middleware ran before a query executes.
- **No fake/test data resembling real records.** No seeded payments, no placeholder client rows that could be mistaken for real client data.
- **No dependencies outside the stack baseline** (Next.js, TypeScript, Tailwind, Supabase, npm workspaces tooling) without flagging what and why first.
- **Don't touch `apps/site` beyond what the path move strictly requires.** It's the live marketing site.
- **This is Phase 0 only.** Do not begin any Phase 1 task (roadmap §7) in this plan or its execution.

---

## Current-state audit (read before Task 1)

- **Repo today:** flat, single Next.js app at repo root. `src/app`, `src/components`, `src/lib`, `src/sanity`, `src/emails`, `src/hooks`. Next.js `16.3.1`, React `19.2.8`, TypeScript `5`, Tailwind `4` (CSS-first, no `tailwind.config.*` — theme lives in `@theme inline {}` inside `src/app/globals.css`).
- **Netlify config today:** `netlify.toml` at repo root contains only a `[build.environment]` block scoping the secrets scanner away from the Turbopack cache dir. **No `build.command` or `publish` directory is set in the repo** — this site's base directory, build command, and framework detection are configured in the Netlify dashboard, which this session cannot see. Confirming/changing that dashboard config is a manual step (see Task 1's "Manual Netlify steps").
- **Design tokens today:** live in two places that need reconciling during extraction — `src/app/globals.css`'s `@theme inline` block (6 color vars + 3 font vars, the values actually shipping in production) and `Design Tokens.md` (fuller spec: type scale, spacing scale, radius rules, grid breakpoints — some marked "pending sign-off"). The package should extract what's **actually live** in `globals.css` as the source of truth for shipped values, and carry over the spacing/radius/type-scale decisions from `Design Tokens.md` as additional CSS-first tokens, since nothing in the roadmap or the CSS file defines those as Tailwind theme values yet.
- **Fonts:** loaded via `next/font/google` in `src/app/layout.tsx` (Public Sans, Instrument Sans, JetBrains Mono), not via CSS `@import` or `<link>`. This means the token package can define the CSS variable *names* (`--font-display`, `--font-body`, `--font-mono`) but each app must still call `next/font/google` itself and feed the same variable names — `next/font` requires a call site in the consuming app, it can't be re-exported as a static CSS import. Document this in the tokens package README rather than trying to make it invisible.
- **Unrelated existing infra found during audit (out of scope, do not touch):** `src/lib/db.ts` connects to **Neon** Postgres via `@neondatabase/serverless` (`DATABASE_URL` in `.env.local`), used by `scripts/db/001_create_inquiries.sql` for the existing `/api/inquiry` Start-a-Project form. This is a pre-existing, unrelated feature — HQ's Supabase project is entirely separate and Neon is not part of the HQ stack (ADR-02 explicitly rejected Neon for HQ). Leave `src/lib/db.ts` and the Neon project alone.
- **Git remote:** `github.com/rvnwstudios/rvnw-studios-site` — a real remote exists, so the restructure commit is push-able, but this plan does not push automatically (see Task 1 verification).
- **Node/npm:** Node v24.14.0, npm 11.9.0 locally. No `packageManager` field or workspace config in root `package.json` yet.

---

### Task 1: Restructure repo to monorepo (`apps/site`, `apps/hq`, `packages/tokens` skeleton)

**Files:**
- Move: everything currently under repo root that belongs to the site (`src/`, `public/`, `next.config.ts`, `next-env.d.ts`, `postcss.config.mjs`, `eslint.config.mjs`, `tsconfig.json`, `package.json`, `package-lock.json`, `sanity.types.ts`, `scripts/`) → `apps/site/`
- Create: `package.json` (new, root — npm workspaces root)
- Create: `apps/hq/` (empty dir, placeholder `.gitkeep` — scaffolded fully in Task 3)
- Create: `packages/tokens/` (empty dir, placeholder `.gitkeep` — filled in Task 2)
- Modify: `netlify.toml` → moves to `apps/site/netlify.toml` with an added `base = "apps/site"` (see rationale below)
- Keep at root: `.git`, `.gitignore`, `README.md`, `RVNW-HQ-ROADMAP.md`, `CLAUDE.md`, `AGENTS.md`, `.claude/`, `.agents/`, `.env.example` (split later if needed), non-code docs (`Design Tokens.md`, `Copy Voice Guide.md`, etc. — these describe the site's brand, so they stay associated with `apps/site` conceptually but there's no requirement to move markdown docs; leave them at root to minimize blast radius)

**Interfaces:**
- Produces: root `package.json` with `"workspaces": ["apps/*", "packages/*"]`, so `npm install` from root hoists dependencies for both apps.
- Produces: `apps/site` remains a fully standalone Next.js app — buildable with `npm run build` from inside `apps/site/`, or `npm run build --workspace=apps/site` from root.

**Why this shape (read before executing):**
- The restructure is the highest-risk task in Phase 0 because Netlify's dashboard-configured base directory for the *existing* site currently points at the repo root implicitly (no `base` set in `netlify.toml`, so it defaults to repo root). Moving `src/` etc. into `apps/site/` without also telling Netlify the new base directory will make the next deploy fail to find `package.json` / build output. **This requires a manual Netlify dashboard change that this session cannot perform** — see "Manual Netlify steps" below. The file move and the dashboard change must happen together, not the file move first.
- Do the move as one atomic `git mv` sequence + one commit, not a rewrite-from-scratch copy, so history for every site file is preserved (`git log --follow` still works).

- [ ] **Step 1: Confirm working tree is clean before touching anything**

Run: `git status --porcelain`
Expected: only the two known untracked items (`RVNW-HQ-ROADMAP.md`, `public/images/favicon.png`) or nothing beyond files this plan already accounts for. If anything else is dirty, stop and ask Marcos before proceeding — do not stash or discard silently.

- [ ] **Step 2: Create the target directory skeleton**

```bash
mkdir -p apps/site apps/hq packages/tokens
```

- [ ] **Step 3: Move site files with `git mv` (preserves history)**

```bash
git mv src apps/site/src
git mv public apps/site/public
git mv next.config.ts apps/site/next.config.ts
git mv postcss.config.mjs apps/site/postcss.config.mjs
git mv eslint.config.mjs apps/site/eslint.config.mjs
git mv tsconfig.json apps/site/tsconfig.json
git mv sanity.types.ts apps/site/sanity.types.ts
git mv scripts apps/site/scripts
git mv package.json apps/site/package.json
git mv package-lock.json apps/site/package-lock.json
git mv netlify.toml apps/site/netlify.toml
```

(`next-env.d.ts` and `tsconfig.tsbuildinfo` are gitignored/generated — do not `git mv` them; they regenerate. `.next/` is gitignored — leave it, it will regenerate under `apps/site/.next` on next build and the stale root `.next/` should be deleted locally, not committed either way.)

- [ ] **Step 4: Add `base = "apps/site"` to the moved `netlify.toml`**

```toml
[build.environment]
  SECRETS_SCAN_OMIT_PATHS = ".netlify/.next/cache/**"

[build]
  base = "apps/site"
```

Edit `apps/site/netlify.toml` to add this `[build]` block (keep the existing `[build.environment]` block unchanged).

- [ ] **Step 5: Create the workspace root `package.json`**

```json
{
  "name": "rvnw-studios",
  "version": "0.0.0",
  "private": true,
  "workspaces": [
    "apps/*",
    "packages/*"
  ]
}
```

Write this to the repo root as `package.json`.

- [ ] **Step 6: Placeholder files so git tracks the empty dirs**

```bash
touch apps/hq/.gitkeep packages/tokens/.gitkeep
```

- [ ] **Step 7: Reinstall from the new root and verify the lockfile resolves as a workspace**

```bash
rm -rf node_modules apps/site/node_modules
npm install
```

Expected: npm reports workspace packages detected (`apps/site` at minimum), installs without error, and a single `node_modules` (with npm's workspace hoisting) plus a single root `package-lock.json` is produced. Delete `apps/site/package-lock.json` if npm regenerates a root-level one that supersedes it (workspaces use one lockfile at the root).

- [ ] **Step 8: Build `apps/site` from its new location**

```bash
npm run build --workspace=apps/site
```

Expected: build succeeds with the same output as before the move (same routes, no missing-module errors). This is the load-bearing verification for this task — if it fails, do not commit; fix path/config issues first (most likely culprit: `tsconfig.json` `paths` or the Sanity/Resend env vars not being picked up — confirm `.env.local` also needs to move or be duplicated to `apps/site/.env.local`).

- [ ] **Step 9: Move/duplicate local env file**

```bash
git mv .env.example apps/site/.env.example
cp .env.local apps/site/.env.local   # not git mv — .env.local is gitignored, this is a plain filesystem copy
```

Leave the original `.env.local` at root removed only after confirming the copy works in Step 8's rebuild (re-run build once the copy exists at `apps/site/.env.local` if Step 8 initially failed on missing env vars).

- [ ] **Step 10: Run the existing lint/typecheck as a second verification pass**

```bash
npm run lint --workspace=apps/site
```

Expected: same lint output as before the move (no new errors introduced by path changes).

- [ ] **Step 11: Commit**

```bash
git add -A
git commit -m "Restructure repo into monorepo: apps/site, apps/hq, packages/tokens skeleton"
```

**Manual Netlify steps (Marcos, not this session — no dashboard access here):**
1. In the Netlify dashboard for the existing site, change **Site settings → Build & deploy → Base directory** to `apps/site`.
2. Confirm **Build command** and **Publish directory** are still correct relative to that base (Next.js runtime plugin usually auto-detects; verify it didn't need an explicit `publish` path before).
3. Trigger a manual deploy from the updated `main` (or push this commit) and confirm the live site still serves correctly **before** relying on the automated deploy for anything else.
4. Do this Netlify dashboard change and the code push together — pushing the restructure commit without updating the base directory will break the next deploy.

---

### Task 2: Extract shared tokens into `packages/tokens`

**Files:**
- Create: `packages/tokens/package.json`
- Create: `packages/tokens/tokens.css` (Tailwind v4 CSS-first `@theme` block — the actual importable artifact)
- Create: `packages/tokens/README.md` (documents the `next/font` caveat from the audit — apps must call `next/font/google` themselves with matching variable names)
- Modify: `apps/site/src/app/globals.css` — replace the inline `@theme inline { ... }` block with `@import "@rvnw/tokens/tokens.css";`

**Interfaces:**
- Produces: `@rvnw/tokens` npm workspace package, importable from both `apps/site` and `apps/hq` as `@import "@rvnw/tokens/tokens.css";` inside each app's Tailwind entry CSS file.
- Consumes: color/font values currently hardcoded in `apps/site/src/app/globals.css`'s `@theme inline` block (source of truth for what's actually shipping) plus the spacing/radius scale from `Design Tokens.md` (not yet encoded anywhere as real tokens).

- [ ] **Step 1: Write the package manifest**

```json
{
  "name": "@rvnw/tokens",
  "version": "0.0.0",
  "private": true,
  "exports": {
    "./tokens.css": "./tokens.css"
  }
}
```

Write to `packages/tokens/package.json`.

- [ ] **Step 2: Write `tokens.css` from the live `@theme inline` block plus the spacing/radius scale**

```css
@theme {
  /* Color — from apps/site/src/app/globals.css (shipped values) */
  --color-hero: #ff5a1f;
  --color-hero-hover: #e64e16;
  --color-ink: #0a0a0a;
  --color-paper: #f7f5f0;
  --color-grid: #8c8c88;
  --color-signal: #ff2d2d;

  /* Font variable names — each consuming app must call next/font/google
     itself and bind these exact --font-* variable names; see README.md */
  --font-display: var(--font-public-sans), sans-serif;
  --font-body: var(--font-instrument-sans), sans-serif;
  --font-mono: var(--font-jetbrains-mono), monospace;

  /* Spacing scale — from Design Tokens.md, not previously encoded as
     Tailwind theme values anywhere */
  --spacing-4: 4px;
  --spacing-8: 8px;
  --spacing-12: 12px;
  --spacing-16: 16px;
  --spacing-24: 24px;
  --spacing-32: 32px;
  --spacing-48: 48px;
  --spacing-64: 64px;
  --spacing-96: 96px;
  --spacing-128: 128px;

  /* Radius — structural surfaces are sharp; buttons/tags override to
     pill-shape at the component level per Design Tokens.md */
  --radius-structural: 4px;
}
```

Write to `packages/tokens/tokens.css`.

- [ ] **Step 3: Write the README documenting the `next/font` caveat**

```markdown
# @rvnw/tokens

Shared design tokens (Tailwind v4 CSS-first `@theme`) for `apps/site` and `apps/hq`.

## Usage

In your app's global CSS entrypoint, after `@import "tailwindcss";`:

\`\`\`css
@import "@rvnw/tokens/tokens.css";
\`\`\`

## Fonts are NOT included in the CSS import

`next/font/google` requires a call site inside each Next.js app — it cannot
be re-exported from a shared CSS file. Each app must load the fonts itself
and bind them to the same CSS variable names this package expects:

\`\`\`ts
const publicSans = Public_Sans({ variable: "--font-public-sans", ... });
const instrumentSans = Instrument_Sans({ variable: "--font-instrument-sans", ... });
const jetbrainsMono = JetBrains_Mono({ variable: "--font-jetbrains-mono", ... });
\`\`\`

See `apps/site/src/app/layout.tsx` for the reference implementation.
```

Write to `packages/tokens/README.md`.

- [ ] **Step 4: Point `apps/site` at the package instead of its inline block**

Edit `apps/site/src/app/globals.css`: replace the `@theme inline { ... }` block (the 9 `--color-*`/`--font-*` lines) with:

```css
@import "@rvnw/tokens/tokens.css";
```

Keep everything else in `globals.css` (the `*`, `body`, `.nav`, etc. rules) unchanged.

- [ ] **Step 5: Add the workspace dependency**

Edit `apps/site/package.json` to add to `dependencies`:

```json
"@rvnw/tokens": "*"
```

Run `npm install` from repo root so the workspace symlink is created.

- [ ] **Step 6: Rebuild `apps/site` and visually confirm no token drift**

```bash
npm run build --workspace=apps/site
```

Expected: build succeeds. Then run `npm run dev --workspace=apps/site` and spot-check the homepage in a browser (or `curl` the rendered HTML for the hero orange hex `#ff5a1f` appearing in a compiled `<style>` tag) to confirm colors/fonts render identically to before the extraction — this is a visual-regression risk since it's a live site.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "Extract shared design tokens into packages/tokens"
```

---

### Task 3: Scaffold `apps/hq`

**Files:**
- Create: `apps/hq/package.json`, `apps/hq/next.config.ts`, `apps/hq/tsconfig.json`, `apps/hq/postcss.config.mjs`, `apps/hq/src/app/layout.tsx`, `apps/hq/src/app/page.tsx`, `apps/hq/src/app/globals.css`

**Interfaces:**
- Consumes: `@rvnw/tokens` package from Task 2 (`@import "@rvnw/tokens/tokens.css";` in `apps/hq/src/app/globals.css`).
- Produces: a running Next.js App Router + TypeScript + Tailwind app at `apps/hq`, with no Supabase wiring yet (that's Task 4/5) — this task's only job is "the shell exists, builds, and visibly uses the shared tokens."

- [ ] **Step 1: Scaffold with `create-next-app` into the existing empty dir**

Before running this, re-read `node_modules/next/dist/docs/` (resolved from `apps/site`, since that's the only place `next` is currently installed pre-Task-3) for any App Router / TypeScript / Tailwind scaffolding changes in this Next.js version, per `AGENTS.md`'s standing instruction — this Next.js build may differ from training-data defaults.

```bash
cd apps/hq
npx create-next-app@16.3.1 . --typescript --tailwind --app --no-src-dir --import-alias "@/*" --eslint
cd ../..
```

If `create-next-app` refuses to scaffold into a non-empty directory because of the `.gitkeep`, remove `.gitkeep` first (`rm apps/hq/.gitkeep`) — it's only a placeholder to keep git tracking the empty dir pre-Task-3.

Note: this plan uses `--no-src-dir` for `apps/hq` (files directly under `apps/hq/app`) rather than matching `apps/site`'s `src/` layout, since `create-next-app`'s current default for this Next.js version should be followed rather than fought — confirm against the docs in `node_modules/next/dist/docs/` during Step 1 and adjust this step if the docs say otherwise.

- [ ] **Step 2: Wire the shared tokens into `apps/hq`'s global CSS**

Edit `apps/hq/app/globals.css` (or `apps/hq/src/app/globals.css` if the docs check in Step 1 led you to keep a `src/` layout): add `@import "@rvnw/tokens/tokens.css";` after the Tailwind import, matching the pattern established in Task 2.

- [ ] **Step 3: Add the workspace dependency**

Edit `apps/hq/package.json` to add to `dependencies`: `"@rvnw/tokens": "*"`, then `npm install` from repo root.

- [ ] **Step 4: Replace the default scaffold page with a minimal placeholder that visibly uses a token**

Edit `apps/hq/app/page.tsx` (or equivalent path) to render something simple using a token class, e.g. a heading with `className="text-[color:var(--color-hero)]"` or a Tailwind utility that resolves to the token — enough to visually confirm the import chain works, not a real UI (Phase 1 builds real UI).

- [ ] **Step 5: Build and run locally**

```bash
npm run build --workspace=apps/hq
npm run dev --workspace=apps/hq
```

Expected: build succeeds, `next dev` starts, and loading the page in a browser shows the hero-orange token color applied — proof the import is live, not copy-pasted.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "Scaffold apps/hq: Next.js App Router + TypeScript + Tailwind, consuming @rvnw/tokens"
```

---

### Task 4: Supabase project + migration 001

**Files:**
- Create: `apps/hq/supabase/config.toml` (via `supabase init`)
- Create: `apps/hq/supabase/migrations/001_initial_schema.sql`

**Interfaces:**
- Produces: a `supabase/migrations/001_initial_schema.sql` file containing every table from roadmap §5 with RLS enabled on all of them, applying cleanly to a **local** Supabase Postgres instance via `supabase db reset`.
- Explicitly does NOT push to any remote/hosted Supabase project this session — that requires Marcos's explicit approval per the global constraint.

- [ ] **Step 1: Ask Marcos whether a Supabase project already exists or needs creating**

This plan cannot create a hosted Supabase project without an account/org decision from Marcos (which org, which region, project name/billing). Treat "create the hosted project" as a manual step Marcos does via the Supabase dashboard or CLI (`supabase projects create`) himself, or explicitly authorizes this session to run — do not assume. Local development does not require the hosted project to exist yet.

- [ ] **Step 2: Initialize the local Supabase CLI project**

```bash
cd apps/hq
supabase init
```

Expected: creates `apps/hq/supabase/` with `config.toml`.

- [ ] **Step 3: Start local Supabase (Docker-backed)**

```bash
supabase start
```

Expected: local Postgres, Auth, Storage, Studio all start; CLI prints local `anon` key, `service_role` key, and DB URL. These are local-only keys — fine to use in `apps/hq/.env.local` (gitignored), never commit them.

- [ ] **Step 4: Write migration 001 with every §5 table and RLS enabled on all of them**

Write `apps/hq/supabase/migrations/001_initial_schema.sql` containing, in dependency order: `clients`, `contacts`, `proposals`, `proposal_line_items`, `projects`, `project_milestones`, `project_scope_items`, `files`, `deliverables`, `invoices`, `invoice_line_items`, `payments`, `portal_users`, `requests`, `messages`, `updates`, `tasks`, `subtasks`, `task_comments`, `labels`, `task_labels`, `events` — exact columns per roadmap §5, status enums per roadmap §5's "Status enums" table (use Postgres `CHECK` constraints or native `enum` types — pick native `enum` types for the fixed status lists since none of them need runtime extension), `tasks.position` as `numeric` not integer (explicit roadmap requirement), `payments` append-only (no `updated_at`, no `UPDATE`/`DELETE` grants — enforce via RLS policy that permits only `INSERT`/`SELECT`), `events` append-only the same way.

For every table, immediately follow its `CREATE TABLE` with:

```sql
ALTER TABLE <table> ENABLE ROW LEVEL SECURITY;
```

Since Phase 0 has no application-role model yet (admin auth is single-user, portal auth doesn't ship until Phase 5), every table's *only* policy in this migration is a `service_role`-only or authenticated-admin-only policy — no anon policies at all in Phase 0, since no anon-facing feature (public proposal/invoice pages) exists yet. This keeps Phase 0's migration trivially auditable: zero anon-accessible policies to justify, by design, until Phase 2/4 add public pages. Write the policies as:

```sql
CREATE POLICY "admin_full_access" ON <table>
  FOR ALL
  TO authenticated
  USING (auth.uid() = (SELECT id FROM admin_users LIMIT 1))
  WITH CHECK (auth.uid() = (SELECT id FROM admin_users LIMIT 1));
```

(Exact single-admin auth mechanism finalized in Task 5 — if Task 5's chosen approach differs from an `admin_users` table, come back and adjust this policy shape before considering Task 4 done. Flag this dependency explicitly when executing: Task 4 and Task 5 are sequenced but tightly coupled on this one point.)

- [ ] **Step 5: Apply the migration locally**

```bash
supabase db reset
```

Expected: local DB rebuilds from scratch and applies `001_initial_schema.sql` cleanly with no errors.

- [ ] **Step 6: Verify RLS is enabled on every table — query output, not assertion**

```bash
supabase db execute --local "SELECT relname, relrowsecurity FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind = 'r' ORDER BY relname;"
```

Expected output: every row shows `relrowsecurity = t`. Save this output verbatim to show Marcos — this is one of the roadmap's explicit "show me the query output, don't assert it" requirements.

- [ ] **Step 7: Demonstrate an unauthenticated client cannot read a table — actual failing query**

```bash
curl -s "http://127.0.0.1:54321/rest/v1/clients" -H "apikey: <local anon key>" -H "Authorization: Bearer <local anon key>"
```

Expected: empty result set or a permission-denied response (not the actual row data) — because no anon policy exists on any table in this migration. Save this output too.

- [ ] **Step 8: Commit**

```bash
git add apps/hq/supabase
git commit -m "Add Supabase migration 001: full schema from roadmap §5, RLS enabled on every table"
```

**Do NOT run `supabase link` or `supabase db push` against a remote project in this task or session** without Marcos explicitly asking for it — this is the exact THI mistake the roadmap calls out.

---

### Task 5: Admin auth (single user)

**Files:**
- Create: `apps/hq/src/lib/supabase/server.ts`, `apps/hq/src/lib/supabase/client.ts` (or app's chosen path convention from Task 3)
- Create: `apps/hq/src/app/login/page.tsx`
- Create: `apps/hq/src/app/(protected)/layout.tsx` or equivalent server-side gate
- Modify: `apps/hq/supabase/migrations/001_initial_schema.sql` if Task 4's policy shape needs reconciling with the actual auth mechanism chosen here (see Task 4 Step 4 note)

**Interfaces:**
- Produces: a login page using Supabase Auth (email/password or magic link — pick one and document the choice; single user means no signup flow needed, the one admin account is created directly via Supabase Studio or CLI, not a public signup form), a server-side session check performed via a Supabase server client reading cookies **inside the route handler / server component itself**, not via Netlify Edge middleware (ADR-03 constraint — ties into the Global Constraint "RLS is the authorization boundary, not middleware").

- [ ] **Step 1: Create the one admin user in local Supabase**

```bash
supabase auth admin create-user --local --email marcos@rvnwstudios.com --password "<local-dev-only-password>"
```

(Local-only credential — never a real production password committed anywhere. Marcos sets the real production password himself when the hosted project exists.)

- [ ] **Step 2: Write the Supabase server/client helpers**

Write `apps/hq/src/lib/supabase/server.ts` using `@supabase/ssr`'s `createServerClient`, reading/writing cookies via Next.js's `cookies()` API inside Server Components/Route Handlers only.

Write `apps/hq/src/lib/supabase/client.ts` using `@supabase/ssr`'s `createBrowserClient` for the login form's client-side submit.

(This introduces `@supabase/ssr` and `@supabase/supabase-js` as new dependencies — these are within the stated stack baseline (Next.js/TS/Tailwind/**Supabase**), so no separate flag-and-ask needed per the Global Constraint, but note it explicitly when reporting back.)

- [ ] **Step 3: Write the login page and server action**

Build `apps/hq/src/app/login/page.tsx` with a form posting to a server action that calls `supabase.auth.signInWithPassword(...)` using the browser client, then redirects to a protected route on success.

- [ ] **Step 4: Write the protected-route gate as a server-side check, not middleware**

In the layout or page for a protected route (e.g. `apps/hq/src/app/(protected)/layout.tsx`), call the **server** Supabase client's `auth.getUser()` directly in the Server Component and `redirect("/login")` if there's no session — this is the check that must not rely on Edge middleware per ADR-03. Do not add a `middleware.ts` auth gate as the only line of defense (fine to add one later purely as a UX fast-path, but the server-side check in the route itself is mandatory and non-negotiable per the roadmap).

- [ ] **Step 5: Write a logout server action**

Server action calling `supabase.auth.signOut()`, redirecting to `/login`.

- [ ] **Step 6: Verify locally — log in, hit protected route, log out**

Run `npm run dev --workspace=apps/hq`, manually: visit `/login`, sign in with the local admin credentials, confirm the protected route renders, confirm visiting the protected route in an incognito/no-cookie context redirects to `/login`, sign out, confirm the protected route redirects again post-logout. This is a manual browser check — report it explicitly as "manually verified in local dev" rather than claiming automated coverage unless you also write a test.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "Add single-user admin auth via Supabase Auth, server-side session gate"
```

---

### Task 6: `events` table + write helper

**Files:**
- Create: `apps/hq/src/lib/events.ts`
- Modify: nothing in migration 001 (the `events` table is already included per Task 4 — this task is the write-helper function only)

**Interfaces:**
- Produces: `logEvent(input: { actor: string; verb: string; entityType: string; entityId: string; projectId?: string; clientId?: string; visibleToClient: boolean }): Promise<void>` — the one function every server action calls, per roadmap §5's explicit requirement ("Write to it from every server action that mutates state").
- Consumes: the server-side Supabase client from Task 5 (`apps/hq/src/lib/supabase/server.ts`), used with the service-role or authenticated-admin session (never anon) to insert into `events`.

- [ ] **Step 1: Write the helper**

```typescript
// apps/hq/src/lib/events.ts
import { createServerClient } from "@/lib/supabase/server";

type LogEventInput = {
  actor: string;
  verb: string;
  entityType: string;
  entityId: string;
  projectId?: string;
  clientId?: string;
  visibleToClient: boolean;
};

export async function logEvent(input: LogEventInput): Promise<void> {
  const supabase = await createServerClient();
  const { error } = await supabase.from("events").insert({
    actor: input.actor,
    verb: input.verb,
    entity_type: input.entityType,
    entity_id: input.entityId,
    project_id: input.projectId ?? null,
    client_id: input.clientId ?? null,
    visible_to_client: input.visibleToClient,
  });
  if (error) {
    throw new Error(`logEvent failed: ${error.message}`);
  }
}
```

Adjust the exact import path to match whichever server-client factory function name Task 5 actually produced (keep the name consistent — this is the kind of drift the plan's self-review step exists to catch).

- [ ] **Step 2: Write a throwaway local verification script (not committed as a permanent script unless useful)**

```typescript
// run once locally via `npx tsx` or a temporary route handler, then discard
import { logEvent } from "@/lib/events";

await logEvent({
  actor: "test-admin",
  verb: "created",
  entityType: "client",
  entityId: "00000000-0000-0000-0000-000000000000",
  visibleToClient: false,
});
```

- [ ] **Step 3: Verify the row landed with the right columns — query output**

```bash
supabase db execute --local "SELECT actor, verb, entity_type, entity_id, visible_to_client FROM events ORDER BY created_at DESC LIMIT 1;"
```

Expected: one row matching the test call's values. This satisfies the roadmap's explicit Phase 0 verification requirement ("The events helper writes a row with actor, verb, entity, and client-visibility set").

Since this is verification data, not seeded fixture/demo data, delete the test row afterward so nothing resembling real activity lingers:

```bash
supabase db execute --local "DELETE FROM events WHERE actor = 'test-admin';"
```

- [ ] **Step 4: Commit**

```bash
git add apps/hq/src/lib/events.ts
git commit -m "Add events write helper for server-action activity logging"
```

---

### Task 7: Second Netlify site + `hq.rvnwstudios.com` DNS

**Files:**
- Create: `apps/hq/netlify.toml`

**Interfaces:**
- Produces: a `netlify.toml` inside `apps/hq` declaring its own base directory (`base = "apps/hq"` when read from repo root, or `base = "."` if the new Netlify site's base directory is set to `apps/hq` directly in the dashboard — match whichever convention Task 1 ended up using for `apps/site`, for consistency).

This entire task is externally-gated: creating a second Netlify site and pointing DNS at it both require dashboard/registrar access this session does not have. This plan's job is to leave the repo ready and hand Marcos an exact manual checklist.

- [ ] **Step 1: Write `apps/hq/netlify.toml`**

```toml
[build]
  base = "apps/hq"
  command = "npm run build"
  publish = ".next"

[build.environment]
  SECRETS_SCAN_OMIT_PATHS = ".netlify/.next/cache/**"
```

(Match whatever build/publish convention `apps/site`'s dashboard settings actually use once confirmed in Task 1 — Next.js's Netlify runtime plugin typically manages `publish` automatically, so this may end up simpler; verify against Task 1's manual Netlify confirmation before finalizing this file.)

- [ ] **Step 2: Commit the config**

```bash
git add apps/hq/netlify.toml
git commit -m "Add Netlify build config for apps/hq"
```

**Manual checklist for Marcos (cannot be done from this session):**
1. In Netlify, create a **new site** from the same GitHub repo (`rvnwstudios/rvnw-studios-site`), setting its base directory to `apps/hq`.
2. Add all required `apps/hq` environment variables to that new site (Supabase URL, anon key, service-role key — service-role marked server-only/never exposed to the client bundle).
3. In your DNS provider, add a `CNAME` (or Netlify's recommended record type) for `hq.rvnwstudios.com` pointing at the new Netlify site's default subdomain, then add `hq.rvnwstudios.com` as a custom domain on that Netlify site and let Netlify provision the certificate.
4. Confirm the new site deploys successfully and `hq.rvnwstudios.com` resolves, independently of the existing site's deploy — pushing a commit that only touches `apps/hq` should not trigger or affect the `apps/site` Netlify site, and vice versa.

---

### Task 8: RLS policy audit doc, committed

**Files:**
- Create: `apps/hq/docs/rls-audit.md`

**Interfaces:**
- Produces: a committed markdown doc listing every table, whether RLS is enabled (yes, for all, per Task 4), and — critically — every **anon-accessible** policy with a written justification. In Phase 0 this list should be empty (see Task 4 Step 4's reasoning: no anon policies ship until Phase 2/4 add public-facing pages), and the doc should say so explicitly rather than omitting the section.

- [ ] **Step 1: Write the audit doc**

```markdown
# RLS Policy Audit

Last updated: <date of last migration change>
Covers: `apps/hq/supabase/migrations/001_initial_schema.sql`

## Tables and RLS status

| Table | RLS enabled | Policies |
|---|---|---|
| clients | yes | admin_full_access (authenticated, admin only) |
| contacts | yes | admin_full_access (authenticated, admin only) |
| ... (one row per §5 table) | yes | ... |

## Anon-accessible policies

**None as of Phase 0.** No anon-facing feature exists yet — public proposal
pages (Phase 2) and public invoice pages (Phase 4) are the first features
that will require an anon-accessible policy. Every future anon policy must
be added to this table with a written justification before it ships,
matching the incident this doc exists to prevent:

> At THI, an anon RLS policy on `invoices` allowed anyone with the public
> anon key to read every invoice's `public_token` — the auth boundary for
> the entire payments system — plus saved card details. The policy scoped
> `SELECT` too broadly instead of to a single row matched by token.

| Table | Policy | Justification | Added |
|---|---|---|---|
| _(none yet)_ | | | |

## Review process

Before any anon-accessible policy is added to a migration, it is added to
this table in the same commit as the migration change, with a one-sentence
justification for exactly what unauthenticated access it grants and why
that's safe (e.g. "SELECT scoped to a single row matched by an
unguessable `public_token`, not the whole table").
```

Fill in the full table with all §5 tables from Task 4's actual migration.

- [ ] **Step 2: Cross-check the doc against the migration file**

For every `CREATE POLICY` statement in `apps/hq/supabase/migrations/001_initial_schema.sql`, confirm it has a corresponding row in the audit doc's first table, and confirm none of them grant to the `anon` role (Phase 0 should have zero). If any do, that's a Task 4 bug — go fix the migration, don't just document an anon policy that shouldn't exist yet.

- [ ] **Step 3: Commit**

```bash
git add apps/hq/docs/rls-audit.md
git commit -m "Add RLS policy audit doc"
```

---

## Phase 0 exit verification (run all of these before reporting Phase 0 done)

- [ ] `apps/site` builds and deploys from its new base directory; live marketing site unaffected — **automated build verified in Task 1 Step 8; actual deploy verification requires Marcos's manual Netlify dashboard step, list as open manual check.**
- [ ] `apps/hq` builds, runs locally, renders using tokens imported from `packages/tokens` — verified in Task 3 Step 5.
- [ ] Migration 001 applies cleanly to a fresh local database — verified in Task 4 Step 5 (`supabase db reset`).
- [ ] Every table has RLS enabled — query output captured in Task 4 Step 6, not asserted.
- [ ] An unauthenticated client cannot read any table it shouldn't — actual failing `curl` captured in Task 4 Step 7, not a claim.
- [ ] Admin auth works: log in, hit protected route, log out — **manually verified in local dev browser session in Task 5 Step 6; report as manual verification, not automated test coverage, unless a test was also written.**
- [ ] Events helper writes a row with actor, verb, entity, client-visibility set — query output captured in Task 6 Step 3.
- [ ] Second Netlify site + DNS — **not verifiable from this session at all; Task 7 produces only the manual checklist for Marcos.**

---

## Self-review notes (from writing this plan)

- **Spec coverage:** all 8 Phase 0 checklist items from roadmap §7 map 1:1 to Tasks 1–8. The roadmap's "Verification before you call Phase 0 done" list maps 1:1 to the "Phase 0 exit verification" section above.
- **Task 4/5 coupling flagged explicitly**, since the admin-auth policy shape in migration 001 depends on a mechanism (`admin_users` table vs. Supabase Auth's own `auth.users` with a hardcoded email check) that isn't decided until Task 5. Whoever executes Task 4 should treat the exact policy SQL as provisional and revisit it in Task 5 rather than treating Task 4 as fully closed before Task 5 lands.
- **Two tasks (7, and half of 1) end in a manual checklist, not automated completion** — this is a deliberate consequence of the environment having no Netlify/DNS access, not a plan gap. Flagged in both the task bodies and the exit verification section so it isn't reported as "done" by mistake.
