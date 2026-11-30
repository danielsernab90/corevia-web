/**
 * GTM container id validation and the GTM loader script.
 * Pure string functions (no React / aliases) so they can be unit-tested.
 *
 * Order matters and is enforced by where each script is rendered:
 *   1. consent defaults + dataLayer   (inline, in <head> — see ./consent.ts)
 *   2. GTM loader                     (async, after hydration)
 *
 * There is intentionally NO `<noscript>` iframe. The noscript fallback loads
 * the container with no JavaScript, so Google Consent Mode defaults can never
 * be applied to it — it would bypass the denied-by-default consent state.
 */

export const GTM_ID_PATTERN = /^GTM-[A-Z0-9]{4,}$/;

/** Returns a valid container id or null (so a bad env value renders nothing). */
export function parseGtmId(value: string | undefined | null): string | null {
  const id = value?.trim();
  return id && GTM_ID_PATTERN.test(id) ? id : null;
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
