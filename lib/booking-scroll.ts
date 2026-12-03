/**
 * Smoothly scroll to the embedded consultation booking section while
 * accounting for the sticky header and reduced-motion preferences.
 */
export const CONSULTATION_BOOKING_SECTION_ID = "consultation-booking";

export function scrollToConsultationBooking(
  sectionId: string = CONSULTATION_BOOKING_SECTION_ID
): void {
  if (typeof document === "undefined") return;

  const section = document.getElementById(sectionId);
  if (!section) return;

  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  section.scrollIntoView({
    behavior: reduceMotion ? "auto" : "smooth",
    block: "start",
  });

  const focusTarget =
    section.querySelector<HTMLElement>("[data-booking-focus]") ?? section;

  if (!focusTarget.hasAttribute("tabindex")) {
    focusTarget.tabIndex = -1;
  }

  window.requestAnimationFrame(() => {
    focusTarget.focus({ preventScroll: true });
  });
}
