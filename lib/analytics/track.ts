import { getCtaLocation } from "./cta-location";
import { getPageContext, pushGtmEvent } from "./gtm-events";

/**
 * Small typed helpers for events that are not simple link clicks.
 * UI code calls these; it never touches the dataLayer directly.
 */

function currentPathname(): string {
  return typeof window === "undefined" ? "/" : window.location.pathname;
}

/** Fire only after the server confirmed the inquiry was stored. */
export function trackGenerateLead(source?: Element | null) {
  pushGtmEvent("generate_lead", {
    ...getPageContext(currentPathname()),
    contact_method: "form",
    cta_location: getCtaLocation(source) ?? "consultation_form",
  });
}

export function trackLanguageSwitch(fromLocale: string, toLocale: string) {
  pushGtmEvent("language_switch", {
    ...getPageContext(currentPathname()),
    from_locale: fromLocale,
    to_locale: toLocale,
    cta_location: "language_switcher",
  });
}

/** Booking buttons (they open a modal, so there is no link to inspect). */
export function trackConsultationClick(source?: Element | null) {
  pushGtmEvent("consultation_click", {
    ...getPageContext(currentPathname()),
    cta_location: getCtaLocation(source),
  });
}
