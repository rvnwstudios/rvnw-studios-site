# Vertical Landing Pages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship three cold-outreach landing pages (`/for/aesthetics-healthcare`, `/for/home-services`, `/for/fitness-performance`) that reuse RVNW's existing design system and components, carry a vertical-specific narrative, and attribute inquiries back to their landing page without cookies or a new analytics vendor.

**Architecture:** Static Next.js App Router pages under `apps/site/src/app/for/<slug>/`, composed from new shared presentational components in `apps/site/src/components/verticals/`. Attribution rides entirely in the URL query string from landing page → `/start-a-project` → a new nullable columns on the existing `inquiries` Postgres table. CTA click tracking dispatches a `CustomEvent` with no listener yet attached.

**Tech Stack:** Next.js 16 (App Router, async `params`/`searchParams`), React 19, TypeScript, Tailwind v4 with `@rvnw/tokens`, Framer Motion 13, Zod, `@neondatabase/serverless` (raw SQL, no ORM), Resend + `@react-email/components`, Sanity via `next-sanity` (read-only, existing queries only).

**Spec:** `docs/superpowers/specs/2026-09-17-vertical-landing-pages-design.md`

## Global Constraints

- No homepage redesign. `src/app/page.tsx` and `VerticalsSection.tsx` are not touched.
- No new CMS/content system. All case-study content is fetched through the existing `getProjectBySlug`/`getProjectSlugs` in `src/lib/projects.ts` — no hardcoded case-study copy, images, or metrics anywhere in this plan.
- No fabricated case studies, metrics, or testimonials.
- No analytics platform, cookies, or persistent cross-session tracking. `src/lib/analytics.ts` dispatches a `CustomEvent` with no listener attached.
- No change to the existing `VERTICALS` enum shape in `src/lib/inquiry.ts` or to `VerticalsSection.tsx` homepage copy.
- Reuse `SectionHeader`, `CtaButton`, `src/lib/motion.ts` tokens, and `usePrefersReducedMotion` — no new design system, no new animation library.
- `CtaSection.tsx` gains only optional props with defaults matching its current hardcoded homepage copy — existing call sites (`src/app/page.tsx`, `src/app/projects/[slug]/page.tsx`) must render byte-for-byte unchanged.
- Every primary CTA element carries `data-event="cta_click"`, `data-cta-id`, `data-source-vertical`, `data-source-page` attributes and fires `trackEvent(...)` on click.
- Attribution columns on `inquiries` are nullable and additive; a plain `/start-a-project` visit with no query params must insert `null` for all seven new columns exactly as it does today for the existing ones.
- This repo has **no test framework** (`package.json` has no `test` script, no vitest/jest/playwright dependency) and no existing tests to extend. Verification in every task is: `npm run lint`, `npm run build` (which type-checks via `next build`), and a manual check described in the step — do not introduce a new test framework as part of this work.
- This is Next.js 16, not the version in training data — `params` and `searchParams` are `Promise`s on every page/layout that receives them (confirmed convention: `src/app/projects/[slug]/page.tsx`).

---

## File Structure

**New files:**
- `apps/site/src/lib/verticals.ts` — vertical slug type, project curation, inquiry-category rollup, attribution query helpers.
- `apps/site/src/lib/analytics.ts` — `trackEvent` + `CtaEventPayload`.
- `apps/site/scripts/db/003_add_inquiry_attribution.sql` — migration.
- `apps/site/src/components/verticals/JourneyFlow.tsx` — data-driven step diagram.
- `apps/site/src/components/verticals/RelevantWork.tsx` — resolves curated slugs into `ProjectCard`s.
- `apps/site/src/components/verticals/VerticalHero.tsx` — hero with instrumented primary CTA.
- `apps/site/src/components/verticals/ContentSection.tsx` — one shared building block used by `IndustryProblem`, `WhatChanges`, `VerticalCapabilities`, and `WhyRvnw` (see Task 9 for why these four collapse into one component + typed content, not four near-identical files).
- `apps/site/src/components/verticals/MidPageCta.tsx` — third instrumented CTA location (hero, mid-page, final), per the spec's "not just one button" instrumentation requirement.
- `apps/site/src/app/for/aesthetics-healthcare/page.tsx`
- `apps/site/src/app/for/home-services/page.tsx`
- `apps/site/src/app/for/fitness-performance/page.tsx`

**Modified files:**
- `apps/site/src/lib/inquiry.ts` — add optional attribution fields to `inquirySchema`.
- `apps/site/src/app/api/inquiry/route.ts` — extend the `insert` statement.
- `apps/site/src/emails/InternalNotificationEmail.tsx` — additive Source block.
- `apps/site/src/components/CtaSection.tsx` — optional `headline`/`supportingText`/`ctaHref`/`ctaId`/`sourceVertical`/`sourcePage` props.
- `apps/site/src/components/start-a-project/InquiryForm.tsx` — accept initial attribution values as props; include them in the submit payload; pre-select (but keep editable) the vertical dropdown.
- `apps/site/src/app/start-a-project/page.tsx` — read `searchParams`, parse attribution, pass into `InquiryForm`.

---

## Task 1: Vertical data layer (`src/lib/verticals.ts`)

**Files:**
- Create: `apps/site/src/lib/verticals.ts`
- Modify: none

**Interfaces:**
- Consumes: `VERTICALS` (readonly string tuple) from `@/lib/inquiry`.
- Produces: `VERTICAL_SLUGS`, `VerticalSlug` type, `VERTICAL_TO_INQUIRY_CATEGORY`, `VERTICAL_PROJECT_SLUGS`, `Attribution` type, `buildAttributionQuery(vertical: VerticalSlug, sourcePage: string, incomingParams: URLSearchParams): string`, `parseAttribution(searchParams: Record<string, string | string[] | undefined>): Attribution` — every later task that touches attribution imports from here.

- [ ] **Step 1: Write `src/lib/verticals.ts`**

```ts
import { VERTICALS } from "@/lib/inquiry";

export const VERTICAL_SLUGS = [
  "aesthetics-healthcare",
  "home-services",
  "fitness-performance",
] as const;
export type VerticalSlug = (typeof VERTICAL_SLUGS)[number];

export function isVerticalSlug(value: string): value is VerticalSlug {
  return (VERTICAL_SLUGS as readonly string[]).includes(value);
}

/**
 * Rolls each landing-page vertical up to the existing, unmodified
 * inquiry-form VERTICALS enum, for dropdown pre-selection only. The
 * homepage taxonomy and this enum are not restructured — this is a
 * read-only lookup layered on top of both.
 */
export const VERTICAL_TO_INQUIRY_CATEGORY: Record<VerticalSlug, (typeof VERTICALS)[number]> = {
  "aesthetics-healthcare": "DTC",
  "home-services": "Service-based",
  "fitness-performance": "Sports & Fitness",
};

/**
 * Curated existing Sanity case-study slugs per vertical. First entry is the
 * lead/featured card. Confirmed live in the production Sanity dataset
 * (carters-essentials, staxx-extreme, thread-house-ink, moneysmith,
 * push-play, hitters-quarters) during spec review — resolved at render
 * time via getProjectBySlug, never duplicated here as content.
 */
export const VERTICAL_PROJECT_SLUGS: Record<VerticalSlug, string[]> = {
  "aesthetics-healthcare": ["carters-essentials", "thread-house-ink", "moneysmith"],
  "home-services": ["moneysmith", "thread-house-ink", "push-play"],
  "fitness-performance": ["hitters-quarters", "push-play", "staxx-extreme"],
};

const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;
type UtmKey = (typeof UTM_KEYS)[number];

export interface Attribution {
  sourceVertical: VerticalSlug | null;
  sourcePage: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
  utmTerm: string | null;
}

export const EMPTY_ATTRIBUTION: Attribution = {
  sourceVertical: null,
  sourcePage: null,
  utmSource: null,
  utmMedium: null,
  utmCampaign: null,
  utmContent: null,
  utmTerm: null,
};

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Reads a Next.js `searchParams` object (already-awaited, per the async
 * searchParams convention this Next version uses) into a normalized
 * Attribution record. Only populates a field when the corresponding param
 * was actually present — never defaults or backfills a value.
 */
export function parseAttribution(
  searchParams: Record<string, string | string[] | undefined>,
): Attribution {
  const vertical = first(searchParams.vertical);
  const sourcePage = first(searchParams.source_page);

  const attribution: Attribution = { ...EMPTY_ATTRIBUTION };
  if (vertical && isVerticalSlug(vertical)) attribution.sourceVertical = vertical;
  if (sourcePage) attribution.sourcePage = sourcePage;

  for (const key of UTM_KEYS) {
    const value = first(searchParams[key]);
    if (value) {
      const camelKey = ("utm" + key.slice(4, 5).toUpperCase() + key.slice(5)) as
        | "utmSource"
        | "utmMedium"
        | "utmCampaign"
        | "utmContent"
        | "utmTerm";
      attribution[camelKey] = value;
    }
  }

  return attribution;
}

/**
 * Builds the query string a vertical landing page's CTAs append when
 * linking into /start-a-project: the landing page's own vertical/source,
 * plus any utm_* params that were present on the incoming request (so a
 * cold-email or paid-campaign UTM survives the hop into the inquiry flow).
 * No UTM params are invented for a visitor who arrived without any.
 */
export function buildAttributionQuery(
  vertical: VerticalSlug,
  sourcePage: string,
  incomingParams: Record<string, string | string[] | undefined>,
): string {
  const params = new URLSearchParams();
  params.set("vertical", vertical);
  params.set("source_page", sourcePage);

  for (const key of UTM_KEYS) {
    const value = first(incomingParams[key]);
    if (value) params.set(key, value);
  }

  return params.toString();
}
```

