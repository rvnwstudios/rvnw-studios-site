# P0 Foundation Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the verified P0 defects from the Phase 00 audit on `feat/website-p0-foundation` without changing positioning, content model or deployment.

**Architecture:** Small, independent edits to the existing Next.js 16 app in `apps/site`: Next metadata routes for robots and sitemap, per-page canonical metadata, one JSON-LD block, `next.config.ts` headers, and targeted component edits. No new dependencies. The lead pipeline gets a design document only; its implementation waits for a mini-security review and Marcos's approval.

**Tech Stack:** Next.js 16.3.1 App Router, React 19.2, Tailwind 4, Framer Motion, Sanity (read-only), Netlify.

**Spec:** Phase 00 audit findings T1–T13 and F1–F4, F19 in Notion task "00 · Baseline audit & opportunity map"; Marcos's decisions of 2026-12-30 on the project page.

## Global Constraints

- No new dependencies, no push, no PR, no deploy, no Sanity or Notion writes. Report to Marcos before any PR.
- Copy follows `Copy Voice Guide.md`: direct, contractions, no banned vocabulary, no exclamation marks, no invented commitments (response times, prices, durations).
- Reuse tokens and patterns: `btn-hero` pill for primary actions; sharp structural surfaces; Public Sans 600 for headings; reduced motion respected.
- Read `node_modules/next/dist/docs` (repo root) before using any Next API; the project's AGENTS.md says this Next differs from training data.
- Read Impeccable `reference/craft-floor.md` before any UI edit; Task 3 also uses `emil-design-eng`.
- Tests: the repo has no test runner and adding one needs approval, so each task is verified with `next build` plus `curl` against `next start` on port 3100, and with browser checks for UI.

## Review Focus

- A canonical set in the root layout would mark every page as a duplicate of `/`; each page must emit its own path (Task 4 checks every route).
- `/start-a-project?vertical=…&utm_source=…` must canonicalize to the bare `/start-a-project` (Task 4).
- `?vertical=aesthetics-healthcare` arriving after the slug is removed must still render `/start-a-project` with HTTP 200 (Task 1).
- Hero CTAs must sit above the cookie banner in the first 390×844 viewport and be at least 44 px tall (Task 3).
- `#book-a-call` must land below the fixed nav, both with Lenis smooth scroll and with reduced motion (Task 3).

---

### Task 0: Branch

- [x] `git switch -c feat/website-p0-foundation` at `a90d358`; `git branch -f main origin/main`. Verified: main = origin/main = `225c1f3`; branch is 19 ahead.

### Task 1: Correct /for/* proof and hold aesthetics-healthcare

**Files:**
- Modify: `apps/site/src/lib/verticals.ts` (`VERTICAL_SLUGS`, roll-up map, `VERTICAL_PROJECT_SLUGS`)
- Delete: `apps/site/src/app/for/aesthetics-healthcare/page.tsx` (recoverable from history)

**Interfaces:** `VerticalSlug` becomes `"home-services" | "fitness-performance"`.

- [ ] Remove `"aesthetics-healthcare"` from `VERTICAL_SLUGS` and every record keyed by it; delete its page.
- [ ] Set `VERTICAL_PROJECT_SLUGS["home-services"] = ["staxx-extreme", "thread-house-ink", "push-play"]` and `VERTICAL_PROJECT_SLUGS["fitness-performance"] = ["hitters-quarters", "push-play"]`. Rationale: each card must match the page's problem (urgent calls, quoting, self-serve booking); MoneySmith and Carter's Essentials don't.
- [ ] Verify: `npx tsc --noEmit` exit 0; after build, `/for/home-services` HTML contains "Staxx Extreme" and not "MoneySmith"; `/for/aesthetics-healthcare` returns 404; `/start-a-project?vertical=aesthetics-healthcare` returns 200.
- [ ] Commit: `Correct vertical page proof and hold aesthetics-healthcare`

### Task 2: Remove the mock Client Portal sign-in

**Files:**
- Modify: `apps/site/src/components/Nav.tsx` (both Sign In links)
- Modify: `apps/site/src/app/login/page.tsx`
- Delete: `apps/site/src/components/login/LoginForm.tsx`

- [ ] Remove the desktop and mobile Sign In links from the nav.
- [ ] Replace the form on `/login` with a no-form notice: heading "The client portal isn't open yet."; body "Current clients can reach Marcos directly at hello@rvnwstudios.com." (mailto link); keep the "Start a project" line. Metadata: title "Client Portal — RVNW Studios", `robots: { index: false }`.
- [ ] Verify: `/` HTML has no `href="/login"`; `/login` has no `type="password"` and has `<meta name="robots" content="noindex"`.
- [ ] Commit: `Remove mock client portal sign-in`

### Task 3: Hero headline text and calls to action

**Files:**
- Modify: `apps/site/src/components/HeroSection.tsx`
- Modify: `apps/site/src/components/start-a-project/BookCallPanel.tsx` (anchor)

