import type { Metadata } from "next";
import { Nav } from "@/components/Nav";
import { HeroSection } from "@/components/HeroSection";
import { ServicesSection } from "@/components/ServicesSection";
import { VerticalsSection } from "@/components/VerticalsSection";
import { ProcessSection } from "@/components/ProcessSection";
import { OperatingStackSection } from "@/components/OperatingStackSection";
import { WorkSection } from "@/components/WorkSection";
import { getProjects } from "@/lib/projects";
import { CtaSection } from "@/components/CtaSection";
import { Footer } from "@/components/Footer";
import { JsonLd } from "@/components/JsonLd";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

// Facts already public on the site. No address or service area until the
// location to state publicly is confirmed.
const organization = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "RVNW Studios",
  url: SITE_URL,
  logo: `${SITE_URL}/images/favicon.png`,
  email: "hello@rvnwstudios.com",
  sameAs: ["https://instagram.com/rvnwstudios", "https://linkedin.com/company/rvnwstudios"],
};

export default async function Home() {
  const projects = await getProjects();

  return (
    <>
      <JsonLd data={organization} />
      <Nav />
      <main>
        <HeroSection />
        <ServicesSection />
        <VerticalsSection />
        <ProcessSection />
        <OperatingStackSection />
        <WorkSection projects={projects} />
        <CtaSection />
      </main>
      <Footer />
    </>
  );
}
