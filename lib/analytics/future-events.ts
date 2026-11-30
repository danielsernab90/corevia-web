/**
 * Contracts for FUTURE server-originated conversion events.
 *
 * Nothing in this file sends data anywhere and nothing calls it from the
 * website today. It exists so CRM / payment / Meta integrations are built on
 * one agreed shape instead of ad-hoc payloads. See docs/analytics/COREVIA_ANALYTICS_TRACKING.md.
 *
 * Hard rules
 * - These events are produced by a trusted backend ONLY when something really
 *   happened (a lead was qualified, a sale closed, a payment cleared). The
 *   browser must never emit them and they must never be simulated.
 * - No Meta Pixel ID, access token or any other credential is defined here.
 *   Tokens live in server-side environment variables only.
 * - No names, emails, phone numbers or message text. Anything needed for Meta
 *   advanced matching is hashed server-side at send time, never stored here.
 */

import type { Attribution } from "./attribution.ts";

export const FUTURE_CONVERSION_EVENTS = [
  "qualify_lead",
  "close_convert_lead",
  "purchase",
] as const;

export type FutureConversionEventName = (typeof FUTURE_CONVERSION_EVENTS)[number];

/** Where the event was observed. */
export type ConversionSource = "crm" | "payments";

export type FutureConversionEvent = {
  event: FutureConversionEventName;
  /**
   * Deduplication key. For events that mirror a browser event (generate_lead)
   * this MUST equal the browser `event_id`; for CRM-only stages use
   * `buildServerEventId`.
   */
  event_id: string;
  /** The inquiry id returned by /api/inquiry; ties every stage to one lead. */
  lead_id: string;
  /** ISO-8601 time the business event happened (not when it was sent). */
  occurred_at: string;
  source: ConversionSource;
  /** Only for `purchase` / `close_convert_lead` when a real amount exists. */
  value?: number;
  currency?: string;
  /** First/latest-touch campaign data captured with the original inquiry. */
  attribution?: Attribution;
};

/**
 * Deterministic id for a CRM stage: the same lead + stage always yields the
 * same id, so a retried server request deduplicates instead of double counting.
 */
export function buildServerEventId(
  event: FutureConversionEventName,
  leadId: string
): string {
  return `${event}_${leadId}`.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64);
}

/**
 * CRM record contract: the fields the CRM should hold per lead so that
 * campaign performance and revenue can be attributed later. This is the
 * agreed interface — the website supplies the "captured" group today (as text
 * in the Command Station message and in the internal notification email); the
 * "lifecycle" group is written by CRM staff/automation, never by the browser.
 *
 * `qualify_lead` / `close_convert_lead` may only be emitted from a real CRM
 * transition of `status`; they are never simulated.
 */
export type CrmLeadStatus = "new" | "qualified" | "proposal_sent" | "converted" | "lost";

export type CrmLeadRecord = {
  // Captured by the website at submission time (consent-gated).
  lead_id: string;
  created_at: string;
  lead_source?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  /** `ad_id` (or `utm_content`) identifying the ad creative. */
  ad_creative?: string;
  landing_page?: string;
  referrer?: string;
  service_of_interest?: string;
  contact_method: "form" | "whatsapp" | "phone" | "email";
  language: "en" | "es";
  // Lifecycle — owned by the CRM.
  status: CrmLeadStatus;
  qualified_at?: string;
  proposal_sent_at?: string;
  converted_at?: string;
  contract_value?: number;
  collected_revenue?: number;
  currency?: string;
};

/**
 * Flatten the FIRST touch (what originally brought the visitor) and the latest
 * touch into labelled lines for a CRM message/notes field. Pure; returns no
 * lines when the visitor did not consent to attribution capture.
 * `fbclid` is deliberately excluded (advertising identifier — email/CAPI only).
 */
export function buildCrmAttributionLines(attribution: Attribution | undefined | null): string[] {
  if (!attribution) return [];
  const describe = (label: string, touch: Attribution["first"]) => {
    const parts: string[] = [];
    if (touch.utm_source) parts.push(`source=${touch.utm_source}`);
    if (touch.utm_medium) parts.push(`medium=${touch.utm_medium}`);
    if (touch.utm_campaign) parts.push(`campaign=${touch.utm_campaign}`);
    if (touch.utm_content) parts.push(`content=${touch.utm_content}`);
    if (touch.utm_term) parts.push(`term=${touch.utm_term}`);
    if (touch.utm_id) parts.push(`campaign_id=${touch.utm_id}`);
    if (touch.ad_id) parts.push(`ad_id=${touch.ad_id}`);
    if (touch.referrer) parts.push(`referrer=${touch.referrer}`);
    if (touch.landing_page) parts.push(`landing=${touch.landing_page}`);
    return parts.length ? `${label}: ${parts.join(" ")}` : null;
  };
  const first = describe("First touch", attribution.first);
  const latest = describe("Latest touch", attribution.latest);
  const same = JSON.stringify({ ...attribution.first, ts: 0 }) ===
    JSON.stringify({ ...attribution.latest, ts: 0 });
  return [first, same ? null : latest].filter((line): line is string => Boolean(line));
}