- [ ] **Step 2: Type-check**

Run: `npm run lint && npm run build` (from `apps/site/`)
Expected: no new errors. (`build` will still succeed even though nothing imports this file yet — an unused exported module is not a TypeScript error.)

- [ ] **Step 3: Commit**

```bash
git add apps/site/src/lib/verticals.ts
git commit -m "$(cat <<'EOF'
Add vertical data layer for landing-page attribution and curation

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 2: DB migration + inquiry schema attribution fields

**Files:**
- Create: `apps/site/scripts/db/003_add_inquiry_attribution.sql`
- Modify: `apps/site/src/lib/inquiry.ts`

**Interfaces:**
- Consumes: nothing new.
- Produces: `inquirySchema` now parses optional `sourceVertical`, `sourcePage`, `utmSource`, `utmMedium`, `utmCampaign`, `utmContent`, `utmTerm` — Task 3 (API route) and Task 7 (InquiryForm) depend on these exact field names.

- [ ] **Step 1: Write the migration**

```sql
alter table inquiries
  add column if not exists source_vertical text,
  add column if not exists source_page text,
  add column if not exists utm_source text,
  add column if not exists utm_medium text,
  add column if not exists utm_campaign text,
  add column if not exists utm_content text,
  add column if not exists utm_term text;
```

Save as `apps/site/scripts/db/003_add_inquiry_attribution.sql`, matching the numbering/style of `001_create_inquiries.sql` and `002_create_rejected_inquiries.sql`.

- [ ] **Step 2: Apply the migration**

This repo has no migration runner (`001`/`002` were applied by hand against Neon). Run it yourself against the project's Neon database via `psql "$DATABASE_URL" -f apps/site/scripts/db/003_add_inquiry_attribution.sql`, or ask the user to run it — do not skip this step, later tasks assume the columns exist. Flag clearly in your task report whether you ran it or the user needs to.

- [ ] **Step 3: Extend `inquirySchema` in `src/lib/inquiry.ts`**

Add directly below the existing `timeline` field (line 75), before the closing `});`:

```ts
  sourceVertical: z.string().trim().max(64).optional().or(z.literal("")),
  sourcePage: z.string().trim().max(200).optional().or(z.literal("")),
  utmSource: z.string().trim().max(200).optional().or(z.literal("")),
  utmMedium: z.string().trim().max(200).optional().or(z.literal("")),
  utmCampaign: z.string().trim().max(200).optional().or(z.literal("")),
  utmContent: z.string().trim().max(200).optional().or(z.literal("")),
  utmTerm: z.string().trim().max(200).optional().or(z.literal("")),
```

`REQUIRED_FIELDS` (line 80) is unchanged — these stay fully optional.

- [ ] **Step 4: Type-check**

Run: `npm run lint && npm run build`
Expected: no new errors.

- [ ] **Step 5: Commit**

```bash
git add apps/site/scripts/db/003_add_inquiry_attribution.sql apps/site/src/lib/inquiry.ts
git commit -m "$(cat <<'EOF'
Add nullable lead-attribution columns and schema fields

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 3: Persist attribution on submit + notification email Source block

**Files:**
- Modify: `apps/site/src/app/api/inquiry/route.ts:154-158` (the insert statement)
- Modify: `apps/site/src/emails/InternalNotificationEmail.tsx`

**Interfaces:**
- Consumes: `data.sourceVertical`/`sourcePage`/`utmSource`/`utmMedium`/`utmCampaign`/`utmContent`/`utmTerm` from `parsed.data` (Task 2's schema fields).
- Produces: `inquiries` rows now carry attribution; `InternalNotificationEmail` renders a Source block.

- [ ] **Step 1: Extend the insert statement**

Replace lines 154-158 of `src/app/api/inquiry/route.ts`:

```ts
  try {
    await sql`
      insert into inquiries (
        name, email, phone, company, project_details, vertical, disciplines, budget, timeline,
        source_vertical, source_page, utm_source, utm_medium, utm_campaign, utm_content, utm_term
      )
      values (
        ${data.name}, ${data.email}, ${data.phone || null}, ${data.company || null}, ${data.projectDetails}, ${data.vertical || null}, ${data.disciplines}, ${data.budget || null}, ${data.timeline || null},
        ${data.sourceVertical || null}, ${data.sourcePage || null}, ${data.utmSource || null}, ${data.utmMedium || null}, ${data.utmCampaign || null}, ${data.utmContent || null}, ${data.utmTerm || null}
      )
    `;
  } catch (err) {
    console.error("Failed to log inquiry to database", err);
  }
```

- [ ] **Step 2: Add a Source block to the internal email**

In `src/emails/InternalNotificationEmail.tsx`, destructure the new props (add to the function signature after `timeline`):

```tsx
export default function InternalNotificationEmail({
  name,
  email,
  projectDetails,
  company,
  phone,
  vertical,
  disciplines = [],
  budget,
  timeline,
  sourceVertical,
  sourcePage,
  utmSource,
  utmMedium,
  utmCampaign,
  utmContent,
  utmTerm,
  submittedAt,
  phoneSuspicious,
}: Props) {
```

Insert a new `Section` right after the closing `</Section>` that wraps the existing `Field` block (after line 119, before the "REPLY TO" button `Section`) — only rendered when there's something to show:

```tsx
          {(sourceVertical || sourcePage || utmSource || utmMedium || utmCampaign || utmContent || utmTerm) && (
            <Section style={{ padding: "16px 40px 0" }}>
              <Section style={{ backgroundColor: "#141414", border: "1px solid #2A2A2A", borderRadius: "12px", padding: "20px 24px" }}>
                <Field label="Source" value={sourceVertical ?? ""} />
                <Field label="Page" value={sourcePage ?? ""} />
                <Field label="UTM Source" value={utmSource ?? ""} />
                <Field label="UTM Medium" value={utmMedium ?? ""} />
                <Field label="UTM Campaign" value={utmCampaign ?? ""} />
                <Field label="UTM Content" value={utmContent ?? ""} />
                <Field label="UTM Term" value={utmTerm ?? ""} />
              </Section>
            </Section>
          )}
```

`Field` (line 15-31) already returns `null` for a falsy `value`, so any UTM field that wasn't present renders nothing — no empty rows, matching the spec's requirement. The outer `&&` guard means the whole Source block disappears for a plain `/start-a-project` submission with no attribution at all.

- [ ] **Step 3: Type-check**

Run: `npm run lint && npm run build`
Expected: no new errors. (`InternalNotificationEmail`'s `Props` type is `InquiryInput & {...}` — Task 2's schema additions flow through automatically since `Props extends InquiryInput`.)

- [ ] **Step 4: Commit**

```bash
git add apps/site/src/app/api/inquiry/route.ts apps/site/src/emails/InternalNotificationEmail.tsx
git commit -m "$(cat <<'EOF'
Persist inquiry attribution and surface it in the notification email

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 4: `src/lib/analytics.ts`

**Files:**
- Create: `apps/site/src/lib/analytics.ts`

**Interfaces:**
- Consumes: `VerticalSlug` from `@/lib/verticals`.
- Produces: `trackEvent(payload: CtaEventPayload): void`, `CtaEventPayload` type — every CTA-bearing component from Task 5 onward imports this.

- [ ] **Step 1: Write `src/lib/analytics.ts`**

```ts
import type { VerticalSlug } from "@/lib/verticals";

/**
 * Dispatched as a `rvnw:analytics` CustomEvent — nothing listens for it yet.
 * A future analytics adapter attaches by listening for that event name
 * without touching any component that calls trackEvent. No vendor SDK,
 * cookie, or persistent storage is introduced here.
 */
export interface CtaEventPayload {
  event: "cta_click";
  cta_id: string;
  cta_label: string;
  source_vertical: VerticalSlug;
  source_page: string;
  destination: string;
}

export function trackEvent(payload: CtaEventPayload) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("rvnw:analytics", { detail: payload }));
}
```

- [ ] **Step 2: Type-check**

Run: `npm run lint && npm run build`
Expected: no new errors.

- [ ] **Step 3: Commit**

```bash
git add apps/site/src/lib/analytics.ts
git commit -m "$(cat <<'EOF'
Add dependency-free CTA click event dispatch

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 5: Extend `CtaSection` with optional props

