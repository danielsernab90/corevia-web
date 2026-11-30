import { stripLocale, type ButtonLocation } from "./gtm-events.ts";

/**
 * Locale-independent label for where on the page an interaction happened.
 *
 * Site chrome and modals carry an explicit `data-analytics-location` marker
 * (header, footer, mobile_menu, booking_modal). Bare <header>/<footer>/dialog
 * tags are NOT used: pages contain their own semantic <header> elements and
 * the mobile menu is also a dialog. Otherwise the enclosing section's stable
 * heading id is used — never visible, translated text.
 */
export function getCtaLocation(element: Element | null | undefined): string | undefined {
  if (!element || typeof element.closest !== "function") return undefined;

  const explicit = element
    .closest("[data-analytics-location]")
    ?.getAttribute("data-analytics-location");
  if (explicit) return explicit;

  const section = element.closest("section");
  const labelledBy = section?.getAttribute("aria-labelledby");
  if (labelledBy) return labelledBy;
  if (section?.id) return section.id;

  return "main";
}

/**
 * Reporting vocabulary for `button_location` (see BUTTON_LOCATIONS).
 *
 * `getCtaLocation` finds the raw, stable place marker; this maps it to the
 * small fixed set used in GA4 so reports are not fragmented by section ids:
 * - site chrome → `navigation` (header, mobile menu) / `footer`
 * - the floating WhatsApp button → `floating_button`
 * - any hero section → `hero`
 * - the booking dialog → `booking_modal`; the contact form → `contact_section`
 * - everything else → the page it is on (`service_page`, `portfolio_page`,
 *   `contact_section`) or `page_content`.
 */
const MARKER_TO_LOCATION: Record<string, ButtonLocation> = {
  header: "navigation",
  mobile_menu: "navigation",
  footer: "footer",
  floating_button: "floating_button",
  booking_modal: "booking_modal",
  contact_form: "contact_section",
};

export function getButtonLocation(
  element: Element | null | undefined,
  pathname: string
): ButtonLocation {
  const raw = getCtaLocation(element);
  if (raw && MARKER_TO_LOCATION[raw]) return MARKER_TO_LOCATION[raw];
  if (raw && /hero/i.test(raw)) return "hero";

  const path = stripLocale(pathname.split(/[?#]/)[0] || "/").replace(/\/$/, "") || "/";
  if (path === "/contact") return "contact_section";
  if (path === "/services") return "service_page";
  if (path === "/work" || path.startsWith("/work/")) return "portfolio_page";
  return "page_content";
}
