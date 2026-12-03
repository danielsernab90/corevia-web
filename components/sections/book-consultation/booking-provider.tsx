"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { trackConsultationClick } from "@/lib/analytics/track";
import { OPEN_BOOKING_EVENT } from "@/lib/booking-events";
import { scrollToConsultationBooking } from "@/lib/booking-scroll";

type BookingContextValue = {
  open: boolean;
  openBooking: (source?: { currentTarget: EventTarget | null }) => void;
  closeBooking: () => void;
  setOpen: (open: boolean) => void;
  /** When set, CTAs scroll to the embedded form instead of opening the modal. */
  embedTargetId: string | null;
};

const BookingContext = createContext<BookingContextValue | null>(null);

type BookingProviderProps = {
  children: ReactNode;
  /**
   * DOM id of an in-page booking section. When provided, `openBooking` and
   * `corevia:open-booking` scroll there instead of opening the modal — used on
   * /book-consultation so Google Business Profile traffic sees the form inline.
   */
  embedTargetId?: string;
};

export function BookingProvider({
  children,
  embedTargetId,
}: BookingProviderProps) {
  const [open, setOpen] = useState(false);

  const openBooking = useCallback(
    (source?: { currentTarget: EventTarget | null }) => {
      trackConsultationClick(source?.currentTarget as Element | null | undefined);
      if (embedTargetId) {
        scrollToConsultationBooking(embedTargetId);
        return;
      }
      setOpen(true);
    },
    [embedTargetId]
  );
  const closeBooking = useCallback(() => setOpen(false), []);

  useEffect(() => {
    const onOpenRequest = () => {
      if (embedTargetId) {
        scrollToConsultationBooking(embedTargetId);
        return;
      }
      setOpen(true);
    };
    window.addEventListener(OPEN_BOOKING_EVENT, onOpenRequest);
    return () => window.removeEventListener(OPEN_BOOKING_EVENT, onOpenRequest);
  }, [embedTargetId]);

  const value = useMemo(
    () => ({
      open,
      openBooking,
      closeBooking,
      setOpen,
      embedTargetId: embedTargetId ?? null,
    }),
    [open, openBooking, closeBooking, embedTargetId]
  );

  return (
    <BookingContext.Provider value={value}>{children}</BookingContext.Provider>
  );
}

export function useBooking() {
  const context = useContext(BookingContext);
  if (!context) {
    throw new Error("useBooking must be used within BookingProvider");
  }
  return context;
}
