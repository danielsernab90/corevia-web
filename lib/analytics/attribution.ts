/**
 * Campaign attribution (first touch / latest touch) for CRM hand-off.
 *
 * Dependency-free (no `@/` aliases, no React) so it is shared by the browser,
 * the API route validator and the Node test runner.
 *
 * Privacy model
 * - Attribution is NEVER sent to Google Analytics. GA4 already attributes
 *   sessions from the URL itself; this data exists only so a lead stored by
 *   our own backend can be tied to the campaign that produced it.
 * - Nothing is persisted until the visitor consents: UTM values, landing page
 *   and referring hostname need *analytics* consent; `fbclid` (an
 *   advertising click identifier) needs *advertising* consent. Withdrawing
 *   consent deletes the stored record.
 * - Only these fields are kept, each length-limited and charset-checked:
 *   utm_source, utm_medium, utm_campaign, utm_content, utm_term, utm_id,
 *   ad_id (advertisement/creative identifier), fbclid,
 *   landing_page (pathname only — no query string or fragment),
 *   referrer (external hostname only — never a full URL).
 *   No name, email, phone or IP is ever stored here.
 * - The record expires after ATTRIBUTION_MAX_AGE_DAYS.
 */

export const ATTRIBUTION_STORAGE_KEY = "corevia_attribution";
export const ATTRIBUTION_VERSION = 1;
export const ATTRIBUTION_MAX_AGE_DAYS = 90;
const ATTRIBUTION_MAX_AGE_MS = ATTRIBUTION_MAX_AGE_DAYS * 24 * 60 * 60 * 1000;

export const UTM_PARAMS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  // Campaign and advertisement identifiers supplied by the ad platform.
  "utm_id",
  "ad_id",
] as const;

export type UtmParam = (typeof UTM_PARAMS)[number];

export type AttributionTouch = {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  utm_id?: string;
  ad_id?: string;
  fbclid?: string;
  /** Pathname of the page the visit started on (no query string). */
  landing_page?: string;
  /** Hostname of the external referring site, or undefined for direct. */
  referrer?: string;
  /** Epoch ms of the visit. */
  ts: number;
};

export type Attribution = {
  first: AttributionTouch;
  latest: AttributionTouch;
};

export type StoredAttribution = Attribution & { v: number };

export type AttributionConsent = { analytics: boolean; advertising: boolean };

const UTM_VALUE = /^[\p{L}\p{N} _.~+:/|()\-]{1,100}$/u;
const FBCLID_VALUE = /^[A-Za-z0-9_-]{8,300}$/;
const HOSTNAME_VALUE = /^[a-z0-9.-]{1,100}$/;
const PATH_VALUE = /^\/[A-Za-z0-9\-._~/%]{0,150}$/;

function cleanUtm(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!UTM_VALUE.test(trimmed)) return undefined;
  if (trimmed.includes("@")) return undefined;
  if (/\d[\d\s().+-]{6,}\d/.test(trimmed)) return undefined; // phone-like
  return trimmed;
}

function cleanFbclid(value: unknown): string | undefined {
  return typeof value === "string" && FBCLID_VALUE.test(value.trim())
    ? value.trim()
    : undefined;
}

function cleanHost(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const host = value.trim().toLowerCase();
  return HOSTNAME_VALUE.test(host) && host.includes(".") ? host : undefined;
}

function cleanPath(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const path = value.trim().split(/[?#]/)[0];
  return PATH_VALUE.test(path) ? path : undefined;
}

/** Validate/normalise one touch (from storage or from an API request body). */
export function sanitizeTouch(raw: unknown): AttributionTouch | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const input = raw as Record<string, unknown>;
  const ts = typeof input.ts === "number" && input.ts > 0 ? input.ts : null;
  if (ts === null) return null;

  const touch: AttributionTouch = { ts };
  for (const key of UTM_PARAMS) {
    const value = cleanUtm(input[key]);
    if (value) touch[key] = value;
  }
  const fbclid = cleanFbclid(input.fbclid);
  if (fbclid) touch.fbclid = fbclid;
  const landing = cleanPath(input.landing_page);
  if (landing) touch.landing_page = landing;
  const referrer = cleanHost(input.referrer);
  if (referrer) touch.referrer = referrer;
  return touch;
}

/** Validate an attribution object from an untrusted source (e.g. API body). */
export function sanitizeAttribution(raw: unknown): Attribution | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const input = raw as Record<string, unknown>;
  const first = sanitizeTouch(input.first);
  const latest = sanitizeTouch(input.latest);
  if (!first && !latest) return null;
  return { first: (first ?? latest)!, latest: (latest ?? first)! };
}

type CaptureInput = {
  /** Full current URL (`window.location.href`). */
  href: string;
  /** `document.referrer` ("" when direct). */
  referrer?: string;
  now?: number;
};

