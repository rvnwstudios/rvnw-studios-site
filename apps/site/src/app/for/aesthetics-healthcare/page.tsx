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

const SOURCE_VERTICAL = "aesthetics-healthcare" as const;
const SOURCE_PAGE = "/for/aesthetics-healthcare";

export const metadata: Metadata = {
  title: "Aesthetics & Healthcare — RVNW Studios",
  description:
    "For multi-provider aesthetics and elective healthcare practices: turn treatment searches into booked consultations.",
  openGraph: {
    title: "Aesthetics & Healthcare — RVNW Studios",
    description:
      "For multi-provider aesthetics and elective healthcare practices: turn treatment searches into booked consultations.",
    type: "website",
    siteName: "RVNW Studios",
    images: ["/opengraph-image"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Aesthetics & Healthcare — RVNW Studios",
    description:
      "For multi-provider aesthetics and elective healthcare practices: turn treatment searches into booked consultations.",
    images: ["/opengraph-image"],
  },
};

export default async function AestheticsHealthcarePage({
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
