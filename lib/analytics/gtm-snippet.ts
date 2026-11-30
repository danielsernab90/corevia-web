/**
 * Builders for the two inline scripts that bootstrap Google Tag Manager.
 * Pure string functions (no React / aliases) so they can be unit-tested.
 *
 * Order matters and is enforced by where each script is rendered:
 *   1. consent defaults + dataLayer   (inline, in <head>, before anything else)
 *   2. GTM loader                     (async, after hydration)
 *
 * There is intentionally NO `<noscript>` iframe. The noscript fallback loads
 * the container with no JavaScript, so Google Consent Mode defaults can never
 * be applied to it — it would bypass the denied-by-default regions below.
 */

export const GTM_ID_PATTERN = /^GTM-[A-Z0-9]{4,}$/;

/** Returns a valid container id or null (so a bad env value renders nothing). */
export function parseGtmId(value: string | undefined | null): string | null {
  const id = value?.trim();
  return id && GTM_ID_PATTERN.test(id) ? id : null;
}

/**
 * Regions where analytics storage is denied by default (EEA, UK, Switzerland).
 * CoreVia serves Colombia and the United States; there is no consent banner,
 * so these visitors are measured without analytics cookies (cookieless pings
 * only) rather than being tracked without consent.
 */
export const CONSENT_DENIED_REGIONS = [
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR",
  "HU", "IS", "IE", "IT", "LV", "LI", "LT", "LU", "MT", "NL", "NO", "PL",
  "PT", "RO", "SK", "SI", "ES", "SE", "GB", "CH",
] as const;

/**
 * Consent Mode v2 defaults. Advertising signals are denied everywhere —
 * CoreVia has not authorised advertising or remarketing features.
 */
export function buildConsentDefaultScript(): string {
  const regions = JSON.stringify(CONSENT_DENIED_REGIONS);
  return [
    "(function(){",
    "var d=window.dataLayer=window.dataLayer||[];",
    "function g(){d.push(arguments);}",
    `g('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',region:${regions}});`,
    "g('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'granted'});",
    "})();",
  ].join("");
}

/** Official GTM loader (async script injection, dataLayer-safe). */
export function buildGtmLoaderScript(gtmId: string): string {
  if (!GTM_ID_PATTERN.test(gtmId)) {
    throw new Error(`Invalid GTM container id: ${gtmId}`);
  }
  return (
    "(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});" +
    "var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';" +
    "j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);" +
    `})(window,document,'script','dataLayer','${gtmId}');`
  );
}
