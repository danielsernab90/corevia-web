import Script from "next/script";

import { buildConsentDefaultScript } from "@/lib/analytics/consent";
import { buildGtmLoaderScript, parseGtmId } from "@/lib/analytics/gtm-snippet";

/**
 * Google Tag Manager bootstrap (container id from NEXT_PUBLIC_GTM_ID).
 *
 * - Renders nothing when the variable is unset or invalid, so local
 *   development and Vercel previews never send analytics hits. Set the
 *   variable for the Production environment only.
 * - GTM is the single tag-management layer; the GA4 Google tag is configured
 *   inside the container. No direct gtag.js is installed anywhere.
 * - The consent-defaults script runs synchronously in <head> (and re-applies a
 *   saved choice); the container itself loads asynchronously after hydration.
 */
export function isGtmEnabled(): boolean {
  return parseGtmId(process.env.NEXT_PUBLIC_GTM_ID) !== null;
}

export function GtmConsentDefaults() {
  if (!isGtmEnabled()) return null;

  return (
    <script
      id="gtm-consent-defaults"
      dangerouslySetInnerHTML={{ __html: buildConsentDefaultScript() }}
    />
  );
}

export function GtmLoader() {
  const gtmId = parseGtmId(process.env.NEXT_PUBLIC_GTM_ID);
  if (!gtmId) return null;

  return (
    <Script id="gtm-loader" strategy="afterInteractive">
      {buildGtmLoaderScript(gtmId)}
    </Script>
  );
}
