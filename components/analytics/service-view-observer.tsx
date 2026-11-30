"use client";

import { useEffect, useRef } from "react";

import { trackViewService } from "@/lib/analytics/track";

/** A card counts as "viewed" after this much of it has been on screen... */
const VISIBLE_RATIO = 0.5;
/** ...continuously for this long (scrolling past a card does not count). */
const DWELL_MS = 1500;

type ServiceViewObserverProps = {
  /** Stable analytics id (see `lib/analytics/services.ts`). */
  service: string;
};

/**
 * Fires `view_service` once per page view when the card it sits in has been
 * meaningfully viewed. Render it as a child of the card: it observes its
 * parent element and renders nothing visible.
 *
 * - A page that merely contains many service cards fires nothing on load.
 * - Fast scrolling past a card fires nothing (dwell required).
 * - Each service fires at most once per mount; navigating away and back is a
 *   new view.
 * - Without IntersectionObserver nothing is tracked (never an error).
 */
export function ServiceViewObserver({ service }: ServiceViewObserverProps) {
  const anchor = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const card = anchor.current?.parentElement;
    if (!card || typeof IntersectionObserver !== "function") return;

    let timer: ReturnType<typeof setTimeout> | null = null;
    let fired = false;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (fired) return;
        if (entry.isIntersecting && entry.intersectionRatio >= VISIBLE_RATIO) {
          if (timer === null) {
            timer = setTimeout(() => {
              fired = true;
              trackViewService(service);
              observer.disconnect();
            }, DWELL_MS);
          }
        } else if (timer !== null) {
          clearTimeout(timer);
          timer = null;
        }
      },
      { threshold: [0, VISIBLE_RATIO, 1] }
    );
    observer.observe(card);

    return () => {
      if (timer !== null) clearTimeout(timer);
      observer.disconnect();
    };
  }, [service]);

  return <span ref={anchor} hidden aria-hidden="true" />;
}
