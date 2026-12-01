"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import {
  CONSENT_CHANGED_WINDOW_EVENT,
  readStoredConsent,
  type ConsentChoices,
} from "@/lib/analytics/consent";
import {
  configureMetaPixel,
  setMetaAdvertisingConsent,
  suspendMetaPixel,
  trackMetaPageView,
} from "@/lib/analytics/meta-pixel";

type MetaPixelProps = {
  /** From NEXT_PUBLIC_META_PIXEL_ID (validated on the server). */
  pixelId: string;
  /** Hostnames the Pixel may run on (production only). */
  allowedHosts: string[];
};

/**
 * Consent-gated Meta Pixel. Renders nothing.
 *
 * - Inert unless the host is the production site and the browser is not
 *   automated (see `configureMetaPixel`).
 * - Loads Meta's script only after ADVERTISING consent (saved or just given),
 *   and revokes the Pixel when consent is withdrawn.
 * - Sends one PageView per real route change (initial load included).
 *   Conversion events flow through the shared, sanitised event stream.
 */
export function MetaPixel({ pixelId, allowedHosts }: MetaPixelProps) {
  const pathname = usePathname();

  useEffect(() => {
    if (!configureMetaPixel({ pixelId, allowedHosts })) return;

    const apply = (advertising: boolean) =>
      setMetaAdvertisingConsent(advertising, window.location.pathname);

    apply(readStoredConsent()?.advertising === true);

    const onConsentChanged = (event: Event) => {
      const choices = (event as CustomEvent<ConsentChoices>).detail;
      apply(choices?.advertising === true);
    };
    window.addEventListener(CONSENT_CHANGED_WINDOW_EVENT, onConsentChanged);
    return () => {
      window.removeEventListener(CONSENT_CHANGED_WINDOW_EVENT, onConsentChanged);
      suspendMetaPixel();
    };
    // allowedHosts is a stable, server-provided list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pixelId]);

  // Client-side navigation: no-op until consent; deduplicated per path.
  useEffect(() => {
    if (pathname) trackMetaPageView(pathname);
  }, [pathname]);

  return null;
}
