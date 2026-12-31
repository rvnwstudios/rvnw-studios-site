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

const SOURCE_VERTICAL = "fitness-performance" as const;
const SOURCE_PAGE = "/for/fitness-performance";

export const metadata: Metadata = {
  alternates: { canonical: "/for/fitness-performance" },
  title: "Fitness & Performance — RVNW Studios",
  description:
    "For sports performance facilities, training academies, and multi-coach studios: turn interest into booked sessions and recurring members.",
  openGraph: {
    title: "Fitness & Performance — RVNW Studios",
    description:
      "For sports performance facilities, training academies, and multi-coach studios: turn interest into booked sessions and recurring members.",
    type: "website",
    siteName: "RVNW Studios",
    images: ["/opengraph-image"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Fitness & Performance — RVNW Studios",
    description:
      "For sports performance facilities, training academies, and multi-coach studios: turn interest into booked sessions and recurring members.",
    images: ["/opengraph-image"],
  },
};

export default async function FitnessPerformancePage({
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
