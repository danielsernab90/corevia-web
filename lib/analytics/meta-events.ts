/**
 * Meta Pixel + Conversions API (CAPI) event model.
 *
 * Pure and dependency-free: it decides WHICH Meta event a website event
 * becomes and WHAT data it may carry. Loading the Pixel and sending happens in
 * `meta-pixel.ts` (browser) — and, later, in a server adapter for CAPI:
 *
 *   Browser (Pixel, after ADVERTISING consent)  ──┐   same `event_id`
 *   Server  (CAPI, from /api/inquiry etc.)       ──┴─► Meta deduplicates
 *
 * Rules
 * - Active only when `NEXT_PUBLIC_META_PIXEL_ID` is a real numeric id. CAPI
 *   additionally needs `META_CONVERSIONS_API_ACCESS_TOKEN` and is NOT active:
 *   no server-side sending exists in this repository.
 * - Browser Pixel events require *advertising* consent; analytics consent is
 *   not enough. Without consent nothing is sent.
 * - Payloads carry no personal data by construction (stable ids only). Advanced
 *   matching is off; email/phone are never built here.
 * - `Lead` is for a backend-confirmed inquiry only; `Schedule` only for a
 *   scheduler-confirmed booking; `Contact` is contact INTENT (a click), never
 *   proof of a conversation or sale.
 */

import type { GtmEventName, GtmEventParams } from "./gtm-events.ts";

export const META_ENV = {
  pixelId: "NEXT_PUBLIC_META_PIXEL_ID",
  accessToken: "META_CONVERSIONS_API_ACCESS_TOKEN",
  testEventCode: "META_TEST_EVENT_CODE",
} as const;

export type MetaEventName =
  | "PageView"
  | "ViewContent"
  | "Contact"
  | "Lead"
  | "Schedule";

/** Website event → Meta standard event. `PageView` is native to the Pixel. */
export const META_EVENT_MAP: Partial<Record<GtmEventName, MetaEventName>> = {
  view_service: "ViewContent",
  view_portfolio: "ViewContent",
  whatsapp_click: "Contact",
  phone_click: "Contact",
  email_click: "Contact",
  generate_lead: "Lead",
};

export type MetaConfig =
  | { enabled: false; reason: string }
  | {
      enabled: true;
      pixelId: string;
      /** Present only when CAPI can be used (server side). */
      conversionsApi: boolean;
      testEventCode?: string;
    };

type Env = Record<string, string | undefined>;

/** Read configuration from env. Disabled unless a numeric Pixel ID exists. */
export function getMetaConfig(env: Env = process.env as Env): MetaConfig {
  const pixelId = env[META_ENV.pixelId]?.trim();
  if (!pixelId) return { enabled: false, reason: "pixel id not configured" };
  if (!/^\d{8,20}$/.test(pixelId)) {
    return { enabled: false, reason: "pixel id is not numeric" };
  }
  const token = env[META_ENV.accessToken]?.trim();
  const testEventCode = env[META_ENV.testEventCode]?.trim();
  return {
    enabled: true,
    pixelId,
    conversionsApi: Boolean(token),
    testEventCode: testEventCode || undefined,
  };
}

/** Advertising consent is mandatory for Pixel and CAPI. */
export function canSendToMeta(
  config: MetaConfig,
  consent: { advertising: boolean }
): boolean {
  return config.enabled && consent.advertising === true;
}

export type MetaEventPayload = {
  event_name: MetaEventName;
  /** Identical in the Pixel call and the CAPI call → Meta deduplicates. */
  event_id: string;
  event_time: number;
  action_source: "website";
  event_source_url?: string;
  custom_data: {
    /** Stable, non-sensitive id (service id or portfolio project slug). */
    content_name?: string;
    content_category?: string;
    contact_method?: string;
  };
};

/**
 * Translate a website event into the Meta event it would produce. Returns
 * null for events Meta does not need (language switch, CTA clicks, …).
 * Contains no personal data by construction.
 */
export function buildMetaEvent(
  event: GtmEventName,
  params: GtmEventParams,
  options: { origin?: string; now?: number } = {}
): MetaEventPayload | null {
  const metaEvent = META_EVENT_MAP[event];
  if (!metaEvent || !params.event_id) return null;

  const custom: MetaEventPayload["custom_data"] = {};
  if (event === "view_service" && params.service_name) {
    custom.content_category = "service";
    custom.content_name = params.service_name;
  }
  if (event === "view_portfolio" && params.project_name) {
    custom.content_category = "portfolio_project";
    custom.content_name = params.project_name;
  }
  if (metaEvent === "Contact" && params.contact_method) {
    custom.contact_method = params.contact_method;
  }
  if (event === "generate_lead" && params.service_name) {
    custom.content_category = params.service_name;
  }

  return {
    event_name: metaEvent,
    event_id: params.event_id,
    event_time: Math.floor((options.now ?? Date.now()) / 1000),
    action_source: "website",
    event_source_url:
      options.origin && params.page_path ? `${options.origin}${params.page_path}` : undefined,
    custom_data: custom,
  };
}

/** A scheduler-confirmed consultation booking. `eventId` is the dedup key. */
export function buildScheduleEvent(
  eventId: string,
  options: { origin?: string; pagePath?: string; now?: number } = {}
): MetaEventPayload {
  return {
    event_name: "Schedule",
    event_id: eventId,
    event_time: Math.floor((options.now ?? Date.now()) / 1000),
    action_source: "website",
    event_source_url:
      options.origin && options.pagePath ? `${options.origin}${options.pagePath}` : undefined,
    custom_data: { content_name: "consultation" },
  };
}

/** Arguments for `fbq("track", name, data, { eventID })`. */
export type PixelCall = {
  name: MetaEventName;
  data: MetaEventPayload["custom_data"];
  eventId: string;
};

export function toPixelCall(payload: MetaEventPayload): PixelCall {
  return { name: payload.event_name, data: { ...payload.custom_data }, eventId: payload.event_id };
}

/** Pixel ids are numeric; anything else is treated as "not configured". */
export function parseMetaPixelId(value: string | undefined | null): string | null {
  const id = value?.trim();
  return id && /^\d{8,20}$/.test(id) ? id : null;
}

/**
 * The Pixel may only run on the real site. Previews (*.vercel.app), localhost
 * and any other host are rejected even if the Pixel id leaked into their
 * environment, so non-production traffic can never reach production analytics.
 */
export function isMetaHostAllowed(hostname: string, allowedHosts: readonly string[]): boolean {
  const host = hostname.trim().toLowerCase();
  return host !== "" && allowedHosts.some((allowed) => allowed.toLowerCase() === host);
}

/** `["corevia-software.com", "www.corevia-software.com"]` from the site origin. */
export function metaAllowedHostsFromSiteUrl(siteUrl: string): string[] {
  try {
    const host = new URL(siteUrl).hostname.toLowerCase();
    const bare = host.replace(/^www\./, "");
    return [bare, `www.${bare}`];
  } catch {
    return [];
  }
}
