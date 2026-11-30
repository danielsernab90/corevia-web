import type { AppLocale } from "@/i18n/routing";

import {
  COLOMBIA_WHATSAPP_DISPLAY,
  COLOMBIA_WHATSAPP_E164_DIGITS,
} from "@/lib/contact";

/** Shared Corevia WhatsApp Business contact details (Colombia line). */

export const WHATSAPP_DISPLAY_NUMBER = COLOMBIA_WHATSAPP_DISPLAY;

/** Digits-only phone for wa.me / schema.org (no spaces, plus, or dashes). */
export const WHATSAPP_E164_DIGITS = COLOMBIA_WHATSAPP_E164_DIGITS;
/** @deprecated Prefer WHATSAPP_E164_DIGITS */
const WHATSAPP_PHONE = WHATSAPP_E164_DIGITS;

export type WhatsAppIntent = "default" | "referral" | "card" | "floating";

const WHATSAPP_PREFILL: Record<WhatsAppIntent, Record<AppLocale, string>> = {
  default: {
    en: "Hi! I'm interested in a custom software project — can we talk?",
    es: "¡Hola! Me interesa un proyecto de software personalizado — ¿podemos hablar?",
  },
  referral: {
    en: "Hi, I came from a referral and want to learn more",
    es: "Hola, vengo de una referencia y quiero saber más",
  },
  /** Global floating button (visitor has not seen any page-specific context). */
  floating: {
    en: "Hello, I'm interested in learning more about CoreVia's digital solutions for my business.",
    es: "Hola, estoy interesado en conocer más sobre las soluciones digitales de CoreVia para mi negocio.",
  },
  card: {
    en: "Hi! I scanned your Corevia business card and want to learn more.",
    es: "¡Hola! Escaneé su tarjeta de Corevia y quiero saber más.",
  },
};

/**
 * Locale-aware WhatsApp chat URL with a pre-filled message.
 * Pass the active site locale (`en` | `es`) from next-intl.
 */
export function buildWhatsAppLink(
  locale: AppLocale,
  options?: { intent?: WhatsAppIntent }
): string {
  const intent = options?.intent ?? "default";
  const text =
    WHATSAPP_PREFILL[intent][locale] ?? WHATSAPP_PREFILL[intent].en;
  return `https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(text)}`;
}
