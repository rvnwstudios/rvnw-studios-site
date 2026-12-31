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
        className="mt-10 flex flex-col gap-0 lg:mt-16 lg:flex-row lg:flex-wrap lg:items-stretch lg:gap-x-0 lg:gap-y-8"
      >
        {steps.map((step, i) => (
          <motion.li
            key={step.label}
            variants={item}
            className="flex items-start gap-4 border-b border-[#1c1c1c] py-5 lg:flex-1 lg:basis-[220px] lg:flex-col lg:items-start lg:gap-3 lg:border-r lg:border-b-0 lg:px-6 lg:py-0 lg:pb-6 lg:last:border-r-0"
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