- [ ] H1: append a real space inside each word's `motion.span` except the final word, so `textContent` reads "Brand, Web, & Product. For Ambitious Brands." with no visual change (trailing spaces collapse inside each inline-block).
- [ ] Replace the bordered "Available for Select Projects" pill with two actions inside the existing `supporting` motion group: primary `CtaButton` "Start a Project" → `/start-a-project` using the `btn-hero` classes from `CtaSection`; secondary "Book a Call" → `/start-a-project#book-a-call`, outline pill (`border-[#2a2a28]`, hover `border-grid text-paper`). Both min-height 44 px, full-width stacked under `sm`, inline from `sm`. Keep availability as plain mono text with the dot, no border.
- [ ] BookCallPanel root: `id="book-a-call"` plus a scroll margin that clears the fixed nav.
- [ ] Verify: built `/` H1 text equals the sentence above; both links present; headless 390×844 and 1280×800 shots of local `/` show both CTAs above the fold and above the cookie banner; Chrome: Tab reaches both CTAs with a visible focus ring; `#book-a-call` lands below the nav.
- [ ] Commit: `Add hero calls to action and fix headline text`

### Task 4: Search foundation

**Files:**
- Create: `apps/site/src/app/robots.ts`, `apps/site/src/app/sitemap.ts`, `apps/site/src/components/JsonLd.tsx`
- Modify: `alternates.canonical` in `app/page.tsx`, `app/projects/page.tsx`, `app/projects/[slug]/page.tsx` (`generateMetadata`), `app/start-a-project/page.tsx`, `app/privacy-policy/page.tsx`, `app/terms-of-service/page.tsx`, both `app/for/*/page.tsx`

**Interfaces:** `JsonLd({ data }: { data: Record<string, unknown> })` renders `<script type="application/ld+json">` with `<` escaped as `<`.

- [ ] `robots.ts`: allow `/`; disallow `/api/` and `/login`; sitemap `https://rvnwstudios.com/sitemap.xml`.
- [ ] `sitemap.ts`: `/`, `/projects`, `/start-a-project`, `/privacy-policy`, `/terms-of-service`, plus `/projects/{slug}` from `getProjectSlugs()`. Exclude `/for/*` until Phase 01 settles the industry IA. No `lastModified` (no trustworthy dates).
- [ ] Canonical: each page sets its own path; root layout sets none.
- [ ] Home JSON-LD: `Organization` with name "RVNW Studios", url, logo `https://rvnwstudios.com/images/favicon.png`, email `hello@rvnwstudios.com`, sameAs Instagram and LinkedIn URLs from the footer. No address or service area until Marcos confirms location.
- [ ] Verify: `/robots.txt` and `/sitemap.xml` return 200; sitemap lists 8 case studies and no `/login` or `/for/`; each route's canonical equals its own path; `/start-a-project?vertical=home-services&utm_source=x` canonical is `https://rvnwstudios.com/start-a-project`; the JSON-LD parses with `json.loads`.
- [ ] Commit: `Add robots, sitemap, canonical URLs and organization data`

### Task 5: Security headers on every response

**Files:**
- Modify: `apps/site/next.config.ts`, `apps/site/netlify.toml`

- [ ] Add `headers()` for `/:path*` with the five values currently in `netlify.toml` (nosniff, `X-Frame-Options: SAMEORIGIN`, Referrer-Policy, Permissions-Policy, HSTS `max-age=63072000; includeSubDomains`); set `poweredByHeader: false`.
- [ ] Remove the `[[headers]]` block from `netlify.toml`, leaving a comment that points to `next.config.ts`, so a duplicated `X-Frame-Options` can't invalidate itself.
- [ ] Verify: `curl -sI` on `/`, `/projects` and `/start-a-project` under `next start` shows all five headers and no `x-powered-by`. Netlify behavior is confirmed on the deploy preview later.
- [ ] Commit: `Serve security headers from Next config on every route`

### Task 6: Lead pipeline hardening design (document only)

**Files:**
- Create: `docs/superpowers/specs/2026-12-30-lead-pipeline-hardening-design.md`

- [ ] Cover: durable intake (insert first with a delivery status), idempotency key from the form, per-IP and per-email rate limits, dedupe window, retry and alert when email or Notion sync fails, Notion Clients sync (Status = Prospect, Lead Source = Inbound, plus the five proposed properties), Cal.com booking capture, PII-safe logging, retention for `rejected_inquiries`, test plan, and the mini-security review gate. Mark it Draft for Marcos's review.
- [ ] Commit: `Add lead pipeline hardening design draft`

### Task 7: Verification

- [ ] `npx tsc --noEmit`, `npx eslint src` and `npx next build` all exit 0.
- [ ] Re-run every task's curl checks against one `next start` instance.
- [ ] Browser: headless shots of local `/`, `/start-a-project` and `/login` at 390, 768 and 1280; Chrome desktop keyboard pass on the nav and hero.
- [ ] Independent review of the branch diff against this plan by mini-qa.
- [ ] Update the Notion 00 task with commits and evidence; report to Marcos; stop before any PR.

## Needs Marcos (not in this plan)

- Push Play "Visit site" points to a staging URL and Rich In Spirit returns 402. Both are Sanity production content; fixing them means editing the live dataset, which needs Marcos's go-ahead or his own edit in Studio.
