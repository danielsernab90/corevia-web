/**
 * Typed Google Tag Manager dataLayer events for CoreVia.
 *
 * This module is intentionally dependency-free (no `@/` aliases, no React) so
 * it runs unchanged in the browser, in the Node test runner, and in scripts.
 *
 * Contract:
 * - Events are pushed to the GTM `dataLayer` as `{ event, ...params }`.
 *   GTM (the container id comes from NEXT_PUBLIC_GTM_ID) owns the GA4 Google tag; nothing here loads
 *   gtag.js or talks to Google directly.
 * - Only allowlisted, non-personal parameters are ever sent. Values that look
 *   like an email address, a phone number, a URL, or a query string are
 *   dropped before the push.
 * - Tracking must never affect UX: every public function is wrapped so it
 *   cannot throw, and nothing here delays navigation.
 */

export const GTM_EVENTS = [
  "whatsapp_click",
  "phone_click",
  "email_click",
  "generate_lead",
  "consultation_click",
  "portfolio_project_view",
  "portfolio_live_site_click",
  "service_click",
  "language_switch",
  "social_click",
] as const;

export type GtmEventName = (typeof GTM_EVENTS)[number];

export type PageType =
  | "home"
  | "services"
  | "work"
  | "project"
  | "about"
  | "contact"
  | "book_consultation"
  | "privacy"
  | "terms"
  | "empezar"
  | "referral"
  | "other";

export type ContactMethod = "whatsapp" | "phone" | "email" | "form";

export type GtmEventParams = {
  page_locale?: string;
  page_type?: PageType;
  service_id?: string;
  service_name?: string;
  project_id?: string;
  project_name?: string;
  cta_location?: string;
  contact_method?: ContactMethod;
  destination_domain?: string;
  from_locale?: string;
  to_locale?: string;
  social_platform?: string;
};

/** The only parameter keys that may reach the dataLayer. */
export const ALLOWED_PARAM_KEYS = [
  "page_locale",
  "page_type",
  "service_id",
  "service_name",
  "project_id",
  "project_name",
  "cta_location",
  "contact_method",
  "destination_domain",
  "from_locale",
  "to_locale",
  "social_platform",
] as const satisfies readonly (keyof GtmEventParams)[];

export type GtmPayload = { event: GtmEventName } & GtmEventParams;

const LOCALES = ["en", "es"];
const MAX_VALUE_LENGTH = 100;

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

/** Keep allowlisted, short, non-sensitive string values only. */
export function sanitizeParams(params: GtmEventParams = {}): GtmEventParams {
  const clean: Record<string, string> = {};
  for (const key of ALLOWED_PARAM_KEYS) {
    const raw = params[key];
    if (typeof raw !== "string") continue;
    const value = raw.trim();
    if (!value || value.length > MAX_VALUE_LENGTH) continue;
    if (looksSensitive(value)) continue;
    clean[key] = value;
  }
  return clean as GtmEventParams;
}

/**
 * Build the exact object pushed to the dataLayer.
 *
 * GTM keeps dataLayer keys in its data model between pushes, so every
 * allowlisted key that is not part of this event is explicitly reset to
 * `undefined`. That stops, for example, a previous `service_id` from leaking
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

type DataLayerWindow = { dataLayer?: unknown[] };

/** Push one event to the GTM dataLayer. Never throws, never blocks. */
export function pushGtmEvent(
  event: GtmEventName,
  params: GtmEventParams = {}
): GtmPayload | null {
  try {
    const target = (globalThis as { window?: DataLayerWindow }).window;
    if (!target) return null;
    const payload = buildPayload(event, params);
    target.dataLayer = target.dataLayer ?? [];
    target.dataLayer.push(payload);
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

export function getPageType(pathname: string): PageType {
  const path = stripLocale(pathname).replace(/\/$/, "") || "/";
  if (path === "/") return "home";
  if (/^\/work\/[^/]+$/.test(path)) return "project";
  switch (path) {
    case "/services":
      return "services";
    case "/work":
      return "work";
    case "/about":
      return "about";
    case "/contact":
      return "contact";
    case "/book-consultation":
      return "book_consultation";
    case "/privacy":
      return "privacy";
    case "/terms":
      return "terms";
    case "/empezar":
      return "empezar";
    case "/referral":
      return "referral";
    default:
      return "other";
  }
}

/** Project id for `/en/work/summit` → `summit`, otherwise undefined. */
export function getProjectIdFromPath(pathname: string): string | undefined {
  const match = stripLocale(pathname).match(/^\/work\/([^/]+)\/?$/);
  return match?.[1];
}

export function getPageContext(pathname: string): GtmEventParams {
  return {
    page_locale: getPageLocale(pathname),
    page_type: getPageType(pathname),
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
  /** From `data-analytics-service-id` / `-name` on the clicked link. */
  service?: { id?: string; name?: string };
};

/**
 * Map a clicked link to zero or more events. Only the destination *domain* is
 * ever reported — never the full URL, query string, phone number or the
 * WhatsApp pre-filled message.
 */
export function classifyLinkClick(input: ClassifyInput): LinkClassification[] {
  let url: URL;
  try {
    url = new URL(input.href, input.pageOrigin);
  } catch {
    return [];
  }

  const results: LinkClassification[] = [];

  if (url.protocol === "tel:") {
    results.push({ event: "phone_click", params: { contact_method: "phone" } });
    return results;
  }
  if (url.protocol === "mailto:") {
    results.push({ event: "email_click", params: { contact_method: "email" } });
    return results;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return results;

  const host = url.hostname.toLowerCase();

  if (WHATSAPP_HOSTS.has(host)) {
    results.push({
      event: "whatsapp_click",
      params: { contact_method: "whatsapp", destination_domain: host },
    });
    return results;
  }

  if (SOCIAL_HOSTS[host]) {
    results.push({
      event: "social_click",
      params: { social_platform: SOCIAL_HOSTS[host], destination_domain: host },
    });
    return results;
  }

  const projectId = input.portfolio?.hosts[host];
  if (projectId) {
    results.push({
      event: "portfolio_live_site_click",
      params: {
        project_id: projectId,
        project_name: input.portfolio?.projects[projectId],
        destination_domain: host,
      },
    });
    return results;
  }

  const sameOrigin = url.origin === new URL(input.pageOrigin).origin;
  if (sameOrigin) {
    if (input.service?.id) {
      results.push({
        event: "service_click",
        params: { service_id: input.service.id, service_name: input.service.name },
      });
    }
    if (stripLocale(url.pathname).replace(/\/$/, "") === "/book-consultation") {
      results.push({ event: "consultation_click", params: {} });
    }
  }

  return results;
}
