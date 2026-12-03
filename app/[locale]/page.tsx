import { LocalizedPageJsonLd } from "@/components/seo/page-json-ld";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import { CinematicIntro } from "@/components/cinematic/cinematic-intro";
import { CinematicPreload } from "@/components/cinematic/cinematic-preload";
import { HomeExperience } from "@/components/sections/home/home-experience";
import { BookingShell } from "@/components/shared/booking-shell";
import { routing, type AppLocale } from "@/i18n/routing";

type HomePageProps = {
  params: Promise<{ locale: string }>;
};

export default async function HomePage({ params }: HomePageProps) {
  const { locale: rawLocale } = await params;

  if (!hasLocale(routing.locales, rawLocale)) {
    notFound();
  }

  const locale = rawLocale as AppLocale;
  setRequestLocale(locale);

  /**
   * Homepage media architecture:
   * A) Desktop/tablet (≥ md / non-phone-landscape): cinematic intro (assets preserved).
   * B) Phones (Phase 6H): cinematic fully bypassed — no player, poster, or MP4 requests.
   * Do not delete cinematic source assets when evolving the hero.
   */
  return (
    <>
      <LocalizedPageJsonLd locale={locale} namespace="Metadata" />
      <CinematicPreload />
      <CinematicIntro />
      <BookingShell>
        <main id="main-content" tabIndex={-1}>
          <HomeExperience />
        </main>
      </BookingShell>
    </>
  );
}
