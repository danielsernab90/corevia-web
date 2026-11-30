import { getCtaLocation } from "./cta-location";
import { getPageContext, pushGtmEvent } from "./gtm-events";

/**
 * Small typed helpers for events that are not simple link clicks.
 * UI code calls these; it never touches the dataLayer directly.
 *
 * Link-based events (whatsapp_click, phone_click, email_click, demo_click,
 * view_service and link CTAs) are handled by the single delegated listener in
 * `components/analytics/analytics-tracker.tsx`.
 */

function currentPathname(): string {
  return typeof window === "undefined" ? "/" : window.location.pathname;
}

/**
 * Fire only after the server confirmed the inquiry was stored.
 * `eventId` should be the submission id that was sent to the server, so the
 * browser event and any future server-side event share one deduplication key.
 */
export function trackGenerateLead(source?: Element | null, eventId?: string) {
  pushGtmEvent("generate_lead", {
    ...getPageContext(currentPathname()),
    contact_method: "form",
    button_location: getCtaLocation(source) ?? "consultation_form",
    event_id: eventId,
  });
}

/** First interaction with a form instance (call at most once per instance). */
export function trackFormStart(source?: Element | null) {
  pushGtmEvent("form_start", {
    ...getPageContext(currentPathname()),
    contact_method: "form",
    button_location: getCtaLocation(source) ?? "consultation_form",
  });
}

export function trackLanguageSwitch(previousLanguage: string, selectedLanguage: string) {
  pushGtmEvent("language_switch", {
    ...getPageContext(currentPathname()),
    previous_language: previousLanguage,
    selected_language: selectedLanguage,
    button_location: "language_switcher",
  });
}

/** CTA buttons that do not render a link (they open a modal). */
export function trackCtaClick(ctaName: string, source?: Element | null) {
  pushGtmEvent("cta_click", {
    ...getPageContext(currentPathname()),
    cta_name: ctaName,
    button_location: getCtaLocation(source),
  });
}

/** Booking buttons (they open a modal, so there is no link to inspect). */
export function trackConsultationClick(source?: Element | null) {
  trackCtaClick("book_consultation", source);
}
