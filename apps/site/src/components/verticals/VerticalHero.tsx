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
