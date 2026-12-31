"use client";

import { CtaButton } from "@/components/motion/CtaButton";
import { trackEvent } from "@/lib/analytics";
import type { VerticalSlug } from "@/lib/verticals";

export function MidPageCta({
  label,
  supportingText,
  ctaHref,
  sourceVertical,
  sourcePage,
}: {
  label: string;
  supportingText: string;
  ctaHref: string;
  sourceVertical: VerticalSlug;
  sourcePage: string;
}) {
  function handleClick() {
    trackEvent({
      event: "cta_click",
      cta_id: "midpage-cta",
      cta_label: "Start a Conversation",
      source_vertical: sourceVertical,
      source_page: sourcePage,
      destination: ctaHref,
    });
  }

  return (
    <section className="border-y border-[#1c1c1c] bg-ink px-6 py-12 sm:px-8 md:px-12 lg:px-20">
      <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-[520px] font-display text-xl leading-snug font-semibold text-paper sm:text-2xl">
          {label}
        </p>
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-8">
          <CtaButton
            href={ctaHref}
            onClick={handleClick}
            data-event="cta_click"
            data-cta-id="midpage-cta"
            data-source-vertical={sourceVertical}
            data-source-page={sourcePage}
            className="btn-hero inline-block rounded-full px-8 py-4 text-center font-mono text-sm font-semibold tracking-[0.03em] text-ink"
          >
            Start a Conversation
          </CtaButton>
          <p className="max-w-[280px] font-body text-sm leading-relaxed text-grid">{supportingText}</p>
        </div>
      </div>
    </section>
  );
}
