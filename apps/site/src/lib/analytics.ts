import type { VerticalSlug } from "@/lib/verticals";

/**
 * Dispatched as a `rvnw:analytics` CustomEvent — nothing listens for it yet.
 * A future analytics adapter attaches by listening for that event name
 * without touching any component that calls trackEvent. No vendor SDK,
 * cookie, or persistent storage is introduced here.
 */
export interface CtaEventPayload {
  event: "cta_click";
  cta_id: string;
  cta_label: string;
  source_vertical: VerticalSlug;
  source_page: string;
  destination: string;
}

export function trackEvent(payload: CtaEventPayload) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("rvnw:analytics", { detail: payload }));
}
