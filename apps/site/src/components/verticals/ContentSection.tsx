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
