/**
 * Typed Google Tag Manager dataLayer events for CoreVia.
 *
 * This module is intentionally dependency-free (no `@/` aliases, no React) so
 * it runs unchanged in the browser, in the Node test runner, and in scripts.
 *
 * Contract:
 * - Events are pushed to the GTM `dataLayer` as `{ event, ...params }`.
 *   GTM (the container id comes from NEXT_PUBLIC_GTM_ID) owns the GA4 Google tag; nothing here loads
 *   gtag.js or talks to Google directly. A dataLayer push alone does NOT reach
 *   GA4: each event needs a GTM trigger + GA4 event tag (docs/analytics).
 * - Only allowlisted, non-personal parameters are ever sent. Values that look
 *   like an email address, a phone number, a URL, or a query string are
 *   dropped before the push.
 * - Every pushed event carries a unique `event_id` (browser/server
 *   deduplication key for future Meta Pixel + Conversions API; never PII).
 * - Tracking must never affect UX: every public function is wrapped so it
 *   cannot throw, and nothing here delays navigation.
 */

export const GTM_EVENTS = [
  "view_service",
  "view_portfolio",
  "demo_click",
  "language_switch",
  "cta_click",
  "whatsapp_click",
  "phone_click",
  "email_click",
  "form_start",
  "generate_lead",
] as const;

export type GtmEventName = (typeof GTM_EVENTS)[number];

export type ContactMethod = "whatsapp" | "phone" | "email" | "form";

export type GtmEventParams = {
  /** Current route (pathname only — never a query string or fragment). */
  page_path?: string;
  /** Current site language (`en` | `es`). */
  page_language?: string;
  /** Stable, locale-independent service key (e.g. `aiAutomation`). */
  service_name?: string;
  /** Stable portfolio project id (registry slug, identical in EN and ES). */
  project_name?: string;
  /** Where the interaction happened — see BUTTON_LOCATIONS. */
  button_location?: string;
  contact_method?: ContactMethod;
  /** Hostname only — never the full URL, phone number or message. */
  destination_domain?: string;
  /** Stable CTA identifier (e.g. `book_consultation`, `instagram`). */
  cta_name?: string;
  previous_language?: string;
  selected_language?: string;
  /** Unique event identifier (deduplication key). Generated when omitted. */
  event_id?: string;
};

/** The only parameter keys that may reach the dataLayer. */
export const ALLOWED_PARAM_KEYS = [
  "page_path",
  "page_language",
  "service_name",
  "project_name",
  "button_location",
  "contact_method",
  "destination_domain",
  "cta_name",
  "previous_language",
  "selected_language",
  "event_id",
] as const satisfies readonly (keyof GtmEventParams)[];

export type GtmPayload = { event: GtmEventName } & GtmEventParams;

const LOCALES = ["en", "es"];
const MAX_VALUE_LENGTH = 100;

/** Locations used for `button_location` (every one of them exists on the site). */
export const BUTTON_LOCATIONS = [
  "floating_button",
  "hero",
  "navigation",
  "footer",
  "contact_section",
  "service_page",
  "portfolio_page",
  "booking_modal",
  "page_content",
] as const;
export type ButtonLocation = (typeof BUTTON_LOCATIONS)[number];

/** Stable `cta_name` values (snake_case identifiers, never visible text). */
export const CTA_NAMES = {
  START_PROJECT: "start_project",
  SCHEDULE_CONSULTATION: "schedule_consultation",
  REQUEST_QUOTE: "request_quote",
  EXPLORE_SERVICES: "explore_services",
  VIEW_PORTFOLIO: "view_portfolio",
  CONTACT_US: "contact_us",
  VIEW_DEMO: "view_demo",
  CONTACT_WHATSAPP: "contact_whatsapp",
  CONTACT_PHONE: "contact_phone",
  CONTACT_EMAIL: "contact_email",
  CONTACT_FORM: "contact_form",
  SOCIAL_INSTAGRAM: "social_instagram",
  SOCIAL_FACEBOOK: "social_facebook",
} as const;

/** Per-parameter shape checks, applied on top of the generic PII filter. */
const STABLE_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
const VALUE_SHAPES: Partial<Record<keyof GtmEventParams, RegExp>> = {
  page_path: /^\/[A-Za-z0-9\-._~/%]{0,150}$/,
  page_language: /^[a-z]{2}$/,
  previous_language: /^[a-z]{2}$/,
  selected_language: /^[a-z]{2}$/,
  service_name: STABLE_ID,
  project_name: STABLE_ID,
  button_location: STABLE_ID,
  contact_method: /^(whatsapp|phone|email|form)$/,
  cta_name: STABLE_ID,
  destination_domain: /^[a-z0-9.-]{1,100}$/,
};
const EVENT_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

