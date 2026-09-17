# Vertical Landing Pages — Design Spec

Date: 2026-09-17
Status: Approved / Ready for Implementation

## Purpose

Three cold-outreach landing pages that feel like native extensions of the
existing RVNW site, not bolted-on marketing templates:

- `/for/aesthetics-healthcare`
- `/for/home-services`
- `/for/fitness-performance`

Each targets a specific vertical's outbound/paid traffic with a focused
conversion path into the existing `/start-a-project` inquiry flow, and each
inquiry submitted from one of these pages is attributable back to its
landing page without adding cookies, a new analytics platform, or a new
content system.

The homepage, its existing 6-vertical taxonomy (`VerticalsSection.tsx`), and
the visible `vertical` dropdown enum in the inquiry form (`VERTICALS` in
`src/lib/inquiry.ts`) are **not modified in shape** — these pages sit beneath
that taxonomy as a subvertical acquisition layer (aesthetics-healthcare and
home-services roll up under "Service Businesses"/`Service-based`;
fitness-performance rolls up under "Sports & Fitness").

## Non-goals

- No homepage redesign.
- No new CMS/content system — all case-study content continues to live in
  Sanity, fetched through the existing `src/lib/projects.ts` layer.
- No fabricated case studies, metrics, or testimonials.
- No analytics platform, cookies, or persistent cross-session tracking.
- No change to the existing `VERTICALS` enum values or `VerticalsSection.tsx`
  homepage copy.

## Routes

Static page files (not one config-driven dynamic route), because the three
verticals need genuinely different journey maps, capability groupings, and
copy — a single generic template risks becoming the "identical template with
different text" the brief explicitly warns against. Shared *components* carry
the reuse; each page owns its own content.

- `apps/site/src/app/for/aesthetics-healthcare/page.tsx`
- `apps/site/src/app/for/home-services/page.tsx`
- `apps/site/src/app/for/fitness-performance/page.tsx`

Each page is a Next 16 async server component reading its own
`searchParams: Promise<{ [key: string]: string | string[] | undefined }>`
(for incoming UTM params) — same async-params convention already used in
`src/app/projects/[slug]/page.tsx`.

## Narrative structure (per page)

Every page follows the same underlying beat structure, but each vertical
gets its own audience, friction, and proof — this is what keeps the three
pages from reading as one template with swapped labels:

`audience → business friction → RVNW intervention → expected change → proof → CTA`

Mapped onto the shared components:

1. **Audience** — `VerticalHero` (who this page is for, stated plainly in
   the eyebrow/headline, e.g. "For Multi-Provider Aesthetics Practices").
2. **Business friction** — `IndustryProblem` (the specific gap between
   traffic and qualified revenue for that vertical).
3. **RVNW intervention** — `WhatChanges` (what RVNW actually changes,
   vertical-specific transformation areas).
4. **Expected change** — `JourneyFlow` (the ideal customer journey once the
   system is in place — different steps per vertical, not a shared graphic).
5. **Proof** — `RelevantWork` (real, existing case studies, framed around
   the problem solved rather than fabricated metrics).
6. **CTA** — `VerticalCapabilities` and `WhyRvnw` reinforce the case just
   ahead of the final `CtaSection` conversion.

## Shared components

New directory: `apps/site/src/components/verticals/`. All built from
existing primitives — `SectionHeader`, `CtaButton`, `src/lib/motion.ts`
tokens, `usePrefersReducedMotion` — no new design system, no new animation
library.

1. **`VerticalHero.tsx`** — vertical-specific eyebrow, outcome-driven
   headline, short supporting copy, one primary `CtaButton` ("Start a
   Conversation"), optional secondary proof line (not a competing CTA).
   Visually related to the homepage `HeroSection` (same headline scale/
   font-display treatment) but lighter — no word-stagger animation reuse
   required, just the same type scale and spacing tokens.
2. **`IndustryProblem.tsx`** — `SectionHeader`-styled section framing the gap
   between traffic and qualified revenue, vertical-specific copy.
3. **`WhatChanges.tsx`** — transformation-area card grid, visually related to
   `ServicesSection`'s card treatment (not the exact auto-cycling behavior,
   just the card/grid language).
4. **`JourneyFlow.tsx`** — lightweight CSS/SVG step diagram, horizontal on
   `lg+`, stacked vertically below that. Takes a `steps: { label: string;
   detail?: string }[]` prop so each vertical's distinct journey is pure
   data, not bespoke markup per page.
