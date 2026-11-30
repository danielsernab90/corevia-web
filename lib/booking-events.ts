/**
 * Lightweight bridge so chrome outside BookingProvider (Header / MobileMenu)
 * can open the shared booking modal while on /book-consultation.
 */

import { trackConsultationClick } from "@/lib/analytics/track";

export const OPEN_BOOKING_EVENT = "corevia:open-booking";

export function requestOpenBooking(source?: { currentTarget: EventTarget | null }) {
  if (typeof window === "undefined") return;
  trackConsultationClick(source?.currentTarget as Element | null | undefined);
  window.dispatchEvent(new CustomEvent(OPEN_BOOKING_EVENT));
}
