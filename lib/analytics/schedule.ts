/**
 * Calendly booking-confirmation parsing (dependency-free).
 *
 * The consultation flow embeds Calendly in an iframe. Calendly announces a
 * completed booking with `window.postMessage({ event: "calendly.event_scheduled",
 * payload: { event: { uri }, invitee: { uri } } })`. Only that message — from a
 * genuine calendly.com origin — counts as a confirmed booking. Opening the
 * scheduler, browsing days or picking a time slot (`calendly.date_and_time_selected`)
 * do not.
 */

export const CALENDLY_SCHEDULED_EVENT = "calendly.event_scheduled";

/** Exactly calendly.com or one of its subdomains, over https. */
export function isCalendlyOrigin(origin: unknown): boolean {
  if (typeof origin !== "string") return false;
  try {
    const url = new URL(origin);
    return (
      url.protocol === "https:" &&
      (url.hostname === "calendly.com" || url.hostname.endsWith(".calendly.com"))
    );
  } catch {
    return false;
  }
}

export type CalendlyScheduled = {
  /** Opaque Calendly event id used only to avoid double counting; never sent to Meta. */
  bookingKey: string | null;
};

/** Returns a result only for a genuine, confirmed-booking message. */
export function parseCalendlyScheduled(
  origin: unknown,
  data: unknown
): CalendlyScheduled | null {
  if (!isCalendlyOrigin(origin)) return null;
  if (!data || typeof data !== "object") return null;
  const message = data as { event?: unknown; payload?: { event?: { uri?: unknown } } };
  if (message.event !== CALENDLY_SCHEDULED_EVENT) return null;

  const uri = message.payload?.event?.uri;
  const id = typeof uri === "string" ? uri.split("/").filter(Boolean).pop() : undefined;
  return { bookingKey: id && /^[A-Za-z0-9_-]{8,80}$/.test(id) ? id : null };
}