5. **`RelevantWork.tsx`** — takes an ordered list of existing project slugs,
   resolves each via `getProjectBySlug` (already in `src/lib/projects.ts`),
   and renders them with the existing `ProjectCard` component in a grid.
   Handles 2 or 3 resolved projects gracefully (CSS grid, no fixed-count
   assumptions — same pattern `ProjectCard`'s consumers already use).
   `console.warn`s in dev if a configured slug fails to resolve, so a stale
   slug is caught in QA rather than silently dropping a card.
6. **`VerticalCapabilities.tsx`** — outcome-grouped capability lists (e.g.
   Get Found / Convert / Operate / Retain, tailored per vertical), styled as
   a card/list grid consistent with `OperatingStackSection`'s visual
   language.
7. **`WhyRvnw.tsx`** — short multidisciplinary-advantage section.
8. **Final CTA** — `CtaSection.tsx` is *extended*, not duplicated: add
   optional `headline`, `supportingText`, and `ctaHref` props with defaults
   equal to its current hardcoded homepage copy, so the homepage's existing
   usage (`<CtaSection />`) is byte-for-byte unaffected. Vertical pages pass
   their own headline/copy/href.

## Content architecture

Each page's copy is a typed content object colocated in its own `page.tsx`
(or an adjacent `content.ts` if the object grows large) — not a shared JSON/
config file across all three. A shared type,
`apps/site/src/lib/verticals.ts`, defines:

```ts
export const VERTICAL_SLUGS = [
  "aesthetics-healthcare",
  "home-services",
  "fitness-performance",
] as const;
export type VerticalSlug = (typeof VERTICAL_SLUGS)[number];

// Rolls each landing-page vertical up to the existing, unmodified
// inquiry-form VERTICALS enum, for dropdown pre-selection and reporting.
export const VERTICAL_TO_INQUIRY_CATEGORY: Record<VerticalSlug, (typeof VERTICALS)[number]> = {
  "aesthetics-healthcare": "DTC", // homepage copy already groups Health & Wellness under DTC
  "home-services": "Service-based",
  "fitness-performance": "Sports & Fitness",
};

// First slug in each list is the lead/featured card.
export const VERTICAL_PROJECT_SLUGS: Record<VerticalSlug, string[]> = {
  "aesthetics-healthcare": ["carters-essentials", "thread-house-ink", "moneysmith"],
  "home-services": ["moneysmith", "thread-house-ink", "push-play"],
  "fitness-performance": ["hitters-quarters", "push-play", "staxx-extreme"],
};
```

All six slugs (`carters-essentials`, `staxx-extreme`, `thread-house-ink`,
`moneysmith`, `push-play`, `hitters-quarters`) were confirmed live in the
production Sanity dataset via a direct GROQ query during spec review.

This is the *only* new "data layer" — everything else (case-study content,
images) stays in Sanity via existing queries.

## Attribution & lead capture

Nullable attribution columns added to the existing `inquiries` table via a
new manual migration script (matching the existing convention in
`apps/site/scripts/db/`, no ORM in this repo):

`apps/site/scripts/db/003_add_inquiry_attribution.sql`:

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

Flow:

1. A vertical page reads its own incoming `searchParams` (UTM params only —
   no cookies, no session).
2. Every `CtaButton` on that page links to `/start-a-project` with
   `vertical=<slug>&source_page=/for/<slug>` plus any present `utm_*` params
   appended (a small `buildAttributionQuery()` helper in
   `src/lib/verticals.ts` builds this query string).
3. `/start-a-project/page.tsx` (already a server component) reads those same
   params and passes them as props into `InquiryForm` as **hidden** initial
   state — no new visible fields.
4. `InquiryForm`'s existing visible `vertical` dropdown gets pre-selected via
   `VERTICAL_TO_INQUIRY_CATEGORY` when a `vertical` param is present — still
   fully user-editable.
5. `inquirySchema` in `src/lib/inquiry.ts` gains new **optional** fields:
   `sourceVertical`, `sourcePage`, `utmSource`, `utmMedium`, `utmCampaign`,
   `utmContent`, `utmTerm` — not added to `REQUIRED_FIELDS`.
6. `api/inquiry/route.ts`'s insert statement gains the corresponding columns
   (additive — existing generic `/start-a-project` visits without any
   params simply insert `null` for all seven).
7. `InternalNotificationEmail.tsx` gains an additive, compact "Source"
   block: vertical + source page always shown when present, and only the
   individual `utm_*` fields that actually have a value — no empty
   attribution rows rendered. The stored row remains the source of truth
   per your instruction; the email is a convenience view.

`source_vertical` stores the landing-page slug (e.g. `home-services`);
`source_page` stores the actual request pathname (e.g. `/for/home-services`).
UTM columns are only populated when the corresponding `utm_*` query param
was actually present on the incoming request — nothing is defaulted or
backfilled. No internal UTM parameters are generated for ordinary site
navigation (homepage, `/projects`, direct `/start-a-project` visits) — this
mechanism only activates for traffic arriving via `/for/<slug>` with real
query params.

No cookies, no localStorage, no cross-session persistence — attribution
lives entirely in the URL for the duration of a single visit-to-submission
flow, matching your explicit constraint.

## CTA click instrumentation

`apps/site/src/lib/analytics.ts` (new, tiny, no dependency):

```ts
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

Every primary conversion CTA on the three pages — hero, mid-page (e.g. after
`RelevantWork`/`VerticalCapabilities`), and the final `CtaSection` — gets an
`onClick` calling `trackEvent(...)` with a distinct `cta_id` per location
(e.g. `hero-cta`, `midpage-cta`, `final-cta`), plus matching
`data-event="cta_click"` / `data-cta-id` / `data-source-vertical` /
`data-source-page` attributes — `CtaButton` already spreads arbitrary props
onto its underlying `motion.a`, so this requires zero changes to `CtaButton`
itself. The event goes nowhere yet (no listener attached) — that's
intentional per your instructions; a future analytics adapter attaches by
listening for `rvnw:analytics` without touching any component. No GA4,
Plausible, PostHog, or other vendor is installed as part of this work.

## SEO / metadata

Each `page.tsx` exports its own `metadata: Metadata` (static object, same
pattern as every other page in the repo — no shared metadata helper exists
today and none is introduced) with a unique `title`, `description`,
`openGraph.title/description`, and Twitter fields. No canonical URLs are set
(matches current site-wide convention — nothing else sets one). No new OG
image is built; Next's file-convention `opengraph-image.tsx` at
`apps/site/src/app/` already applies to all nested routes including `/for/*`
by default, so the site-wide image is inherited automatically. QA will
confirm the generated `<head>` actually carries it for these routes (Next 16
in this repo is confirmed non-standard per its own `AGENTS.md`, so this gets
verified rather than assumed).

## Responsive & accessibility

- Semantic heading hierarchy: one `h1` in `VerticalHero`, `h2` per section
  (via `SectionHeader`), no skipped levels.
- `JourneyFlow` and `VerticalCapabilities` reflow to single-column stacks
  below `lg`/`md` rather than shrinking a horizontal layout.
- All interactive elements (CTA links, any filter-like controls) keep
  visible focus states consistent with existing `Nav`/`CtaButton` patterns.
- Reduced-motion respected throughout via the existing
  `usePrefersReducedMotion` hook — no new animation that bypasses it.

## QA plan

- `next build` succeeds, no new TypeScript errors.
- No console errors on any of the 3 pages (including the `RelevantWork`
  slug-resolution warning path — verify it does *not* fire for the
  configured slugs, confirming they resolve in the live Sanity dataset).
- Verify `<head>` OG tags render for all 3 routes.
- Manual walk of the attribution flow: visit
  `/for/home-services?utm_source=test&utm_campaign=test`, click primary CTA,
  confirm `/start-a-project` URL carries the params, confirm the dropdown
  pre-selects "Service-based", submit a test inquiry, confirm the
  `inquiries` row has `source_vertical`/`source_page`/`utm_*` populated and
  the internal notification email shows the source block.
- Keyboard-only walkthrough of all 3 pages (tab order, focus visibility,
  CTA activation via Enter).
- Responsive check at phone/tablet/laptop/desktop widths, particular
  attention to `JourneyFlow` and any card grids.
- Confirm homepage, `/projects`, `/projects/[slug]`, and `/start-a-project`
  are visually and functionally unchanged (`CtaSection`'s prop additions are
  additive-only with matching defaults).

## Implementation ground rule

Before writing any new file, read the current implementation of each of
these in full: `CtaSection.tsx`, `InquiryForm.tsx`, the inquiry API route +
`inquiry.ts` schema, an existing migration file under `scripts/db/`,
`ProjectCard.tsx`/`src/lib/projects.ts`, and one existing page's `metadata`
export. Do not invent a parallel pattern (a second migration convention, a
second metadata shape, a second CTA component) where the repo already has
an established one.

## Open items carried into implementation (already decided, listed for traceability)

- Routes: `/for/<slug>` (confirmed).
- Case-study assignments per vertical: confirmed (see table above).
- Taxonomy: no changes to `VerticalsSection.tsx` or `VERTICALS` enum
  (confirmed); new `VERTICAL_TO_INQUIRY_CATEGORY` mapping used only for
  dropdown pre-selection.
- Attribution stored on the `inquiries` row itself, nullable, no cookies
  (confirmed).
- CTA tracking: platform-agnostic custom-event dispatch, no analytics
  vendor installed (confirmed).
- OG images: reuse the single site-wide image, no per-page OG assets
  (confirmed).
