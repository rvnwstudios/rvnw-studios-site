import type { Metadata } from "next";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { VerticalHero } from "@/components/verticals/VerticalHero";
import { ContentSection } from "@/components/verticals/ContentSection";
import { JourneyFlow } from "@/components/verticals/JourneyFlow";
import { RelevantWork } from "@/components/verticals/RelevantWork";
import { MidPageCta } from "@/components/verticals/MidPageCta";
import { CtaSection } from "@/components/CtaSection";
import { VERTICAL_PROJECT_SLUGS, buildAttributionQuery } from "@/lib/verticals";

const SOURCE_VERTICAL = "home-services" as const;
const SOURCE_PAGE = "/for/home-services";

export const metadata: Metadata = {
  alternates: { canonical: "/for/home-services" },
  title: "Home Services & Contractors — RVNW Studios",
  description:
    "For established contractors and home services businesses: turn local search traffic into qualified projects.",
  openGraph: {
    title: "Home Services & Contractors — RVNW Studios",
    description:
      "For established contractors and home services businesses: turn local search traffic into qualified projects.",
    type: "website",
    siteName: "RVNW Studios",
    images: ["/opengraph-image"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Home Services & Contractors — RVNW Studios",
    description:
      "For established contractors and home services businesses: turn local search traffic into qualified projects.",
    images: ["/opengraph-image"],
  },
};

export default async function HomeServicesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const CTA_HREF = `/start-a-project?${buildAttributionQuery(SOURCE_VERTICAL, SOURCE_PAGE, await searchParams)}`;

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
