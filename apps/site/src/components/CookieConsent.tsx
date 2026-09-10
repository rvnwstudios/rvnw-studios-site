"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { DURATION, EASE_OUT, PRESS_SPRING } from "@/lib/motion";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

const STORAGE_KEY = "rvnw-cookie-consent";

type Consent = "accepted" | "declined";

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

function hasStoredConsent(): boolean {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === "accepted" || value === "declined";
  } catch {
    return false;
  }
}

function getServerSnapshot() {
  // Server can't read localStorage; treat as "decided" so the banner never
  // renders on the initial (pre-hydration) markup and pops in afterward
  // instead of causing a hydration mismatch.
  return true;
}

export function CookieConsent() {
  // Dismissed locally overrides the store immediately on Accept/Decline,
  // without waiting for a "storage" event (which only fires cross-tab).
  const [dismissed, setDismissed] = useState(false);
  const alreadyDecided = useSyncExternalStore(subscribe, hasStoredConsent, getServerSnapshot);
  const visible = !dismissed && !alreadyDecided;
  const reducedMotion = usePrefersReducedMotion();

  function decide(consent: Consent) {
    try {
      window.localStorage.setItem(STORAGE_KEY, consent);
    } catch {
      // Storage unavailable (private mode, disabled) — dismiss for this
      // session anyway rather than blocking the banner permanently.
    }
    setDismissed(true);
  }

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="region"
          aria-label="Cookie notice"
          initial={reducedMotion ? undefined : { y: 24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={reducedMotion ? undefined : { y: 24, opacity: 0 }}
          transition={{ duration: DURATION.reveal, ease: EASE_OUT }}
          className="fixed inset-x-0 bottom-0 z-50 px-4 pb-4 sm:px-6 sm:pb-6"
        >
          <div className="mx-auto flex max-w-3xl flex-col items-start gap-4 rounded-[10px] border border-[#2a2a28] bg-ink/97 p-5 shadow-[0_12px_48px_rgba(0,0,0,0.5)] backdrop-blur sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div>
              <span className="mb-2 block font-mono text-[10px] tracking-[0.15em] text-grid uppercase">
                Cookies
              </span>
              <p className="max-w-lg font-body text-[14px] leading-relaxed text-grid">
                We use cookies to support basic functionality and understand how the Site is used.
                See our{" "}
                <Link href="/privacy-policy" className="text-paper underline underline-offset-4">
                  Privacy Policy
                </Link>
                .
              </p>
            </div>

            <div className="flex w-full shrink-0 items-center gap-3 sm:w-auto">
              <motion.button
                type="button"
                onClick={() => decide("declined")}
                whileTap={reducedMotion ? undefined : { scale: 0.98, transition: PRESS_SPRING }}
                className="flex-1 rounded-full border border-[#2a2a28] px-5 py-3 text-center font-mono text-[11px] tracking-[0.12em] text-grid uppercase transition-colors hover:border-grid hover:text-paper sm:flex-initial"
              >
                Decline
              </motion.button>
              <motion.button
                type="button"
                onClick={() => decide("accepted")}
                whileTap={reducedMotion ? undefined : { scale: 0.98, transition: PRESS_SPRING }}
                className="btn-hero flex-1 rounded-full px-6 py-3 text-center font-mono text-[13px] font-semibold tracking-[0.04em] text-ink sm:flex-initial"
              >
                Accept
              </motion.button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
