"use client";

import { useTranslations } from "next-intl";

import { ConsultationFormFlow } from "@/components/sections/book-consultation/consultation-form-flow";
import { Container } from "@/components/layout/container";
import { Section } from "@/components/layout/section";
import { FadeUp } from "@/components/shared/motion";
import { CONSULTATION_BOOKING_SECTION_ID } from "@/lib/booking-scroll";

/**
 * In-page consultation booking — same ConsultationFormFlow used by the modal,
 * Contact, Services, and Referral surfaces. Visible without a click.
 */
export function ConsultationBookingSection() {
  const t = useTranslations("BookConsultation.booking");

  return (
    <Section
      id={CONSULTATION_BOOKING_SECTION_ID}
      tone="white"
      spacing="sm"
      aria-labelledby="consultation-booking-heading"
      className="scroll-mt-24"
      data-analytics-location="consultation_booking"
    >
      <Container size="md">
        <FadeUp className="mx-auto max-w-xl">
          <h2
            id="consultation-booking-heading"
            data-booking-focus
            tabIndex={-1}
            className="text-center font-display text-h2 tracking-tight text-foreground outline-none"
          >
            {t("title")}
          </h2>
          <div className="mt-6">
            <ConsultationFormFlow
              idPrefix="book-consultation-"
              variant="inline"
              inquirySource="book-consultation-page"
            />
          </div>
        </FadeUp>
      </Container>
    </Section>
  );
}
