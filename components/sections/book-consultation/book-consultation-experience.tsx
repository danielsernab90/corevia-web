"use client";

import { BookingCta } from "@/components/sections/book-consultation/booking-cta";
import { BookingProvider } from "@/components/sections/book-consultation/booking-provider";
import { ConsultationBookingSection } from "@/components/sections/book-consultation/consultation-booking-section";
import { ConsultationFaq } from "@/components/sections/book-consultation/consultation-faq";
import { ConsultationHero } from "@/components/sections/book-consultation/consultation-hero";
import { HowItWorks } from "@/components/sections/book-consultation/how-it-works";
import { Outcomes } from "@/components/sections/book-consultation/outcomes";
import { TrustSection } from "@/components/sections/book-consultation/trust-section";
import { WhatToExpect } from "@/components/sections/book-consultation/what-to-expect";
import { WhoThisIsFor } from "@/components/sections/book-consultation/who-this-is-for";
import { CONSULTATION_BOOKING_SECTION_ID } from "@/lib/booking-scroll";

/**
 * Consultation landing for Google Business Profile and direct booking traffic.
 * The shared ConsultationFormFlow is embedded in-page (no modal required);
 * CTAs scroll to `#consultation-booking`. Homepage / other surfaces keep the
 * modal via BookingShell.
 */
export function BookConsultationExperience() {
  return (
    <BookingProvider embedTargetId={CONSULTATION_BOOKING_SECTION_ID}>
      <main id="main-content" tabIndex={-1}>
        <ConsultationHero />
        <ConsultationBookingSection />
        <WhatToExpect />
        <Outcomes />
        <WhoThisIsFor />
        <HowItWorks />
        <ConsultationFaq />
        <TrustSection />
        <BookingCta />
      </main>
    </BookingProvider>
  );
}
