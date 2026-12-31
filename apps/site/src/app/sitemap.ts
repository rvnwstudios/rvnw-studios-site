import type { MetadataRoute } from "next";
import { getProjectSlugs } from "@/lib/projects";
import { SITE_URL } from "@/lib/site";

// /for/* campaign pages stay out until the industry pages are settled in
// Phase 01. No lastModified: there's no trustworthy date to report yet.
const STATIC_PATHS = ["", "/projects", "/start-a-project", "/privacy-policy", "/terms-of-service"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const slugs = await getProjectSlugs();
  return [
    ...STATIC_PATHS.map((path) => ({ url: `${SITE_URL}${path}` })),
    ...slugs.map((slug) => ({ url: `${SITE_URL}/projects/${slug}` })),
  ];
}
