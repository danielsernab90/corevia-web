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
