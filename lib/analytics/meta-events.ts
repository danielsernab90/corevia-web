/**
 * Meta Pixel + Conversions API (CAPI) preparation — INERT.
 *
 * Nothing in the website imports this module, no Meta script is loaded and no
 * request is ever sent. It defines the architecture so enabling Meta later is
 * configuration plus one adapter, not a redesign:
 *
 *   Browser (Pixel, after ADVERTISING consent)  ──┐   same `event_id`
 *   Server  (CAPI, from /api/inquiry etc.)       ──┴─► Meta deduplicates
 *
 * Rules
 * - Active only when `NEXT_PUBLIC_META_PIXEL_ID` is a real numeric id. CAPI
 *   additionally needs `META_CONVERSIONS_API_ACCESS_TOKEN`. No ids/tokens are
 *   defined in the repository.
 * - Browser Pixel events require *advertising* consent; analytics consent is
 *   not enough. Without consent nothing is sent.
 * - Payloads here carry no personal data. Advanced-matching fields (email,
 *   phone) would be hashed server-side at send time and are never built here.
 * - `Lead` is for a backend-confirmed inquiry only — never a WhatsApp open.
 */

import type { GtmEventName, GtmEventParams } from "./gtm-events.ts";

export const META_ENV = {
  pixelId: "NEXT_PUBLIC_META_PIXEL_ID",
  accessToken: "META_CONVERSIONS_API_ACCESS_TOKEN",
  testEventCode: "META_TEST_EVENT_CODE",
} as const;

export type MetaEventName = "PageView" | "ViewContent" | "Contact" | "Lead";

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
    content_type?: "service" | "project";
    content_ids?: string[];
    contact_method?: string;
    content_category?: string;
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
    custom.content_type = "service";
    custom.content_ids = [params.service_name];
  }
  if (event === "view_portfolio" && params.project_name) {
    custom.content_type = "project";
    custom.content_ids = [params.project_name];
  }
  if (params.contact_method) custom.contact_method = params.contact_method;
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
