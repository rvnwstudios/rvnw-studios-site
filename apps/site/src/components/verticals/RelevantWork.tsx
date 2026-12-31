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
            sizes="(min-width: 640px) 50vw, 100vw"
            className={i === 0 && projects.length > 2 ? "sm:col-span-2" : undefined}
          />
        ))}
      </div>
    </section>
  );
}
