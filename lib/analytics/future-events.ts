/**
 * Contracts for FUTURE server-originated conversion events.
 *
 * Nothing in this file sends data anywhere and nothing calls it from the
 * website today. It exists so CRM / payment / Meta integrations are built on
 * one agreed shape instead of ad-hoc payloads. See docs/analytics/README.md.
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
 * Planned mapping to Meta standard/custom events. Informational: enabling it
 * requires a real Pixel ID and Conversions API token supplied by the business.
 */
export const META_EVENT_MAP = {
  generate_lead: { metaEvent: "Lead", kind: "standard", channels: ["pixel", "capi"] },
  qualify_lead: { metaEvent: "QualifiedLead", kind: "custom", channels: ["capi"] },
  close_convert_lead: { metaEvent: "ClosedLead", kind: "custom", channels: ["capi"] },
  purchase: { metaEvent: "Purchase", kind: "standard", channels: ["capi"] },
} as const;
