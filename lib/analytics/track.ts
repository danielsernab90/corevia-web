import { getButtonLocation } from "./cta-location";
import { trackConsultationScheduled } from "./meta-pixel";
import {
  CTA_NAMES,
  getPageContext,
  pushGtmEvent,
  type GtmEventParams,
} from "./gtm-events";

/**
 * Small typed helpers for events that are not simple link clicks.
 * UI code calls these; it never touches the dataLayer directly.
 *
 * Link-based events (whatsapp_click, phone_click, email_click, demo_click and
 * link CTAs) are handled by the single delegated listener in
 * `components/analytics/analytics-tracker.tsx`.
 */

function currentPathname(): string {
  return typeof window === "undefined" ? "/" : window.location.pathname;
}

/** `page_path`, `page_language` and the `button_location` of `source`. */
function context(source?: Element | null): GtmEventParams {
  const pathname = currentPathname();
  return {
    ...getPageContext(pathname),
    button_location: getButtonLocation(source, pathname),
  };
}

/**
 * Fire only after the server confirmed the inquiry was stored.
 * `eventId` should be the submission id that was sent to the server, so the
 * browser event and any future server-side event share one deduplication key.
 * `serviceName` is set only when the visitor selected a single, known service.
 */
export function trackGenerateLead(
  source?: Element | null,
  eventId?: string,
  serviceName?: string
) {
  pushGtmEvent("generate_lead", {
    ...context(source),
    contact_method: "form",
    cta_name: CTA_NAMES.CONTACT_FORM,
    service_name: serviceName,
    event_id: eventId,
  });
}

/** First interaction with a form instance (call at most once per instance). */
export function trackFormStart(source?: Element | null) {
  pushGtmEvent("form_start", {
    ...context(source),
    contact_method: "form",
    cta_name: CTA_NAMES.CONTACT_FORM,
  });
}

/** A visitor deliberately chose another language (never an automatic default). */
export function trackLanguageSwitch(
  previousLanguage: string,
  selectedLanguage: string,
  source?: Element | null
) {
  pushGtmEvent("language_switch", {
    ...context(source),
    previous_language: previousLanguage,
    selected_language: selectedLanguage,
  });
}

/** A visitor meaningfully viewed a service card (see ServiceViewObserver). */
export function trackViewService(serviceName: string) {
  pushGtmEvent("view_service", {
    ...getPageContext(currentPathname()),
    service_name: serviceName,
  });
}

/** CTA buttons that do not render a link (they open a modal). */
export function trackCtaClick(ctaName: string, source?: Element | null) {
  const pathname = currentPathname();
  const projectMatch = pathname.match(/\/work\/([^/?#]+)/);
  pushGtmEvent("cta_click", {
    ...context(source),
    cta_name: ctaName,
    project_name: projectMatch?.[1],
  });
}

/** Booking buttons (they open a modal, so there is no link to inspect). */
export function trackConsultationClick(source?: Element | null) {
  trackCtaClick(CTA_NAMES.START_PROJECT, source);
}

/**
 * A consultation booking CONFIRMED by the scheduler (Calendly postMessage
 * `calendly.event_scheduled`). Meta `Schedule`, once per booking, only with
 * advertising consent. Opening the scheduler never reaches this function.
 */
export function trackScheduleConfirmed(bookingKey?: string | null) {
  trackConsultationScheduled({ bookingKey, pagePath: currentPathname() });
}
