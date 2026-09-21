import { VERTICALS } from "@/lib/inquiry";

export const VERTICAL_SLUGS = [
  "aesthetics-healthcare",
  "home-services",
  "fitness-performance",
] as const;
export type VerticalSlug = (typeof VERTICAL_SLUGS)[number];

export function isVerticalSlug(value: string): value is VerticalSlug {
  return (VERTICAL_SLUGS as readonly string[]).includes(value);
}

/**
 * Rolls each landing-page vertical up to the existing, unmodified
 * inquiry-form VERTICALS enum, for dropdown pre-selection only. The
 * homepage taxonomy and this enum are not restructured — this is a
 * read-only lookup layered on top of both.
 */
export const VERTICAL_TO_INQUIRY_CATEGORY: Record<VerticalSlug, (typeof VERTICALS)[number]> = {
  "aesthetics-healthcare": "DTC",
  "home-services": "Service-based",
  "fitness-performance": "Sports & Fitness",
};

/**
 * Curated existing Sanity case-study slugs per vertical. First entry is the
 * lead/featured card. Confirmed live in the production Sanity dataset
 * (carters-essentials, staxx-extreme, thread-house-ink, moneysmith,
 * push-play, hitters-quarters) during spec review — resolved at render
 * time via getProjectBySlug, never duplicated here as content.
 */
export const VERTICAL_PROJECT_SLUGS: Record<VerticalSlug, string[]> = {
  "aesthetics-healthcare": ["carters-essentials", "thread-house-ink", "moneysmith"],
  "home-services": ["moneysmith", "thread-house-ink", "push-play"],
  "fitness-performance": ["hitters-quarters", "push-play", "staxx-extreme"],
};

const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;
type UtmKey = (typeof UTM_KEYS)[number];

export interface Attribution {
  sourceVertical: VerticalSlug | null;
  sourcePage: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
  utmTerm: string | null;
}

export const EMPTY_ATTRIBUTION: Attribution = {
  sourceVertical: null,
  sourcePage: null,
  utmSource: null,
  utmMedium: null,
  utmCampaign: null,
  utmContent: null,
  utmTerm: null,
};

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Reads a Next.js `searchParams` object (already-awaited, per the async
 * searchParams convention this Next version uses) into a normalized
 * Attribution record. Only populates a field when the corresponding param
 * was actually present — never defaults or backfills a value.
 */
export function parseAttribution(
  searchParams: Record<string, string | string[] | undefined>,
): Attribution {
  const vertical = first(searchParams.vertical);
  const sourcePage = first(searchParams.source_page);

  const attribution: Attribution = { ...EMPTY_ATTRIBUTION };
  if (vertical && isVerticalSlug(vertical)) attribution.sourceVertical = vertical;
  if (sourcePage) attribution.sourcePage = sourcePage;

  for (const key of UTM_KEYS) {
    const value = first(searchParams[key]);
    if (value) {
      const camelKey = ("utm" + key.slice(4, 5).toUpperCase() + key.slice(5)) as
        | "utmSource"
        | "utmMedium"
        | "utmCampaign"
        | "utmContent"
        | "utmTerm";
      attribution[camelKey] = value;
    }
  }

  return attribution;
}

/**
 * Builds the query string a vertical landing page's CTAs append when
 * linking into /start-a-project: the landing page's own vertical/source,
 * plus any utm_* params that were present on the incoming request (so a
 * cold-email or paid-campaign UTM survives the hop into the inquiry flow).
 * No UTM params are invented for a visitor who arrived without any.
 */
export function buildAttributionQuery(
  vertical: VerticalSlug,
  sourcePage: string,
  incomingParams: Record<string, string | string[] | undefined>,
): string {
  const params = new URLSearchParams();
  params.set("vertical", vertical);
  params.set("source_page", sourcePage);

  for (const key of UTM_KEYS) {
    const value = first(incomingParams[key]);
    if (value) params.set(key, value);
  }

  return params.toString();
}