**Files:**
- Modify: `apps/site/src/components/CtaSection.tsx`

**Interfaces:**
- Consumes: `trackEvent` from `@/lib/analytics` (Task 4), `VerticalSlug` from `@/lib/verticals` (Task 1).
- Produces: `CtaSection` now accepts optional `headline: ReactNode`, `supportingText: string`, `ctaHref: string`, `ctaId: string`, `sourceVertical: VerticalSlug | null`, `sourcePage: string | null` — Tasks 11-13 (the three vertical pages) pass these.

- [ ] **Step 1: Extend the component**

Replace the full file:

```tsx
"use client";

import type { ReactNode } from "react";
import { CtaButton } from "./motion/CtaButton";
import { trackEvent } from "@/lib/analytics";
import type { VerticalSlug } from "@/lib/verticals";

const disciplines = [
  "Strategy",
  "Creative & Design",
  "Dev/Engineering",
  "Advertising",
  "Digital Experience",
  "Growth & Retention",
];

export function CtaSection({
  eyebrow = "06 — Get started",
  headline = (
    <>
      Work Scoped to What
      <br />
      You Need. Priced the
      <br />
      Same Way.
    </>
  ),
  supportingText = "Tell us about your project. We'll scope it and price it from there.",
  ctaHref = "/start-a-project",
  ctaId = "final-cta",
  sourceVertical = null,
  sourcePage = null,
}: {
  eyebrow?: string;
  headline?: ReactNode;
  supportingText?: string;
  ctaHref?: string;
  ctaId?: string;
  sourceVertical?: VerticalSlug | null;
  sourcePage?: string | null;
}) {
  function handleClick() {
    if (!sourceVertical || !sourcePage) return;
    trackEvent({
      event: "cta_click",
      cta_id: ctaId,
      cta_label: "Start a Project",
      source_vertical: sourceVertical,
      source_page: sourcePage,
      destination: ctaHref,
    });
  }

  return (
    <section
      id="cta"
      className="flex flex-col bg-ink px-6 py-16 sm:px-8 sm:py-20 md:px-12 md:py-24 lg:min-h-screen lg:px-20 lg:py-20"
    >
      <div className="flex flex-col gap-2 border-b border-[#1c1c1c] pb-5 sm:flex-row-reverse sm:items-center sm:justify-between sm:gap-0 sm:pb-7">
        <span className="font-mono text-xs tracking-[0.15em] text-grid uppercase">
          {eyebrow}
        </span>
        <span className="font-mono text-[11px] tracking-[0.12em] text-grid uppercase">
          No tiers. Custom scope every time.
        </span>
      </div>

      <div className="flex flex-1 flex-col justify-center">
        <h2 className="max-w-[1200px] font-display text-[32px] leading-[1.05] font-semibold text-paper sm:text-[44px] sm:leading-[1] md:text-[56px] lg:text-[72px] lg:leading-[0.97] xl:text-[92px] 2xl:text-[116px]">
          {headline}
        </h2>
        <div className="mt-12 flex flex-col items-start gap-8 sm:mt-16 sm:flex-row sm:flex-wrap sm:items-center sm:gap-12">
          <CtaButton
            href={ctaHref}
            onClick={handleClick}
            data-event="cta_click"
            data-cta-id={ctaId}
            data-source-vertical={sourceVertical ?? undefined}
            data-source-page={sourcePage ?? undefined}
            className="btn-hero inline-block w-full rounded-full px-10 py-5 text-center font-mono text-base font-semibold tracking-[0.03em] text-ink sm:w-auto"
          >
            Start a Project
          </CtaButton>
          <p className="max-w-[380px] font-body text-lg leading-relaxed text-grid text-pretty">
            {supportingText}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-6 border-t border-[#1c1c1c] pt-8 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4 sm:pt-6">
        <span className="font-mono text-[11px] tracking-[0.12em] text-grid uppercase">
          hello@rvnwstudios.com
        </span>
        <div className="flex flex-wrap gap-x-4 gap-y-3 sm:gap-8">
          {disciplines.map((d) => (
            <span
              key={d}
              className="font-mono text-[10px] tracking-[0.12em] text-grid uppercase"
            >
              {d}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
```

Note: this adds `"use client"` (needed for the `onClick` handler) — `CtaSection` was previously a server component, but it received no server-only data (no async calls, no props needing server resolution), so this is safe. Its two existing call sites (`src/app/page.tsx`, `src/app/projects/[slug]/page.tsx`) render it with no attribution props, so `sourceVertical`/`sourcePage` stay `null` and `handleClick` becomes a no-op — matching current (no tracking) behavior exactly.

- [ ] **Step 2: Verify existing call sites are visually unchanged**

Run: `npm run dev` (from `apps/site/`), visit `/` and `/projects/<any-existing-slug>` in a browser, confirm the CTA section renders identically to before (same headline, same copy, same button). This is a manual check — there's no test suite to assert it automatically.

- [ ] **Step 3: Type-check**

Run: `npm run lint && npm run build`
Expected: no new errors.

- [ ] **Step 4: Commit**

