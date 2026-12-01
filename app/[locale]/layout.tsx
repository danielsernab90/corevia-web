import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import {
  getMessages,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";

import { ThemeProvider } from "@/components/providers/theme-provider";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { FloatingWhatsApp } from "@/components/shared/floating-whatsapp";
import { AnalyticsTracker } from "@/components/analytics/analytics-tracker";
import { AttributionCapture } from "@/components/analytics/attribution-capture";
import {
  GtmConsentDefaults,
  GtmLoader,
  isGtmEnabled,
} from "@/components/analytics/gtm";
import { MetaPixel } from "@/components/analytics/meta-pixel";
import { CookieConsent } from "@/components/consent/cookie-consent";
import { routing, type AppLocale } from "@/i18n/routing";
import {
  metaAllowedHostsFromSiteUrl,
  parseMetaPixelId,
} from "@/lib/analytics/meta-events";
import { buildPortfolioAnalyticsIndex } from "@/lib/portfolio/analytics-index";
import {
  getLocaleAlternates,
  getOgAlternateLocales,
  getOgImage,
  getOgLocale,
  getSiteUrl,
  siteConfig,
} from "@/lib/site";

import "@/styles/globals.css";

function resolveLocale(locale: string): AppLocale | null {
  return hasLocale(routing.locales, locale) ? locale : null;
}

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

type LocaleLayoutProps = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale) ?? routing.defaultLocale;
  const t = await getTranslations({ locale, namespace: "Metadata" });
  const title = t("title");
  const description = t("description");
  const keywords = t("keywords");
  const shareImage = getOgImage(locale);

  return {
    metadataBase: new URL(siteConfig.url),
    title: {
      default: title,
      template: t("titleTemplate"),
    },
    description,
    keywords: keywords.split(",").map((keyword) => keyword.trim()),
    authors: [{ name: siteConfig.name }],
    creator: siteConfig.name,
    openGraph: {
      type: "website",
      locale: getOgLocale(locale),
      alternateLocale: getOgAlternateLocales(locale),
      url: getSiteUrl(`/${locale}`),
      siteName: "CoreVia Software",
      title,
      description,
      images: [shareImage],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [
        {
          url: shareImage.url,
          width: shareImage.width,
          height: shareImage.height,
          alt: shareImage.alt,
        },
      ],
    },
    alternates: getLocaleAlternates(locale),
    robots: {
      index: true,
      follow: true,
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: LocaleLayoutProps) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);

  if (!locale) {
    notFound();
  }

  setRequestLocale(locale);

  const messages = await getMessages();
  const tCommon = await getTranslations("Common");
  // Meta Pixel: configured only in the Production environment (build-time
  // NEXT_PUBLIC_META_PIXEL_ID). The client additionally restricts it to the
  // production hostnames and waits for advertising consent.
  const metaPixelId = parseMetaPixelId(process.env.NEXT_PUBLIC_META_PIXEL_ID);

  return (
    <html
      lang={locale}
      className={`${geistSans.variable} ${geistMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <GtmConsentDefaults />
      </head>
      <body
        className="min-h-dvh font-sans antialiased"
        suppressHydrationWarning
      >
        <GtmLoader />
        {/* Before AnalyticsTracker so a route's PageView precedes its ViewContent. */}
        {metaPixelId ? (
          <MetaPixel
            pixelId={metaPixelId}
            allowedHosts={metaAllowedHostsFromSiteUrl(siteConfig.url)}
          />
        ) : null}
        <AnalyticsTracker portfolio={buildPortfolioAnalyticsIndex()} />
        <AttributionCapture />
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <NextIntlClientProvider messages={messages}>
            <a
              href="#main-content"
              className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-[100] focus:rounded-lg focus:bg-background focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium focus:text-foreground focus:shadow-md focus:outline-none focus:ring-3 focus:ring-ring/50"
            >
              {tCommon("skipToContent")}
            </a>
            <div className="flex min-h-dvh flex-col">
              <Header />
              <div className="flex-1">{children}</div>
              <Footer />
            </div>
            <FloatingWhatsApp />
            {isGtmEnabled() || metaPixelId ? <CookieConsent /> : null}
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
