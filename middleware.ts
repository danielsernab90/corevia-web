import createMiddleware from "next-intl/middleware";
import { NextRequest, NextResponse } from "next/server";

import { routing } from "./i18n/routing";
import { matchRemovedProjectPath, renderGonePage } from "./lib/removed-routes";

const intlMiddleware = createMiddleware(routing);

/**
 * Force bare `/` to English so social scrapers (WhatsApp/OG) always resolve
 * the English share image. Prefixed locales and cookie-based prefs for
 * `/en` and `/es` routes remain handled by next-intl.
 */
export default function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/en";
    // Permanent: consolidates the bare origin onto the English homepage for crawlers.
    return NextResponse.redirect(url, 308);
  }

  // The Resource Center index uses a localized path (/en/insights, /es/recursos);
  // the other language's spelling permanently redirects to the right one.
  // (Wrong-language article slugs are redirected by the article route.)
  const wrongInsightsIndex = pathname.match(
    /^\/(?:(es)\/insights|(en)\/recursos)\/?$/
  );
  if (wrongInsightsIndex) {
    const url = request.nextUrl.clone();
    url.pathname = wrongInsightsIndex[1] ? "/es/recursos" : "/en/insights";
    return NextResponse.redirect(url, 308);
  }

  // Permanently removed portfolio case studies answer 410 Gone.
  const goneLocale = matchRemovedProjectPath(pathname);
  if (goneLocale) {
    return new NextResponse(renderGonePage(goneLocale), {
      status: 410,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "X-Robots-Tag": "noindex, nofollow",
        "Cache-Control": "public, max-age=0, s-maxage=3600",
      },
    });
  }

  return intlMiddleware(request);
}

export const config = {
  matcher: "/((?!api|trpc|_next|_vercel|.*\\..*).*)",
};
