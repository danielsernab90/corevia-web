"use client";

import { useLocale, useTranslations } from "next-intl";

import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import type { AppLocale } from "@/i18n/routing";
import { buildWhatsAppLink } from "@/lib/whatsapp";

/**
 * Global floating WhatsApp contact button (mounted once in the locale layout).
 *
 * - Official WhatsApp glyph (white) on the official WhatsApp green, circular,
 *   no visible text; the localized accessible name comes from `aria-label`.
 * - 54px on mobile / 60px on desktop, fixed bottom-right with 16px / 24px
 *   spacing plus safe-area insets.
 * - Rises above the cookie banner via `--cookie-banner-offset` (set by
 *   `CookieConsent` while the banner is open) so the two never overlap.
 * - Sits below dialogs (z-50), so the booking modal and mobile menu cover it.
 * - Hover enlargement and shadow transitions only; both are disabled for
 *   visitors who prefer reduced motion. No bouncing, pulsing or auto popup.
 * - The click is counted by the delegated link tracker as
 *   `whatsapp_click` with `button_location: "floating_whatsapp"` (the
 *   `data-analytics-location` marker below) — there is no separate handler, so
 *   one click can only produce one event.
 */
export function FloatingWhatsApp() {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("Common");

  return (
    <a
      href={buildWhatsAppLink(locale, { intent: "floating" })}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t("whatsappFloating")}
      data-analytics-location="floating_whatsapp"
      data-floating-whatsapp=""
      style={{ marginBottom: "var(--cookie-banner-offset, 0px)" }}
      className={
        "fixed right-[calc(1rem+env(safe-area-inset-right))] bottom-[calc(1rem+env(safe-area-inset-bottom))] z-[42] " +
        "flex size-[54px] items-center justify-center rounded-full bg-[#25D366] text-white " +
        "shadow-[0_4px_14px_rgb(0_0_0/0.22)] ring-offset-background " +
        "transition-[transform,box-shadow,margin] duration-200 ease-out " +
        "hover:scale-110 hover:shadow-[0_8px_22px_rgb(0_0_0/0.28)] " +
        "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#25D366]/45 focus-visible:ring-offset-2 " +
        "motion-reduce:transition-none motion-reduce:hover:scale-100 " +
        "md:right-[calc(1.5rem+env(safe-area-inset-right))] md:bottom-[calc(1.5rem+env(safe-area-inset-bottom))] md:size-[60px] " +
        "print:hidden"
      }
    >
      <WhatsAppIcon fill="#ffffff" className="size-[30px] md:size-8" />
    </a>
  );
}