/** Portfolio lookup passed from the server: project names and live-site hosts. */
export type PortfolioAnalyticsIndex = {
  /** prototypeId → canonical (English) project name. */
  projects: Record<string, string>;
  /** live-site hostname → prototypeId. */
  hosts: Record<string, string>;
};

/* ------------------------------------------------------------------ safety */

/**
 * True when a value could carry personal data or sensitive URL content.
 * Deliberately conservative: a dropped parameter is cheaper than a leak.
 */
export function looksSensitive(value: string): boolean {
  if (value.includes("@")) return true; // email-like
  if (/[?#=]/.test(value)) return true; // query string / fragment
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) return true; // full URL
  if (/^(tel|mailto|sms):/i.test(value)) return true;
  if (/\d[\d\s().+-]{6,}\d/.test(value)) return true; // phone-like digit run
  return false;
}

export function isValidEventId(value: unknown): value is string {
  return typeof value === "string" && EVENT_ID_PATTERN.test(value);
}

/** Unique identifier for one event occurrence (UUID, with a safe fallback). */
export function createEventId(): string {
  try {
    const c = (globalThis as { crypto?: Crypto }).crypto;
    if (c && typeof c.randomUUID === "function") return c.randomUUID();
  } catch {
    // fall through
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/** Keep allowlisted, short, non-sensitive string values only. */
export function sanitizeParams(params: GtmEventParams = {}): GtmEventParams {
  const clean: Record<string, string> = {};
  for (const key of ALLOWED_PARAM_KEYS) {
    const raw = params[key];
    if (typeof raw !== "string") continue;
    const value = raw.trim();
    if (!value || value.length > MAX_VALUE_LENGTH) continue;
    if (key === "event_id") {
      // UUIDs contain long digit runs, so use a strict format check instead.
      if (isValidEventId(value)) clean[key] = value;
      continue;
    }
    if (looksSensitive(value)) continue;
    const shape = VALUE_SHAPES[key];
    if (shape && !shape.test(value)) continue;
    clean[key] = value;
  }
  return clean as GtmEventParams;
}

/**
 * Build the exact object pushed to the dataLayer.
 *
 * GTM keeps dataLayer keys in its data model between pushes, so every
 * allowlisted key that is not part of this event is explicitly reset to
 * `undefined`. That stops, for example, a previous `service_name` from leaking
 * onto a later `language_switch`.
 */
export function buildPayload(
  event: GtmEventName,
  params: GtmEventParams = {}
): GtmPayload {
  const clean = sanitizeParams(params);
  const payload: Record<string, unknown> = { event };
  for (const key of ALLOWED_PARAM_KEYS) {
    payload[key] = clean[key];
  }
  return payload as GtmPayload;
}

/* -------------------------------------------------------------------- push */

/**
 * Other destinations (the consent-gated Meta Pixel) subscribe here instead of
 * re-implementing click classification. A listener receives every payload that
 * was actually pushed — after sanitising and duplicate suppression — with the
 * same `event_id`, so browser events can later be deduplicated against
 * server-side events. Listeners can never break or delay the push.
 */
export type GtmEventListener = (payload: GtmPayload) => void;
const listeners = new Set<GtmEventListener>();

export function subscribeToGtmEvents(listener: GtmEventListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

type DataLayerWindow = { dataLayer?: unknown[] };

/**
 * An identical event (same name and parameters) inside this window is a
 * duplicate of the same interaction (double dispatch, double tap) and is
 * dropped. Deliberate repeats further apart are still counted.
 */
export const DUPLICATE_WINDOW_MS = 400;
let lastPush: { key: string; at: number } | null = null;

/** Test helper: forget the last push. */
export function resetPushGuard() {
  lastPush = null;
}

/**
 * Push one event to the GTM dataLayer. Never throws, never blocks.
 * Returns the pushed payload, or null when nothing was pushed (server render,
 * dataLayer unavailable, or a duplicate within DUPLICATE_WINDOW_MS).
 */
export function pushGtmEvent(
  event: GtmEventName,
  params: GtmEventParams = {}
): GtmPayload | null {
  try {
    const target = (globalThis as { window?: DataLayerWindow }).window;
    if (!target) return null;
    const payload = buildPayload(event, {
      ...params,
      event_id: isValidEventId(params.event_id) ? params.event_id : createEventId(),
    });
    const { event_id: _eventId, ...identity } = payload;
    void _eventId;
    const key = JSON.stringify(identity);
    const now = Date.now();
    if (lastPush && lastPush.key === key && now - lastPush.at < DUPLICATE_WINDOW_MS) {
      return null;
    }
    lastPush = { key, at: now };
    target.dataLayer = target.dataLayer ?? [];
    target.dataLayer.push(payload);
    for (const listener of listeners) {
      try {
        listener(payload);
      } catch {
        // A destination failing must never affect the page or other listeners.
      }
    }
    return payload;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------ page context */

/** Strip a leading `/en` or `/es` segment. */
export function stripLocale(pathname: string): string {
  const match = pathname.match(/^\/(en|es)(?=\/|$)/);
  const rest = match ? pathname.slice(match[0].length) : pathname;
  return rest === "" ? "/" : rest;
}

export function getPageLocale(pathname: string): string | undefined {
  const match = pathname.match(/^\/(en|es)(?=\/|$)/);
  return match && LOCALES.includes(match[1]) ? match[1] : undefined;
}

/** Project id for `/en/work/summit` → `summit`, otherwise undefined. */
export function getProjectIdFromPath(pathname: string): string | undefined {
  const match = stripLocale(pathname).match(/^\/work\/([^/]+)\/?$/);
  return match?.[1];
}

/** `page_path` + `page_language` for the current route (pathname only). */
export function getPageContext(pathname: string): GtmEventParams {
  const path = pathname.split(/[?#]/)[0] || "/";
  return {
    page_path: path,
    page_language: getPageLocale(path),
  };
}

/* ---------------------------------------------------------- link classifier */

const WHATSAPP_HOSTS = new Set([
  "wa.me",
  "api.whatsapp.com",
  "web.whatsapp.com",
  "whatsapp.com",
  "www.whatsapp.com",
]);

const SOCIAL_HOSTS: Record<string, string> = {
  "instagram.com": "instagram",
  "www.instagram.com": "instagram",
  "facebook.com": "facebook",
  "www.facebook.com": "facebook",
};

export type LinkClassification = {
  event: GtmEventName;
  params: GtmEventParams;
};

type ClassifyInput = {
  href: string;
  /** Origin of the current page, used to resolve relative links. */
  pageOrigin: string;
  portfolio?: PortfolioAnalyticsIndex;
  /** From `data-analytics-service` on the clicked link (stable service id). */
  service?: { name?: string };
  /** From `data-analytics-cta` on the clicked link (explicit CTA name). */
  cta?: string;
  /** Project id when the visitor is on a project page (for `cta_click`). */
  currentProjectId?: string;
};

/**
 * Map a clicked link to AT MOST ONE event, so one interaction can never be
 * double-counted. Only the destination *domain* is ever reported — never the
 * full URL, query string, phone number or the WhatsApp pre-filled message.
 *
 * Same-origin links are `cta_click` only when they are an explicit CTA
 * (`data-analytics-cta`) or lead to the consultation page; ordinary navigation
 * links are not counted.
 */
export function classifyLinkClick(input: ClassifyInput): LinkClassification[] {
  let url: URL;
  try {
    url = new URL(input.href, input.pageOrigin);
  } catch {
    return [];
  }

  if (url.protocol === "tel:") {
    return [
      {
        event: "phone_click",
        params: { contact_method: "phone", cta_name: CTA_NAMES.CONTACT_PHONE },
      },
    ];
  }
  if (url.protocol === "mailto:") {
    return [
      {
        event: "email_click",
        params: { contact_method: "email", cta_name: CTA_NAMES.CONTACT_EMAIL },
      },
    ];
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return [];

  const host = url.hostname.toLowerCase();

  if (WHATSAPP_HOSTS.has(host)) {
    return [
      {
        event: "whatsapp_click",
        params: {
          contact_method: "whatsapp",
          destination_domain: host,
          cta_name: CTA_NAMES.CONTACT_WHATSAPP,
        },
      },
    ];
  }

  if (SOCIAL_HOSTS[host]) {
    return [
      {
        event: "cta_click",
        params: { cta_name: `social_${SOCIAL_HOSTS[host]}`, destination_domain: host },
      },
    ];
  }

  const projectId = input.portfolio?.hosts[host];
  if (projectId) {
    return [
      {
        event: "demo_click",
        params: {
          project_name: projectId,
          destination_domain: host,
          cta_name: CTA_NAMES.VIEW_DEMO,
        },
      },
    ];
  }

  const sameOrigin = url.origin === new URL(input.pageOrigin).origin;
  if (!sameOrigin) return [];

  const isBooking =
    stripLocale(url.pathname).replace(/\/$/, "") === "/book-consultation";
  const ctaName =
    input.cta ?? (isBooking ? CTA_NAMES.SCHEDULE_CONSULTATION : undefined);
  if (!ctaName) return [];

  return [
    {
      event: "cta_click",
      params: {
        cta_name: ctaName,
        service_name: input.service?.name,
        project_name: input.currentProjectId,
      },
    },
  ];
}
