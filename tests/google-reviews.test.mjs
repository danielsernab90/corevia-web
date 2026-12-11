import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(join(root, rel), "utf8");

test("google reviews data preserves ratings, wording and eligibility rules", () => {
  const data = read("data/google-reviews.ts");

  assert.match(data, /id:\s*"luis-holland"/);
  assert.match(data, /rating:\s*5/);
  assert.match(
    data,
    /Highly recommended!/
  );
  assert.match(
    data,
    /¡Muy recomendados!/
  );

  assert.match(data, /id:\s*"sandra-barrera"/);
  assert.match(data, /rating:\s*4/);
  assert.match(
    data,
    /¡Muchos éxitos y bendiciones en sus proyectos!/
  );
  assert.match(
    data,
    /Wishing them much success and many blessings in their projects!/
  );

  assert.match(data, /id:\s*"johana-arcila"/);
  assert.match(data, /eligible:\s*false/);
  assert.match(data, /sales and customer-care team member/i);

  assert.match(
    data,
    /GOOGLE_BUSINESS_PROFILE_URL\s*=\s*"https:\/\/share\.google\/BJU1Xubf97DlNY8vh"/
  );
  assert.match(
    data,
    /GOOGLE_LEAVE_REVIEW_URL\s*=\s*"https:\/\/g\.page\/r\/CVsilQCdo03uEBM\/review"/
  );

  // No fabricated aggregate rating presentation in the data module.
  assert.doesNotMatch(data, /4\.67|overallRating|aggregateRating/i);
});

test("homepage wires Google reviews before the final CTA and keeps the services marquee", () => {
  const experience = read("components/sections/home/home-experience.tsx");
  assert.match(experience, /ServicesMarquee/);
  assert.match(experience, /HomeGoogleReviews/);
  assert.match(experience, /HomeFinalCta/);

  const marqueeIdx = experience.indexOf("<ServicesMarquee");
  const reviewsIdx = experience.indexOf("<HomeGoogleReviews");
  const ctaIdx = experience.indexOf("<HomeFinalCta");
  assert.ok(marqueeIdx > -1 && reviewsIdx > marqueeIdx);
  assert.ok(ctaIdx > reviewsIdx);
});

test("Google reviews UI copy is localized in EN and ES", () => {
  const en = JSON.parse(read("messages/en.json")).Home.googleReviews;
  const es = JSON.parse(read("messages/es.json")).Home.googleReviews;

  assert.equal(en.eyebrow, "Reviews & Experiences");
  assert.equal(en.title, "Trust is built on <accent>results.</accent>");
  assert.equal(en.leaveReview, "Leave Us a Review");
  assert.equal(en.viewAll, "View All Google Reviews");
  assert.equal(en.translatedLabel, "Translated from Spanish");

  assert.equal(es.eyebrow, "Opiniones y Experiencias");
  assert.equal(
    es.title,
    "La confianza se construye con <accent>resultados.</accent>"
  );
  assert.equal(es.leaveReview, "Déjanos tu opinión");
  assert.equal(es.viewAll, "Ver todas las reseñas en Google");
  assert.equal(es.translatedLabel, "Traducido del inglés");
});

test("Google reviews section avoids AggregateRating schema and paid APIs", () => {
  const component = read("components/sections/home/home-google-reviews.tsx");
  assert.doesNotMatch(component, /AggregateRating|Review\"\s*:/);
  assert.doesNotMatch(component, /places\.googleapis|maps\.googleapis|Business Profile API/i);
  assert.match(component, /GOOGLE_LEAVE_REVIEW_URL/);
  assert.match(component, /GOOGLE_BUSINESS_PROFILE_URL/);
  assert.match(component, /rel="noopener noreferrer"/);
  assert.match(component, /target="_blank"/);
});

test("Google reviews heading is centered with theme-aware accent italics", () => {
  const component = read("components/sections/home/home-google-reviews.tsx");
  assert.match(component, /align="center"/);
  assert.match(component, /t\.rich\("title"/);
  assert.match(
    component,
    /italic text-primary dark:text-white/
  );
});
