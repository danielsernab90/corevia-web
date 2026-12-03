import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(join(root, rel), "utf8");

test("book-consultation embeds the shared form before What to Expect", () => {
  const experience = read(
    "components/sections/book-consultation/book-consultation-experience.tsx"
  );
  assert.match(experience, /ConsultationBookingSection/);
  assert.match(experience, /embedTargetId=\{CONSULTATION_BOOKING_SECTION_ID\}/);
  assert.doesNotMatch(experience, /BookingModal/);

  const heroIdx = experience.indexOf("<ConsultationHero");
  const bookingIdx = experience.indexOf("<ConsultationBookingSection");
  const expectIdx = experience.indexOf("<WhatToExpect");
  assert.ok(heroIdx >= 0 && bookingIdx > heroIdx && expectIdx > bookingIdx);
});

test("embedded booking section uses the shared ConsultationFormFlow inline", () => {
  const section = read(
    "components/sections/book-consultation/consultation-booking-section.tsx"
  );
  assert.match(section, /id=\{CONSULTATION_BOOKING_SECTION_ID\}/);
  assert.match(section, /consultation-booking/);
  assert.match(section, /ConsultationFormFlow/);
  assert.match(section, /variant="inline"/);
  assert.match(section, /inquirySource="book-consultation-page"/);
  assert.match(section, /BookConsultation\.booking/);
});

test("booking provider scrolls to embed instead of opening the modal when configured", () => {
  const provider = read(
    "components/sections/book-consultation/booking-provider.tsx"
  );
  assert.match(provider, /embedTargetId/);
  assert.match(provider, /scrollToConsultationBooking/);
  assert.match(provider, /setOpen\(true\)/);
});

test("homepage BookingShell still mounts the modal without an embed target", () => {
  const shell = read("components/shared/booking-shell.tsx");
  assert.match(shell, /BookingProvider>/);
  assert.match(shell, /BookingModal/);
  assert.doesNotMatch(shell, /embedTargetId/);
});

test("bilingual booking section headings match the approved copy", () => {
  const en = JSON.parse(read("messages/en.json")).BookConsultation.booking;
  const es = JSON.parse(read("messages/es.json")).BookConsultation.booking;
  assert.equal(en.title, "Schedule your free consultation.");
  assert.equal(es.title, "Agenda tu consulta gratuita.");
});

test("hero primary CTA labels remain the approved schedule wording", () => {
  const en = JSON.parse(read("messages/en.json")).BookConsultation.hero;
  const es = JSON.parse(read("messages/es.json")).BookConsultation.hero;
  assert.equal(en.primaryCta, "Schedule a Free Consultation");
  assert.equal(es.primaryCta, "Agendar Consulta Gratuita");
});
