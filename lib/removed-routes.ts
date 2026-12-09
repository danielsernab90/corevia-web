/**
 * Portfolio case studies that were permanently removed from the site.
 *
 * Requests for these URLs answer `410 Gone` (instead of a generic 404 or a
 * redirect to an unrelated page) so search engines drop them promptly and no
 * stale case study can be served. Keep slugs here after removal.
 */
export const REMOVED_PROJECT_SLUGS: readonly string[] = [
  "dra-lida-uribe-berrio",
  "odontologia-miguel-maya",
];

const LOCALE_PREFIX = /^\/(en|es)(?=\/|$)/;

/** Returns the locale to speak in if `pathname` is a removed project URL. */
export function matchRemovedProjectPath(
  pathname: string
): "en" | "es" | null {
  const localeMatch = LOCALE_PREFIX.exec(pathname);
  const locale = (localeMatch?.[1] as "en" | "es" | undefined) ?? "en";
  const rest = localeMatch ? pathname.slice(localeMatch[0].length) : pathname;

  const segments = rest.split("/").filter(Boolean);
  if (segments[0] !== "work" || segments.length < 2) return null;

  return REMOVED_PROJECT_SLUGS.includes(segments[1]!.toLowerCase())
    ? locale
    : null;
}

const COPY = {
  en: {
    lang: "en",
    title: "This project is no longer available | CoreVia",
    heading: "This project is no longer available",
    body: "This case study has been permanently removed from our portfolio.",
    cta: "View our current work",
    href: "/en/work",
  },
  es: {
    lang: "es",
    title: "Este proyecto ya no está disponible | CoreVia",
    heading: "Este proyecto ya no está disponible",
    body: "Este caso de estudio fue retirado de forma permanente de nuestro portafolio.",
    cta: "Ver nuestro trabajo actual",
    href: "/es/work",
  },
} as const;

/** Minimal, self-contained 410 page (no scripts, no analytics, no tracking). */
export function renderGonePage(locale: "en" | "es"): string {
  const c = COPY[locale];
  return `<!doctype html>
<html lang="${c.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${c.title}</title>
<style>
:root{color-scheme:light dark}
body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;background:#0b0f19;color:#f5f7fb}
main{max-width:34rem;text-align:center}
h1{font-size:1.75rem;margin:0 0 .75rem}
p{margin:0 0 1.5rem;line-height:1.6;color:#c4cad6}
a{display:inline-block;padding:.75rem 1.25rem;border-radius:.75rem;background:#4aa8e8;color:#08111c;font-weight:600;text-decoration:none}
a:focus-visible{outline:3px solid #fff;outline-offset:3px}
@media (prefers-color-scheme:light){body{background:#fff;color:#0b0f19}p{color:#475063}a{background:#0b6aa8;color:#fff}a:focus-visible{outline-color:#0b0f19}}
</style>
</head>
<body>
<main>
<h1>${c.heading}</h1>
<p>${c.body}</p>
<a href="${c.href}">${c.cta}</a>
</main>
</body>
</html>`;
}