```bash
git add apps/site/src/components/CtaSection.tsx
git commit -m "$(cat <<'EOF'
Extend CtaSection with optional copy/attribution props

Existing call sites render unchanged — all new props default to the
current hardcoded homepage copy and null attribution.

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 6: Wire attribution into `InquiryForm` and `/start-a-project`

**Files:**
- Modify: `apps/site/src/components/start-a-project/InquiryForm.tsx`
- Modify: `apps/site/src/app/start-a-project/page.tsx`

**Interfaces:**
- Consumes: `Attribution`, `parseAttribution`, `VERTICAL_TO_INQUIRY_CATEGORY` from `@/lib/verticals` (Task 1).
- Produces: `InquiryForm` now accepts `initialAttribution?: Attribution`; `/start-a-project` reads `searchParams` and passes it through.

- [ ] **Step 1: Accept attribution as a prop in `InquiryForm`**

In `src/components/start-a-project/InquiryForm.tsx`, add the import and prop:

```ts
import type { Attribution } from "@/lib/verticals";
import { VERTICAL_TO_INQUIRY_CATEGORY } from "@/lib/verticals";
```

Change the export signature (line 55) and initial state construction:

```tsx
export function InquiryForm({ initialAttribution }: { initialAttribution?: Attribution }) {
  const [values, setValues] = useState<FormState>(() => ({
    ...initialState,
    vertical: initialAttribution?.sourceVertical
      ? VERTICAL_TO_INQUIRY_CATEGORY[initialAttribution.sourceVertical]
      : "",
  }));
```

This pre-selects the dropdown but leaves it fully controlled by the existing `<select>` and `update("vertical", ...)` handler already in the file (lines 256-269) — no changes needed there, it stays user-editable.

- [ ] **Step 2: Include attribution in the submit payload**

Change the `fetch` body in `handleSubmit` (line 111):

```tsx
        body: JSON.stringify({
          ...values,
          company_website: honeypot,
          formLoadedAt,
          turnstileToken,
          sourceVertical: initialAttribution?.sourceVertical ?? "",
          sourcePage: initialAttribution?.sourcePage ?? "",
          utmSource: initialAttribution?.utmSource ?? "",
          utmMedium: initialAttribution?.utmMedium ?? "",
          utmCampaign: initialAttribution?.utmCampaign ?? "",
          utmContent: initialAttribution?.utmContent ?? "",
          utmTerm: initialAttribution?.utmTerm ?? "",
        }),
```

No new visible fields — this rides in the same JSON body as the existing hidden `company_website`/`formLoadedAt`/`turnstileToken` anti-bot fields.

- [ ] **Step 3: Read `searchParams` on the page and pass attribution down**

Replace `src/app/start-a-project/page.tsx`:

```tsx
import type { Metadata } from "next";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { InquiryForm } from "@/components/start-a-project/InquiryForm";
import { BookCallPanel } from "@/components/start-a-project/BookCallPanel";
import { ContactPanel } from "@/components/start-a-project/ContactPanel";
import { parseAttribution } from "@/lib/verticals";

export const metadata: Metadata = {
  title: "Start a Project — RVNW Studios",
  description: "Every project's scoped to what it actually needs — tell us about yours.",
};

export default async function StartAProjectPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const attribution = parseAttribution(await searchParams);

  return (
    <>
      <Nav />
      <main className="bg-ink px-6 pt-[104px] pb-20 sm:px-8 sm:pt-[128px] md:px-12 lg:px-20">
        <div className="mx-auto max-w-[1100px]">
          <div className="mb-12 max-w-[640px] sm:mb-16">
            <span className="mb-4 block font-mono text-xs tracking-[0.15em] text-grid uppercase">
              Start a Project
            </span>
            <h1 className="mb-4 font-display text-[clamp(32px,6vw,52px)] leading-[1.05] font-semibold text-paper">
              Every project&apos;s scoped to what it actually needs.
            </h1>
            <p className="font-body text-lg leading-relaxed text-grid text-pretty">
              Tell us about yours below, or grab time on the calendar — whichever gets you moving
              faster.
            </p>
          </div>

          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[2fr_1fr] lg:gap-8">
            <div className="border border-[#2A2A28] bg-[#111110] p-8 sm:p-10">
              <span className="mb-4 block font-mono text-xs tracking-[0.15em] text-grid uppercase">
                Path 01
              </span>
              <h2 className="mb-6 font-display text-2xl font-semibold text-paper sm:text-[28px]">
                Send an Inquiry
              </h2>
              <InquiryForm initialAttribution={attribution} />
            </div>

            <ContactPanel />
          </div>

          <div className="mt-6 lg:mt-8">
            <BookCallPanel />
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
```

This flips the page from a plain sync server component to an async one reading `searchParams` — the same convention already used in `src/app/projects/[slug]/page.tsx`.

- [ ] **Step 4: Manual verification**

Run `npm run dev`, visit `/start-a-project?vertical=home-services&source_page=/for/home-services&utm_source=test&utm_campaign=test`. Confirm the "Vertical" dropdown is pre-selected to "Service-based" and is still changeable. Submit the form (with real test data) and confirm no console errors. Then visit plain `/start-a-project` with no params and confirm the dropdown defaults to "Select one" exactly as before.

- [ ] **Step 5: Type-check**

Run: `npm run lint && npm run build`
Expected: no new errors.

- [ ] **Step 6: Commit**

```bash
git add apps/site/src/components/start-a-project/InquiryForm.tsx apps/site/src/app/start-a-project/page.tsx
git commit -m "$(cat <<'EOF'
Prefill inquiry form from landing-page attribution query params

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 7: `JourneyFlow` shared component

**Files:**
- Create: `apps/site/src/components/verticals/JourneyFlow.tsx`

**Interfaces:**
- Consumes: `SectionHeader`, `usePrefersReducedMotion`, `DURATION`/`EASE_OUT`/`STAGGER` from `@/lib/motion`.
- Produces: `JourneyFlow({ eyebrow, heading, steps }: { eyebrow: string; heading: ReactNode; steps: { label: string; detail?: string }[] })` — consumed by all three vertical pages (Tasks 11-13).

- [ ] **Step 1: Write the component**

```tsx
"use client";

import { motion, type Variants } from "framer-motion";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { DURATION, EASE_OUT, STAGGER } from "@/lib/motion";
import { SectionHeader } from "@/components/SectionHeader";
import type { ReactNode } from "react";

export interface JourneyStep {
  label: string;
  detail?: string;
}

export function JourneyFlow({
  eyebrow,
  heading,
  steps,
}: {
  eyebrow: string;
  heading: ReactNode;
  steps: JourneyStep[];
}) {
  const reducedMotion = usePrefersReducedMotion();

  const container: Variants = {
    hidden: {},
    visible: { transition: reducedMotion ? {} : { staggerChildren: STAGGER.verticals } },
  };

  const item: Variants = {
    hidden: reducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 },
    visible: {
      opacity: 1,
      y: 0,
      transition: reducedMotion ? { duration: 0 } : { duration: DURATION.reveal, ease: EASE_OUT },
    },
  };

  return (
    <section className="bg-ink px-6 py-16 sm:px-8 sm:py-24 md:px-12 lg:px-20 lg:py-32">
      <SectionHeader eyebrow={eyebrow} heading={heading} />
      <motion.ol
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.2 }}
        variants={container}
        className="mt-10 flex flex-col gap-0 lg:mt-16 lg:flex-row lg:flex-wrap lg:items-stretch lg:gap-0"
      >
        {steps.map((step, i) => (
          <motion.li
            key={step.label}
            variants={item}
            className="flex items-start gap-4 border-b border-[#1c1c1c] py-5 lg:flex-1 lg:basis-[220px] lg:flex-col lg:items-start lg:gap-3 lg:border-r lg:border-b-0 lg:px-6 lg:py-0 lg:last:border-r-0"
          >
            <span className="font-mono text-xs tracking-[0.15em] text-hero uppercase">
              {String(i + 1).padStart(2, "0")}
            </span>
            <div>
              <p className="font-display text-lg font-semibold text-paper">{step.label}</p>
              {step.detail && (
                <p className="mt-1 font-body text-sm leading-relaxed text-grid">{step.detail}</p>
              )}
            </div>
          </motion.li>
        ))}
      </motion.ol>
    </section>
  );
}
```

Layout: single vertical list on mobile/tablet (`flex-col`, each step full-width with a bottom border), horizontal row of steps on `lg+` (side borders instead, no wrapping-induced horizontal scroll since `flex-wrap` plus `basis-[220px]` lets rows wrap at very narrow desktop widths rather than overflow).

- [ ] **Step 2: Type-check**

Run: `npm run lint && npm run build`
Expected: no new errors (unused-export is fine, nothing consumes it yet).

- [ ] **Step 3: Commit**

```bash
git add apps/site/src/components/verticals/JourneyFlow.tsx
git commit -m "$(cat <<'EOF'
Add JourneyFlow shared component for vertical landing pages

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 8: `RelevantWork` shared component

**Files:**
- Create: `apps/site/src/components/verticals/RelevantWork.tsx`

**Interfaces:**
- Consumes: `getProjectBySlug` + `Project` type from `@/lib/projects`, `ProjectCard` from `@/components/projects/ProjectCard`, `SectionHeader`.
- Produces: `async function RelevantWork({ eyebrow, heading, slugs }: { eyebrow: string; heading: ReactNode; slugs: string[] })` (server component) — consumed by all three vertical pages.

- [ ] **Step 1: Write the component**

```tsx
import type { ReactNode } from "react";
import { getProjectBySlug } from "@/lib/projects";
import { ProjectCard } from "@/components/projects/ProjectCard";
import { SectionHeader } from "@/components/SectionHeader";

/**
 * Resolves a curated, ordered list of existing Sanity case-study slugs
 * (see src/lib/verticals.ts VERTICAL_PROJECT_SLUGS) into rendered
 * ProjectCards. Handles 2 or 3 resolved projects — no fixed-count layout
 * assumption. A slug that fails to resolve is dropped from the grid and
 * logged, rather than crashing the page, so a stale/renamed slug surfaces
 * in QA instead of taking a landing page down.
 */
export async function RelevantWork({
  eyebrow,
  heading,
  slugs,
}: {
  eyebrow: string;
  heading: ReactNode;
  slugs: string[];
}) {
  const resolved = await Promise.all(
    slugs.map(async (slug) => {
      const project = await getProjectBySlug(slug);
      if (!project) {
        console.warn(`RelevantWork: configured slug "${slug}" did not resolve to a project`);
      }
      return project;
    }),
  );
  const projects = resolved.filter((p): p is NonNullable<typeof p> => p !== undefined);

  if (projects.length === 0) return null;

  return (
    <section className="bg-ink px-6 py-16 sm:px-8 sm:py-24 md:px-12 lg:px-20 lg:py-32">
      <SectionHeader eyebrow={eyebrow} heading={heading} />
      <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:mt-16 lg:gap-8">
        {projects.map((project, i) => (
          <ProjectCard
            key={project._id}
            project={project}
            height={420}
            priority={i === 0}
            className={i === 0 && projects.length > 2 ? "sm:col-span-2" : undefined}
          />
        ))}
      </div>
    </section>
  );
}
```

The lead project (`slugs[0]`) gets `priority` (matches `ProjectCard`'s existing `priority` prop for above-the-fold LCP images) and, when there are 3 cards, spans both grid columns so it reads as the featured entry — with 2 cards the grid is just a plain even 2-up.

- [ ] **Step 2: Type-check**

Run: `npm run lint && npm run build`
Expected: no new errors.

- [ ] **Step 3: Commit**

```bash
git add apps/site/src/components/verticals/RelevantWork.tsx
git commit -m "$(cat <<'EOF'
Add RelevantWork component resolving curated Sanity case studies

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 9: `VerticalHero` and `ContentSection` shared components

**Files:**
- Create: `apps/site/src/components/verticals/VerticalHero.tsx`
- Create: `apps/site/src/components/verticals/ContentSection.tsx`

**Interfaces:**
- Consumes: `CtaButton`, `SectionHeader`, `trackEvent`/`CtaEventPayload` from `@/lib/analytics`, `VerticalSlug` from `@/lib/verticals`, `usePrefersReducedMotion`, `DURATION`/`EASE_OUT` from `@/lib/motion`.
- Produces: `VerticalHero(props)`, `ContentSection(props)` — consumed by all three vertical pages.

**Why one `ContentSection`, not four separate `IndustryProblem`/`WhatChanges`/`VerticalCapabilities`/`WhyRvnw` files:** all four are the spec's "`SectionHeader`-styled section with vertical-specific copy" pattern — same DOM shape (eyebrow/heading via `SectionHeader`, then either prose or a card grid), differing only in the content passed in. Four files that are structurally identical wrappers around the same primitive would be the "config object swapping labels" anti-pattern turned into four files instead of one. `ContentSection` takes a `body` slot (prose) or a `cards` slot (grid) so each page's four content sections still read as genuinely different copy, just through one component.

- [ ] **Step 1: Write `VerticalHero.tsx`**

```tsx
"use client";

import { motion } from "framer-motion";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { DURATION, EASE_OUT } from "@/lib/motion";
import { CtaButton } from "@/components/motion/CtaButton";
import { trackEvent } from "@/lib/analytics";
import type { VerticalSlug } from "@/lib/verticals";
import type { ReactNode } from "react";

export function VerticalHero({
  eyebrow,
  headline,
  supportingText,
  proofLine,
  ctaHref,
  sourceVertical,
  sourcePage,
}: {
  eyebrow: string;
  headline: ReactNode;
  supportingText: string;
  proofLine?: string;
  ctaHref: string;
  sourceVertical: VerticalSlug;
  sourcePage: string;
}) {
  const reducedMotion = usePrefersReducedMotion();

  function handleClick() {
    trackEvent({
      event: "cta_click",
      cta_id: "hero-cta",
      cta_label: "Start a Conversation",
      source_vertical: sourceVertical,
      source_page: sourcePage,
      destination: ctaHref,
    });
  }

  return (
    <section className="flex min-h-[90vh] flex-col justify-end bg-ink px-6 pt-[140px] pb-16 sm:px-8 sm:pt-[160px] sm:pb-20 md:px-12 lg:px-20 lg:pb-24">
      <motion.span
        initial={reducedMotion ? undefined : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: DURATION.base, ease: EASE_OUT }}
        className="mb-6 block font-mono text-xs tracking-[0.15em] text-hero uppercase"
      >
        {eyebrow}
      </motion.span>
      <motion.h1
        initial={reducedMotion ? undefined : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: DURATION.hero, ease: EASE_OUT }}
        className="max-w-[1100px] font-display text-[clamp(36px,8vw,88px)] leading-[1.02] font-semibold text-paper"
      >
        {headline}
      </motion.h1>
      <motion.p
        initial={reducedMotion ? undefined : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: DURATION.base, ease: EASE_OUT, delay: 0.15 }}
        className="mt-6 max-w-[640px] font-body text-lg leading-relaxed text-grid text-pretty sm:text-xl"
      >
        {supportingText}
      </motion.p>
      <motion.div
        initial={reducedMotion ? undefined : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: DURATION.base, ease: EASE_OUT, delay: 0.25 }}
        className="mt-10 flex flex-col items-start gap-6 sm:mt-12 sm:flex-row sm:items-center sm:gap-10"
      >
        <CtaButton
          href={ctaHref}
          onClick={handleClick}
          data-event="cta_click"
          data-cta-id="hero-cta"
          data-source-vertical={sourceVertical}
          data-source-page={sourcePage}
          className="btn-hero inline-block w-full rounded-full px-10 py-5 text-center font-mono text-base font-semibold tracking-[0.03em] text-ink sm:w-auto"
        >
          Start a Conversation
        </CtaButton>
        {proofLine && (
          <p className="font-mono text-[11px] tracking-[0.12em] text-grid uppercase">{proofLine}</p>
        )}
      </motion.div>
    </section>
  );
}
```

One `h1` per page lives here — every other section heading (via `SectionHeader`, used by `JourneyFlow`, `RelevantWork`, and `ContentSection`) is an `h2`, keeping heading hierarchy flat and correct.

- [ ] **Step 2: Write `ContentSection.tsx`**

```tsx
import type { ReactNode } from "react";
import { SectionHeader } from "@/components/SectionHeader";

export interface ContentCard {
  title: string;
  body: string;
}

export function ContentSection({
  eyebrow,
  heading,
  intro,
  cards,
}: {
  eyebrow: string;
  heading: ReactNode;
  /** Lead paragraph(s) under the header — used by IndustryProblem/WhyRvnw-style sections. */
  intro?: string;
  /** Card grid — used by WhatChanges/VerticalCapabilities-style sections. Omit for a prose-only section. */
  cards?: ContentCard[];
}) {
  return (
    <section className="bg-ink px-6 py-16 sm:px-8 sm:py-24 md:px-12 lg:px-20 lg:py-32">
      <SectionHeader eyebrow={eyebrow} heading={heading} />
      {intro && (
        <p className="mt-8 max-w-[720px] font-body text-lg leading-relaxed text-grid text-pretty lg:mt-12 lg:text-xl">
          {intro}
        </p>
      )}
      {cards && cards.length > 0 && (
        <div className="mt-10 grid grid-cols-1 gap-px bg-[#1c1c1c] sm:grid-cols-2 lg:mt-16 lg:grid-cols-4">
          {cards.map((card) => (
            <div key={card.title} className="flex flex-col gap-3 bg-ink p-6 lg:p-8">
              <h3 className="font-display text-lg font-semibold text-paper">{card.title}</h3>
              <p className="font-body text-sm leading-relaxed text-grid">{card.body}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
```

The `gap-px bg-[#1c1c1c]` + `bg-ink` cell trick draws 1px hairline dividers between cards without extra border classes — consistent with the site's existing `border-[#1c1c1c]` hairline color used throughout `CtaSection`/`VerticalsSection`.

- [ ] **Step 3: Type-check**

Run: `npm run lint && npm run build`
Expected: no new errors.

- [ ] **Step 4: Commit**

```bash
git add apps/site/src/components/verticals/VerticalHero.tsx apps/site/src/components/verticals/ContentSection.tsx
git commit -m "$(cat <<'EOF'
Add VerticalHero and ContentSection shared components

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 9b: `MidPageCta` shared component

The spec requires CTA instrumentation "across hero, mid-page/final CTA areas, and other primary conversion points — not just one button." `VerticalHero` (Task 9) and `CtaSection` (Task 5) cover hero and final. This adds the third, reusable instrumented CTA the three pages drop in mid-page (after `RelevantWork`).

**Files:**
- Create: `apps/site/src/components/verticals/MidPageCta.tsx`

**Interfaces:**
- Consumes: `CtaButton`, `trackEvent`/`CtaEventPayload`, `VerticalSlug`.
- Produces: `MidPageCta({ label, supportingText, ctaHref, sourceVertical, sourcePage })` — consumed by all three vertical pages, `cta_id` is always `"midpage-cta"`.

- [ ] **Step 1: Write the component**

```tsx
"use client";

import { CtaButton } from "@/components/motion/CtaButton";
import { trackEvent } from "@/lib/analytics";
import type { VerticalSlug } from "@/lib/verticals";

export function MidPageCta({
  label,
  supportingText,
  ctaHref,
  sourceVertical,
  sourcePage,
}: {
  label: string;
  supportingText: string;
  ctaHref: string;
  sourceVertical: VerticalSlug;
  sourcePage: string;
}) {
  function handleClick() {
    trackEvent({
      event: "cta_click",
      cta_id: "midpage-cta",
      cta_label: "Start a Conversation",
      source_vertical: sourceVertical,
      source_page: sourcePage,
      destination: ctaHref,
    });
  }

  return (
    <section className="border-y border-[#1c1c1c] bg-ink px-6 py-12 sm:px-8 md:px-12 lg:px-20">
      <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-[520px] font-display text-xl leading-snug font-semibold text-paper sm:text-2xl">
          {label}
        </p>
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-8">
          <CtaButton
            href={ctaHref}
            onClick={handleClick}
            data-event="cta_click"
            data-cta-id="midpage-cta"
            data-source-vertical={sourceVertical}
            data-source-page={sourcePage}
            className="btn-hero inline-block rounded-full px-8 py-4 text-center font-mono text-sm font-semibold tracking-[0.03em] text-ink"
          >
            Start a Conversation
          </CtaButton>
          <p className="max-w-[280px] font-body text-sm leading-relaxed text-grid">{supportingText}</p>
        </div>
      </div>
    </section>
  );
}
```

- [ ] **Step 2: Type-check**

Run: `npm run lint && npm run build`
Expected: no new errors.

- [ ] **Step 3: Commit**

```bash
git add apps/site/src/components/verticals/MidPageCta.tsx
git commit -m "$(cat <<'EOF'
Add MidPageCta shared component for mid-page conversion tracking

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 10: Aesthetics & Healthcare page

**Files:**
- Create: `apps/site/src/app/for/aesthetics-healthcare/page.tsx`

**Interfaces:**
- Consumes: `VerticalHero`, `ContentSection`, `JourneyFlow`, `RelevantWork` (Tasks 7-9), `MidPageCta` (Task 9b), `CtaSection` (Task 5), `Nav`, `Footer`, `VERTICAL_PROJECT_SLUGS` (Task 1).
- Produces: the `/for/aesthetics-healthcare` route.

- [ ] **Step 1: Write the page**

```tsx
import type { Metadata } from "next";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { VerticalHero } from "@/components/verticals/VerticalHero";
import { ContentSection } from "@/components/verticals/ContentSection";
import { JourneyFlow } from "@/components/verticals/JourneyFlow";
import { RelevantWork } from "@/components/verticals/RelevantWork";
import { MidPageCta } from "@/components/verticals/MidPageCta";
import { CtaSection } from "@/components/CtaSection";
import { VERTICAL_PROJECT_SLUGS } from "@/lib/verticals";

const SOURCE_VERTICAL = "aesthetics-healthcare" as const;
const SOURCE_PAGE = "/for/aesthetics-healthcare";
const CTA_HREF = `/start-a-project?vertical=${SOURCE_VERTICAL}&source_page=${encodeURIComponent(SOURCE_PAGE)}`;

export const metadata: Metadata = {
  title: "Aesthetics & Healthcare — RVNW Studios",
  description:
    "For multi-provider aesthetics and elective healthcare practices: turn treatment searches into booked consultations.",
  openGraph: {
    title: "Aesthetics & Healthcare — RVNW Studios",
    description:
      "For multi-provider aesthetics and elective healthcare practices: turn treatment searches into booked consultations.",
  },
  twitter: {
    title: "Aesthetics & Healthcare — RVNW Studios",
    description:
      "For multi-provider aesthetics and elective healthcare practices: turn treatment searches into booked consultations.",
  },
};

export default function AestheticsHealthcarePage() {
  return (
    <>
      <Nav />
      <main>
        <VerticalHero
          eyebrow="For Aesthetics & Healthcare Practices"
          headline="Turn Treatment Searches Into Booked Consultations."
          supportingText="Paid search, social, and referrals bring patients to the door. What happens between the click and the consultation is usually where the practice loses them."
          proofLine="Med spas · Cosmetic dermatology · Plastic surgery · Cosmetic dentistry · Wellness clinics"
          ctaHref={CTA_HREF}
          sourceVertical={SOURCE_VERTICAL}
          sourcePage={SOURCE_PAGE}
        />

        <ContentSection
          eyebrow="01 — The Problem"
          heading="The problem usually isn't traffic."
          intro="Aesthetics and elective healthcare practices invest heavily in paid search, paid social, SEO, content, referrals, and reputation. Most of that spend still lands on a site that can't explain a treatment clearly, doesn't establish trust in the providers behind it, and makes booking a consultation feel like an afterthought. The gap isn't attention. It's what happens once someone actually lands."
        />

        <ContentSection
          eyebrow="02 — What Changes"
          heading="A connected path from search to chair."
          cards={[
            { title: "Positioning", body: "Clear, differentiated positioning for each provider and treatment line, not a generic services list." },
            { title: "Website & UX", body: "Treatment pages built to educate and build trust, not just describe a procedure." },
            { title: "Booking & Lead Capture", body: "A consultation request that's easy to start and hard to abandon." },
            { title: "CRM & Follow-Up", body: "Every inquiry lands somewhere real, with email/SMS follow-up that doesn't rely on someone remembering to call back." },
          ]}
        />

        <JourneyFlow
          eyebrow="03 — Customer Journey"
          heading="From search to rebooking."
          steps={[
            { label: "Search / Ad / Social", detail: "A patient looking for a specific treatment or provider." },
            { label: "Treatment Landing Page", detail: "Clear explanation of the procedure, candidacy, and process." },
            { label: "Trust + Education", detail: "Provider credentials, before/after context, real photography." },
            { label: "Consultation CTA", detail: "One obvious next step, not competing offers." },
            { label: "Booking / Lead Capture", detail: "Low-friction scheduling or inquiry." },
            { label: "CRM / Follow-Up", detail: "Automated email/SMS keeps the lead warm." },
            { label: "Consultation", detail: "The in-person or virtual visit." },
            { label: "Treatment", detail: "The procedure itself." },
            { label: "Retention / Rebooking", detail: "Lifecycle messaging that brings patients back." },
          ]}
        />

        <RelevantWork
          eyebrow="04 — Relevant Work"
          heading="Capability, not claims."
          slugs={VERTICAL_PROJECT_SLUGS[SOURCE_VERTICAL]}
        />

        <MidPageCta
          label="Most practices lose patients between the click and the consultation. That's fixable."
          supportingText="Let's talk about where yours is leaking."
          ctaHref={CTA_HREF}
          sourceVertical={SOURCE_VERTICAL}
          sourcePage={SOURCE_PAGE}
        />

        <ContentSection
          eyebrow="05 — For This Vertical"
          heading="Built around booking, trust, and premium positioning."
          cards={[
            { title: "Get Found", body: "SEO foundations, paid campaign landing pages, local search presence." },
            { title: "Convert", body: "Treatment/service landing pages, UX/UI, booking integrations." },
            { title: "Operate", body: "CRM integrations, analytics and attribution across the funnel." },
            { title: "Retain", body: "Email/SMS lifecycle strategy, retention and rebooking flows." },
          ]}
        />

        <ContentSection
          eyebrow="06 — Why RVNW"
          heading="One team across the whole journey."
          intro="Brand, website, and marketing decisions for a practice usually get split across separate vendors who never talk to each other. RVNW handles strategy, brand, development, and marketing under one roof, so the site, the booking flow, and the follow-up are built as one connected system instead of three disconnected pieces."
        />

        <CtaSection
          eyebrow="07 — Get Started"
          headline="Ready to Turn Searches Into Consultations?"
          supportingText="Tell us about your practice. We'll scope it and price it from there."
          ctaHref={CTA_HREF}
          ctaId="final-cta"
          sourceVertical={SOURCE_VERTICAL}
          sourcePage={SOURCE_PAGE}
        />
      </main>
      <Footer />
    </>
  );
}
```

- [ ] **Step 2: Manual verification**

Run `npm run dev`, visit `/for/aesthetics-healthcare`. Confirm: page renders with no console errors, heading hierarchy is `h1` (hero) then `h2`s (every other section, via `SectionHeader`), the "Start a Conversation" CTA and the final "Start a Project" CTA both link to `/start-a-project?vertical=aesthetics-healthcare&source_page=%2Ffor%2Faesthetics-healthcare`, and `RelevantWork` renders 3 project cards (carters-essentials, thread-house-ink, moneysmith) with no `RelevantWork: configured slug...` warning in the console.

- [ ] **Step 3: Type-check**

Run: `npm run lint && npm run build`
Expected: no new errors.

- [ ] **Step 4: Commit**

```bash
git add apps/site/src/app/for/aesthetics-healthcare/page.tsx
git commit -m "$(cat <<'EOF'
Add /for/aesthetics-healthcare landing page

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 11: Home Services page

**Files:**
- Create: `apps/site/src/app/for/home-services/page.tsx`

**Interfaces:** same as Task 10, `SOURCE_VERTICAL = "home-services"`.

- [ ] **Step 1: Write the page**

```tsx
import type { Metadata } from "next";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { VerticalHero } from "@/components/verticals/VerticalHero";
import { ContentSection } from "@/components/verticals/ContentSection";
import { JourneyFlow } from "@/components/verticals/JourneyFlow";
import { RelevantWork } from "@/components/verticals/RelevantWork";
import { MidPageCta } from "@/components/verticals/MidPageCta";
import { CtaSection } from "@/components/CtaSection";
import { VERTICAL_PROJECT_SLUGS } from "@/lib/verticals";

const SOURCE_VERTICAL = "home-services" as const;
const SOURCE_PAGE = "/for/home-services";
const CTA_HREF = `/start-a-project?vertical=${SOURCE_VERTICAL}&source_page=${encodeURIComponent(SOURCE_PAGE)}`;

export const metadata: Metadata = {
  title: "Home Services & Contractors — RVNW Studios",
  description:
    "For established contractors and home services businesses: turn local search traffic into qualified projects.",
  openGraph: {
    title: "Home Services & Contractors — RVNW Studios",
    description:
      "For established contractors and home services businesses: turn local search traffic into qualified projects.",
  },
  twitter: {
    title: "Home Services & Contractors — RVNW Studios",
    description:
      "For established contractors and home services businesses: turn local search traffic into qualified projects.",
  },
};

export default function HomeServicesPage() {
  return (
    <>
      <Nav />
      <main>
        <VerticalHero
          eyebrow="For Contractors & Home Services Businesses"
          headline="Turn Local Search Traffic Into Qualified Projects."
          supportingText="Referrals, Google Business Profile, Local Services Ads, and repeat customers already bring in the leads. The site in between is usually still working like a brochure instead of a qualification system."
          proofLine="Design-build · General contractors · Roofing · HVAC · Plumbing · Electrical · Pool builders"
          ctaHref={CTA_HREF}
          sourceVertical={SOURCE_VERTICAL}
          sourcePage={SOURCE_PAGE}
        />

        <ContentSection
          eyebrow="01 — The Problem"
          heading="The lead was never the hard part."
          intro="Established operators already generate traffic — search, Maps, referrals, ads, the truck out front. The site those leads land on is rarely built to qualify them. It shows the work but doesn't make it easy to request an estimate, doesn't separate a real project from a tire-kicker, and doesn't feed anything back into how the team follows up. The gap is between traffic and a project actually worth bidding."
        />

        <ContentSection
          eyebrow="02 — What Changes"
          heading="A site that qualifies, not just displays."
          cards={[
            { title: "Positioning", body: "Brand and identity that reads as an established operator, not a handyman listing." },
            { title: "Local & Service-Area Pages", body: "Built around how the business actually gets found — by service and by area." },
            { title: "Quote & Estimate Funnels", body: "Requests that capture the scope of a project before the first call." },
            { title: "CRM & Sales Follow-Up", body: "Every request routed and followed up on, not lost in an inbox." },
          ]}
        />

        <JourneyFlow
          eyebrow="03 — Customer Journey"
          heading="From search to qualified project."
          steps={[
            { label: "Search / Maps / Referral / Ad", detail: "A homeowner looking for a specific service in their area." },
            { label: "Service or Location Page", detail: "Built for the exact service and service area searched." },
            { label: "Proof of Work", detail: "Real project photography and completed work." },
            { label: "Trust Signals", detail: "Licensing, reviews, years in business, service guarantees." },
            { label: "Project Qualification", detail: "The request captures scope, not just contact info." },
            { label: "Estimate / Consultation Request", detail: "A clear, low-friction next step." },
            { label: "CRM", detail: "Every request lands somewhere the team actually works from." },
            { label: "Sales Follow-Up", detail: "Timely, tracked follow-up on every qualified request." },
            { label: "Qualified Project", detail: "A scoped project worth bidding on." },
          ]}
        />

        <RelevantWork
          eyebrow="04 — Relevant Work"
          heading="Capability, not claims."
          slugs={VERTICAL_PROJECT_SLUGS[SOURCE_VERTICAL]}
        />

        <MidPageCta
          label="A site that just displays the work is leaving qualified projects on the table."
          supportingText="Let's talk about what a qualification system looks like for your business."
          ctaHref={CTA_HREF}
          sourceVertical={SOURCE_VERTICAL}
          sourcePage={SOURCE_PAGE}
        />

        <ContentSection
          eyebrow="05 — For This Vertical"
          heading="Built around qualification, not just presentation."
          cards={[
            { title: "Get Found", body: "Local and service-area landing pages, Google Ads landing pages, SEO architecture." },
            { title: "Convert", body: "UX/UI, quote and estimate funnels, lead qualification." },
            { title: "Operate", body: "CRM integrations, reviews and reputation flows." },
            { title: "Measure", body: "Analytics and conversion optimization across the funnel." },
          ]}
        />

        <ContentSection
          eyebrow="06 — Why RVNW"
          heading="One team across the whole journey."
          intro="Brand, website, and lead flow for a contracting business are usually built by whoever was available, not by one team thinking about the whole path from search to signed project. RVNW handles strategy, brand, development, and marketing under one roof, so the site and the sales process are built to work together."
        />

        <CtaSection
          eyebrow="07 — Get Started"
          headline="Ready to Turn Traffic Into Qualified Projects?"
          supportingText="Tell us about your business. We'll scope it and price it from there."
          ctaHref={CTA_HREF}
          ctaId="final-cta"
          sourceVertical={SOURCE_VERTICAL}
          sourcePage={SOURCE_PAGE}
        />
      </main>
      <Footer />
    </>
  );
}
```

- [ ] **Step 2: Manual verification**

Same checklist as Task 10, Step 2, for `/for/home-services` — confirm `RelevantWork` renders moneysmith/thread-house-ink/push-play with no missing-slug warning.

- [ ] **Step 3: Type-check**

Run: `npm run lint && npm run build`

- [ ] **Step 4: Commit**

```bash
git add apps/site/src/app/for/home-services/page.tsx
git commit -m "$(cat <<'EOF'
Add /for/home-services landing page

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 12: Fitness & Performance page

**Files:**
- Create: `apps/site/src/app/for/fitness-performance/page.tsx`

**Interfaces:** same as Task 10, `SOURCE_VERTICAL = "fitness-performance"`.

- [ ] **Step 1: Write the page**

```tsx
import type { Metadata } from "next";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { VerticalHero } from "@/components/verticals/VerticalHero";
import { ContentSection } from "@/components/verticals/ContentSection";
import { JourneyFlow } from "@/components/verticals/JourneyFlow";
import { RelevantWork } from "@/components/verticals/RelevantWork";
import { MidPageCta } from "@/components/verticals/MidPageCta";
import { CtaSection } from "@/components/CtaSection";
import { VERTICAL_PROJECT_SLUGS } from "@/lib/verticals";

const SOURCE_VERTICAL = "fitness-performance" as const;
const SOURCE_PAGE = "/for/fitness-performance";
const CTA_HREF = `/start-a-project?vertical=${SOURCE_VERTICAL}&source_page=${encodeURIComponent(SOURCE_PAGE)}`;

export const metadata: Metadata = {
  title: "Fitness & Performance — RVNW Studios",
  description:
    "For sports performance facilities, training academies, and multi-coach studios: turn interest into booked sessions and recurring members.",
  openGraph: {
    title: "Fitness & Performance — RVNW Studios",
    description:
      "For sports performance facilities, training academies, and multi-coach studios: turn interest into booked sessions and recurring members.",
  },
  twitter: {
    title: "Fitness & Performance — RVNW Studios",
    description:
      "For sports performance facilities, training academies, and multi-coach studios: turn interest into booked sessions and recurring members.",
  },
};

export default function FitnessPerformancePage() {
  return (
    <>
      <Nav />
      <main>
        <VerticalHero
          eyebrow="For Sports & Performance Facilities"
          headline="Turn Interest Into Booked Sessions And Recurring Members."
          supportingText="Strong coaching and a loyal base usually aren't the problem. DMs, phone tag, manual scheduling, and disconnected software are what keep interest from turning into a booked session."
          proofLine="Sports performance · Strength & conditioning · Boutique fitness · Martial arts · Youth development"
          ctaHref={CTA_HREF}
          sourceVertical={SOURCE_VERTICAL}
          sourcePage={SOURCE_PAGE}
        />

        <ContentSection
          eyebrow="01 — The Problem"
          heading="Good coaching, disconnected everything else."
          intro="Facilities with real coaching credibility and a loyal customer base often still run on DMs, phone calls, and manual scheduling. Membership options are confusing, branding is inconsistent across the site and social, and the software behind bookings and payments doesn't talk to anything else. The interest is already there. The system to convert and retain it usually isn't."
        />

        <ContentSection
          eyebrow="02 — What Changes"
          heading="Brand, booking, and membership as one system."
          cards={[
            { title: "Brand & Identity", body: "A consistent identity across the site, social, and the facility itself." },
            { title: "Website & Program Pages", body: "Clear programs, coaching proof, and a facility that reads as premium." },
            { title: "Scheduling & Membership", body: "Booking and membership integrations that replace DMs and spreadsheets." },
            { title: "Retention & Follow-Up", body: "Automated follow-up that turns a first session into a recurring member." },
          ]}
        />

        <JourneyFlow
          eyebrow="03 — Customer Journey"
          heading="From interest to recurring member."
          steps={[
            { label: "Social / Referral / Search / Ad", detail: "Someone hears about the facility or finds it looking for a program." },
            { label: "Program Page", detail: "Clear description of the program and who it's for." },
            { label: "Facility + Coaching Proof", detail: "Real facility photography and coaching credibility." },
            { label: "Intro Offer / Assessment", detail: "A low-commitment first step." },
            { label: "Booking", detail: "Self-serve scheduling, not a DM back-and-forth." },
            { label: "Membership / Package", detail: "Clear, simple options once the intro offer converts." },
            { label: "Automated Follow-Up", detail: "Email/SMS that keeps engagement going between sessions." },
            { label: "Session", detail: "The training or class itself." },
            { label: "Recurring Member", detail: "A member on an ongoing package, not a one-off." },
          ]}
        />

        <RelevantWork
          eyebrow="04 — Relevant Work"
          heading="Capability, not claims."
          slugs={VERTICAL_PROJECT_SLUGS[SOURCE_VERTICAL]}
        />

        <MidPageCta
          label="Good coaching deserves a system that doesn't run on DMs and spreadsheets."
          supportingText="Let's talk about what that system looks like for your facility."
          ctaHref={CTA_HREF}
          sourceVertical={SOURCE_VERTICAL}
          sourcePage={SOURCE_PAGE}
        />

        <ContentSection
          eyebrow="05 — For This Vertical"
          heading="Built around booking, membership, and retention."
          cards={[
            { title: "Get Found", body: "Paid social landing pages built for a specific program or intro offer." },
            { title: "Convert", body: "UX/UI, scheduling integrations, intro-offer funnels." },
            { title: "Operate", body: "Membership integrations, CRM integrations." },
            { title: "Retain", body: "Email/SMS lifecycle strategy, retention flows." },
          ]}
        />

        <ContentSection
          eyebrow="06 — Why RVNW"
          heading="One team across the whole journey."
          intro="Brand, website, booking, and membership software for a training business are usually stitched together from separate tools and vendors that don't share data. RVNW handles strategy, brand, development, and marketing under one roof, so the site, the booking experience, and the follow-up work as one connected system."
        />

        <CtaSection
          eyebrow="07 — Get Started"
          headline="Ready to Turn Interest Into Members?"
          supportingText="Tell us about your facility. We'll scope it and price it from there."
          ctaHref={CTA_HREF}
          ctaId="final-cta"
          sourceVertical={SOURCE_VERTICAL}
          sourcePage={SOURCE_PAGE}
        />
      </main>
      <Footer />
    </>
  );
}
```

- [ ] **Step 2: Manual verification**

Same checklist as Task 10, Step 2, for `/for/fitness-performance` — confirm `RelevantWork` renders hitters-quarters/push-play/staxx-extreme with no missing-slug warning.

- [ ] **Step 3: Type-check**

Run: `npm run lint && npm run build`

- [ ] **Step 4: Commit**

```bash
git add apps/site/src/app/for/fitness-performance/page.tsx
git commit -m "$(cat <<'EOF'
Add /for/fitness-performance landing page

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 13: Full QA pass

**Files:** none created/modified — verification only. Fix any regressions found directly in the relevant file from Tasks 1-12.

- [ ] **Step 1: Build and lint**

Run: `npm run lint && npm run build` (from `apps/site/`)
Expected: PASS, no new errors or warnings. If pre-existing errors/warnings unrelated to this work appear, note them separately in your final report rather than fixing them as part of this plan.

- [ ] **Step 2: Attribution end-to-end walk**

With `npm run dev` running, visit `/for/home-services?utm_source=test&utm_campaign=test`, click the hero "Start a Conversation" CTA, confirm the browser lands on `/start-a-project?vertical=home-services&source_page=%2Ffor%2Fhome-services&utm_source=test&utm_campaign=test`, confirm the "Vertical" dropdown pre-selects "Service-based", submit a test inquiry, and confirm (via `psql` or the Neon console) that the new `inquiries` row has `source_vertical = 'home-services'`, `source_page = '/for/home-services'`, `utm_source = 'test'`, `utm_campaign = 'test'`, and `utm_medium`/`utm_content`/`utm_term` are `null`. Confirm the internal notification email (sent to `marcos@rvnwstudios.com`) shows a Source block with only Source/Page/UTM Source/UTM Campaign — no empty UTM Medium/Content/Term rows.

- [ ] **Step 3: CTA instrumentation check**

On each of the 3 pages, open devtools, add a temporary `window.addEventListener("rvnw:analytics", console.log)` in the console, click the hero CTA, the mid-page CTA, and the final CTA, confirm three `cta_click` events log with the correct `cta_id` (`hero-cta`, `midpage-cta`, `final-cta`), `source_vertical`, `source_page`, and `destination`. Confirm each CTA element has `data-event="cta_click"`, `data-cta-id`, `data-source-vertical`, `data-source-page` in the DOM (devtools Elements panel).

- [ ] **Step 4: SEO/metadata check**

View source (or devtools) on each of the 3 pages, confirm a unique `<title>`, `<meta name="description">`, `og:title`, `og:description`, and `twitter:title`/`twitter:description` per page, and that the `og:image` tag resolves to the site-wide OG image (same URL as the homepage's) — no 404, no missing tag.

- [ ] **Step 5: Responsive + accessibility check**

At phone (~390px), tablet (~768px), laptop (~1280px), and desktop (~1600px) widths, on all 3 pages: confirm no horizontal scroll on the page body, `JourneyFlow` and the `ContentSection` card grids reflow to single-column below `lg`, and the hero headline scales down without wrapping awkwardly. Tab through each page keyboard-only: confirm visible focus rings on both CTAs and the nav, and that Enter activates the focused CTA. Confirm heading order is `h1` → `h2` → `h2`... with no skipped levels (devtools Accessibility tree or a heading-outline extension).

- [ ] **Step 6: Regression check on unrelated pages**

Visit `/`, `/projects`, `/projects/<any-existing-slug>`, and `/start-a-project` (no query params). Confirm all four render and behave exactly as before this work — in particular that `CtaSection` on `/` and on the case-study page shows its original hardcoded headline/copy, and the `/start-a-project` vertical dropdown defaults to unselected.

- [ ] **Step 7: Final report**

Summarize: files created, files modified, the DB migration added (and whether you applied it or it's still pending against the live database), routes added, components reused vs. added, and any assumptions made (e.g., copy choices, card layout for 2 vs. 3 relevant-work entries). Call out anything that needs the user's input — most notably, confirm whether `apps/site/scripts/db/003_add_inquiry_attribution.sql` has actually been run against the production Neon database, since nothing else in this plan can verify that for you.