/** True when the touch carries campaign data or an external referrer. */
export function isMarketingTouch(touch: AttributionTouch): boolean {
  return (
    UTM_PARAMS.some((key) => Boolean(touch[key])) ||
    Boolean(touch.fbclid) ||
    Boolean(touch.referrer)
  );
}

/**
 * Describe the visit that is starting right now. Pure: reads nothing from the
 * browser, stores nothing. Returns null when the URL is unusable.
 */
export function captureTouch({ href, referrer = "", now = Date.now() }: CaptureInput): AttributionTouch | null {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }

  const raw: Record<string, unknown> = { ts: now, landing_page: url.pathname };
  for (const key of UTM_PARAMS) raw[key] = url.searchParams.get(key) ?? undefined;
  raw.fbclid = url.searchParams.get("fbclid") ?? undefined;

  if (referrer) {
    try {
      const refHost = new URL(referrer).hostname.toLowerCase();
      const ownHost = url.hostname.toLowerCase();
      const sameSite =
        refHost === ownHost ||
        refHost.replace(/^www\./, "") === ownHost.replace(/^www\./, "");
      if (!sameSite) raw.referrer = refHost;
    } catch {
      // ignore malformed referrer
    }
  }

  return sanitizeTouch(raw);
}

/** Remove what the visitor has not consented to store. */
export function applyConsent(touch: AttributionTouch, consent: AttributionConsent): AttributionTouch | null {
  if (!consent.analytics && !consent.advertising) return null;
  const allowed: AttributionTouch = { ts: touch.ts };
  if (consent.analytics) {
    for (const key of UTM_PARAMS) {
      if (touch[key]) allowed[key] = touch[key];
    }
    if (touch.landing_page) allowed.landing_page = touch.landing_page;
    if (touch.referrer) allowed.referrer = touch.referrer;
  }
  if (consent.advertising && touch.fbclid) allowed.fbclid = touch.fbclid;
  return allowed;
}

/**
 * Merge a new visit into the stored record.
 * - first touch: set once and never overwritten (until expiry).
 * - latest touch: replaced only by a visit that carries campaign data or an
 *   external referrer, so a later direct/internal visit does not erase the
 *   campaign that actually brought the lead.
 */
export function mergeAttribution(
  existing: Attribution | null,
  touch: AttributionTouch
): Attribution {
  if (!existing) return { first: touch, latest: touch };
  // Same visit seen again (e.g. advertising consent granted after analytics
  // consent): fill in the newly permitted fields instead of treating it as a
  // new touch.
  const sameVisit = (a: AttributionTouch) => a.ts === touch.ts;
  return {
    first: sameVisit(existing.first) ? { ...existing.first, ...touch } : existing.first,
    latest: sameVisit(existing.latest)
      ? { ...existing.latest, ...touch }
      : isMarketingTouch(touch)
        ? touch
        : existing.latest,
  };
}

export function parseStoredAttribution(
  raw: string | null | undefined,
  now: number = Date.now()
): Attribution | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Partial<StoredAttribution> | null;
    if (!data || data.v !== ATTRIBUTION_VERSION) return null;
    const parsed = sanitizeAttribution(data);
    if (!parsed) return null;
    if (now - parsed.first.ts >= ATTRIBUTION_MAX_AGE_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------ browser side */

type AttributionWindow = {
  localStorage?: Storage;
  location?: Location;
  document?: { referrer?: string };
};

function browser(): AttributionWindow | null {
  return (globalThis as { window?: AttributionWindow }).window ?? null;
}

export function readAttribution(now: number = Date.now()): Attribution | null {
  try {
    return parseStoredAttribution(
      browser()?.localStorage?.getItem(ATTRIBUTION_STORAGE_KEY),
      now
    );
  } catch {
    return null;
  }
}

export function clearAttribution() {
  try {
    browser()?.localStorage?.removeItem(ATTRIBUTION_STORAGE_KEY);
  } catch {
    // storage unavailable
  }
}

/**
 * Persist this page load's touch, honouring consent. Without any consent it
 * stores nothing (and removes any previous record). Never throws.
 */
export function persistAttribution(
  touch: AttributionTouch | null,
  consent: AttributionConsent | null,
  now: number = Date.now()
): Attribution | null {
  try {
    if (!consent || (!consent.analytics && !consent.advertising)) {
      clearAttribution();
      return null;
    }
    const existing = readAttribution(now);
    const allowed = touch ? applyConsent(touch, consent) : null;
    const merged = allowed ? mergeAttribution(existing, allowed) : existing;
    if (!merged) return null;
    browser()?.localStorage?.setItem(
      ATTRIBUTION_STORAGE_KEY,
      JSON.stringify({ v: ATTRIBUTION_VERSION, ...merged })
    );
    return merged;
  } catch {
    return null;
  }
}

/** Snapshot of the visit that is happening now (browser only). */
export function captureCurrentTouch(): AttributionTouch | null {
  const w = browser();
  if (!w?.location) return null;
  return captureTouch({ href: w.location.href, referrer: w.document?.referrer });
}
