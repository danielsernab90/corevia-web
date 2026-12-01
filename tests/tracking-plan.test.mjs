/**
 * Tests for the GA4 event-tracking plan, the global WhatsApp button, campaign
 * attribution and the future CRM/Meta event contracts.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

import {
  ATTRIBUTION_MAX_AGE_DAYS,
  ATTRIBUTION_STORAGE_KEY,
  applyConsent,
  captureTouch,
  mergeAttribution,
  parseStoredAttribution,
  persistAttribution,
  readAttribution,
  sanitizeAttribution,
} from "../lib/analytics/attribution.ts";
import {
  ALLOWED_PARAM_KEYS,
  GTM_EVENTS,
  buildPayload,
  classifyLinkClick,
  getPageContext,
  pushGtmEvent,
  resetPushGuard,
} from "../lib/analytics/gtm-events.ts";
import {
  ANALYTICS_SERVICE_IDS,
  SERVICE_GROUP_TO_ID,
  resolveLeadServiceName,
  serviceGroupToAnalyticsId,
} from "../lib/analytics/services.ts";
import { META_EVENT_MAP, buildMetaEvent, canSendToMeta, getMetaConfig } from "../lib/analytics/meta-events.ts";
import { mapInquiryToCommandStationLead } from "../lib/command-station-leads.ts";
import {
  FUTURE_CONVERSION_EVENTS,
  buildCrmAttributionLines,
  buildServerEventId,
} from "../lib/analytics/future-events.ts";
import { buildInquiryEmail } from "../lib/inquiry-email.ts";
import { parseInquiryBody } from "../lib/inquiry-validation.ts";
import { buildWhatsAppLink, WHATSAPP_E164_DIGITS } from "../lib/whatsapp.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => readFileSync(join(ROOT, p), "utf8");

/* -------------------------------------------------------------- event model */

test("the event catalog is exactly the agreed tracking plan", () => {
  assert.deepEqual([...GTM_EVENTS].sort(), [
    "cta_click", "demo_click", "email_click", "form_start", "generate_lead",
    "language_switch", "phone_click", "view_portfolio", "view_service", "whatsapp_click",
  ]);
  assert.deepEqual([...ALLOWED_PARAM_KEYS].sort(), [
    "button_location", "contact_method", "cta_name", "destination_domain", "event_id",
    "page_language", "page_path", "previous_language", "project_name",
    "selected_language", "service_name",
  ]);
  // Server-originated conversions are never browser events.
  for (const future of FUTURE_CONVERSION_EVENTS) {
    assert.equal(GTM_EVENTS.includes(future), false, future);
  }
});

test("floating WhatsApp click payload matches the specification", () => {
  const href = buildWhatsAppLink("es", { intent: "floating" });
  const [hit] = classifyLinkClick({ href, pageOrigin: "https://corevia-software.com" });
  const original = globalThis.window;
  try {
    resetPushGuard();
    globalThis.window = { dataLayer: [] };
    pushGtmEvent(hit.event, {
      ...getPageContext("/es/services"),
      button_location: "floating_button",
      ...hit.params,
    });
    const [payload] = window.dataLayer;
    assert.equal(payload.event, "whatsapp_click");
    assert.equal(payload.button_location, "floating_button");
    assert.equal(payload.contact_method, "whatsapp");
    assert.equal(payload.page_language, "es");
    assert.equal(payload.page_path, "/es/services");
    assert.equal(payload.destination_domain, "wa.me");
    assert.equal(payload.cta_name, "contact_whatsapp");
    const { event_id: eventId, ...withReset } = payload;
    assert.ok(eventId);
    // Absent keys are present-as-undefined on purpose (they reset stale GTM values).
    const rest = Object.fromEntries(Object.entries(withReset).filter(([, v]) => v !== undefined));
    assert.deepEqual(rest, {
      event: "whatsapp_click",
      page_path: "/es/services",
      page_language: "es",
      button_location: "floating_button",
      contact_method: "whatsapp",
      destination_domain: "wa.me",
      cta_name: "contact_whatsapp",
    });
    const json = JSON.stringify(payload);
    assert.equal(json.includes(WHATSAPP_E164_DIGITS), false, "no phone number");
    assert.equal(json.includes("Hola"), false, "no message text");
  } finally {
    globalThis.window = original;
  }
});

test("language_switch carries previous and selected language", () => {
  const payload = buildPayload("language_switch", {
    ...getPageContext("/en/services"),
    previous_language: "en",
    selected_language: "es",
    button_location: "language_switcher",
  });
  assert.equal(payload.previous_language, "en");
  assert.equal(payload.selected_language, "es");
  assert.equal(payload.page_language, "en");
});

test("no personal data can reach a payload, whatever the caller passes", () => {
  const payload = buildPayload("generate_lead", {
    contact_method: "form",
    page_path: "/en/book-consultation?name=Ana&phone=3243135964",
    button_location: "ana.perez@example.com",
    cta_name: "+57 324 313 5964",
    // @ts-expect-error — arbitrary keys must be dropped
    fullName: "Ana Pérez",
    // @ts-expect-error — arbitrary keys must be dropped
    email: "ana@example.com",
  });
  const json = JSON.stringify(payload);
  for (const leak of ["Ana", "example.com", "324", "fullName", "email\""]) {
    assert.equal(json.includes(leak), false, leak);
  }
  assert.equal(payload.contact_method, "form");
});

/* ------------------------------------------------------------- attribution */

const NOW = Date.UTC(2026, 10, 30);
const DAY = 24 * 60 * 60 * 1000;

test("captureTouch keeps campaign fields, landing path and external host only", () => {
  const touch = captureTouch({
    href: "https://corevia-software.com/es/services?utm_source=facebook&utm_medium=paid_social&utm_campaign=nov_launch&utm_content=video1&utm_term=software&fbclid=IwAR0abcDEF123_xyz&email=ana@example.com&q=secret",
    referrer: "https://l.facebook.com/l.php?u=https%3A%2F%2Fexample.com%2Fprivate%3Fid%3D7",
    now: NOW,
  });
  assert.deepEqual(touch, {
    ts: NOW,
    utm_source: "facebook",
    utm_medium: "paid_social",
    utm_campaign: "nov_launch",
    utm_content: "video1",
    utm_term: "software",
    fbclid: "IwAR0abcDEF123_xyz",
    landing_page: "/es/services",
    referrer: "l.facebook.com",
  });
  const json = JSON.stringify(touch);
  for (const leak of ["ana@example", "secret", "private", "?"]) {
    assert.equal(json.includes(leak), false, leak);
  }
});

test("own-site referrers are not a referring source; unsafe values are dropped", () => {
  const touch = captureTouch({
    href: "https://corevia-software.com/en?utm_source=<script>alert(1)</script>&utm_medium=a@b.co&utm_campaign=3243135964",
    referrer: "https://www.corevia-software.com/en/work",
    now: NOW,
  });
  assert.deepEqual(touch, { ts: NOW, landing_page: "/en" });
  assert.equal(captureTouch({ href: "not a url" }), null);
});

test("consent decides what may be stored", () => {
  const touch = captureTouch({
    href: "https://corevia-software.com/en?utm_source=x&fbclid=IwAR0abcDEF123",
    referrer: "https://news.example/",
    now: NOW,
  });
  assert.equal(applyConsent(touch, { analytics: false, advertising: false }), null);
  const analytics = applyConsent(touch, { analytics: true, advertising: false });
  assert.equal(analytics.utm_source, "x");
  assert.equal("fbclid" in analytics, false, "fbclid needs advertising consent");
  const ads = applyConsent(touch, { analytics: false, advertising: true });
  assert.equal(ads.fbclid, "IwAR0abcDEF123");
  assert.equal("utm_source" in ads, false, "UTMs need analytics consent");
});

test("first touch is kept; latest touch only moves on a marketing visit", () => {
  const first = { ts: NOW, utm_source: "google", landing_page: "/en" };
  const direct = { ts: NOW + DAY, landing_page: "/en/work" };
  const campaign = { ts: NOW + 2 * DAY, utm_source: "facebook", landing_page: "/es" };

  let state = mergeAttribution(null, first);
  assert.deepEqual(state, { first, latest: first });
  state = mergeAttribution(state, direct);
  assert.deepEqual(state.latest, first, "a direct visit does not erase the campaign");
  state = mergeAttribution(state, campaign);
  assert.deepEqual(state.first, first);
  assert.deepEqual(state.latest, campaign);
});

test("granting more consent later in the same visit enriches both touches", () => {
  const analyticsOnly = { ts: NOW, utm_source: "facebook", landing_page: "/en" };
  const withFbclid = { ...analyticsOnly, fbclid: "IwAR0abcDEF123" };
  const state = mergeAttribution(mergeAttribution(null, analyticsOnly), withFbclid);
  assert.equal(state.first.fbclid, "IwAR0abcDEF123");
  assert.equal(state.latest.fbclid, "IwAR0abcDEF123");
});

function fakeStorageWindow() {
  const store = new Map();
  return {
    store,
    window: {
      localStorage: {
        getItem: (k) => store.get(k) ?? null,
        setItem: (k, v) => store.set(k, v),
        removeItem: (k) => store.delete(k),
      },
    },
  };
}

test("nothing is stored without consent; withdrawing consent deletes the record", () => {
  const original = globalThis.window;
  const { store, window } = fakeStorageWindow();
  try {
    globalThis.window = window;
    const touch = captureTouch({
      href: "https://corevia-software.com/en?utm_source=x",
      now: NOW,
    });
    assert.equal(persistAttribution(touch, null, NOW), null);
    assert.equal(store.has(ATTRIBUTION_STORAGE_KEY), false);
    assert.equal(persistAttribution(touch, { analytics: false, advertising: false }, NOW), null);
    assert.equal(store.has(ATTRIBUTION_STORAGE_KEY), false);

    assert.ok(persistAttribution(touch, { analytics: true, advertising: false }, NOW));
    assert.equal(readAttribution(NOW).first.utm_source, "x");
    assert.equal(JSON.parse(store.get(ATTRIBUTION_STORAGE_KEY)).v, 1);

    persistAttribution(touch, { analytics: false, advertising: false }, NOW);
    assert.equal(store.has(ATTRIBUTION_STORAGE_KEY), false, "withdrawn consent clears the record");
  } finally {
    globalThis.window = original;
  }
});

test("stored attribution expires and malformed records are rejected", () => {
  const record = JSON.stringify({
    v: 1,
    first: { ts: NOW, utm_source: "x" },
    latest: { ts: NOW, utm_source: "x" },
  });
  assert.ok(parseStoredAttribution(record, NOW + DAY));
  assert.equal(parseStoredAttribution(record, NOW + (ATTRIBUTION_MAX_AGE_DAYS + 1) * DAY), null);
  assert.equal(parseStoredAttribution("{nope", NOW), null);
  assert.equal(parseStoredAttribution(JSON.stringify({ v: 9 }), NOW), null);
});

test("the API only accepts clean attribution", () => {
  assert.equal(sanitizeAttribution("x"), null);
  assert.equal(sanitizeAttribution({ first: { utm_source: "x" } }), null, "ts required");
  const clean = sanitizeAttribution({
    first: { ts: NOW, utm_source: "google", landing_page: "/en?email=a@b.co", extra: "drop me" },
    latest: { ts: NOW, utm_source: "<img src=x onerror=1>", referrer: "https://evil/x" },
  });
  assert.deepEqual(clean.first, { ts: NOW, utm_source: "google", landing_page: "/en" });
  assert.deepEqual(clean.latest, { ts: NOW }, "unsafe fields stripped, URL referrer rejected");
});

test("an inquiry keeps clean attribution, ignores bad attribution, and mails it to the business", () => {
  const base = { fullName: "QA Test Person", phone: "+57 324 000 0000" };

  const withAttr = parseInquiryBody({
    ...base,
    attribution: { first: { ts: NOW, utm_source: "facebook", utm_campaign: "nov" }, latest: { ts: NOW, utm_source: "google" } },
  });
  assert.equal(withAttr.ok, true);
  assert.equal(withAttr.data.attribution.first.utm_source, "facebook");

  const bad = parseInquiryBody({ ...base, attribution: "<script>" });
  assert.equal(bad.ok, true, "bad attribution never blocks a lead");
  assert.equal(bad.data.attribution, undefined);

  const meta = { dbSaved: false, dbPath: "x" };
  const mail = buildInquiryEmail("id-1", withAttr.data, meta);
  assert.match(mail.text, /CAMPAIGN ATTRIBUTION/);
  assert.match(mail.text, /First touch: source\s+facebook/);
  assert.match(mail.text, /Latest touch: source\s+google/);

  const plain = buildInquiryEmail("id-2", bad.data, meta);
  assert.equal(/CAMPAIGN ATTRIBUTION/.test(plain.text), false);
});

test("attribution never goes to the dataLayer or Google", () => {
  for (const file of [
    "lib/analytics/attribution.ts",
    "components/analytics/attribution-capture.tsx",
  ]) {
    const src = read(file);
    // Strip comments, which legitimately describe what is NOT done.
    const code = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    assert.equal(/dataLayer|pushGtmEvent|gtag|fetch\(/.test(code), false, file);
  }
  for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid"]) {
    assert.equal(ALLOWED_PARAM_KEYS.includes(key), false, `${key} must not be a GA4 parameter`);
  }
});

/* ------------------------------------------------- future CRM / Meta contract */

test("future conversion events are contracts only: deterministic ids, no credentials", () => {
  assert.deepEqual([...FUTURE_CONVERSION_EVENTS], ["qualify_lead", "close_convert_lead", "purchase"]);
  assert.equal(buildServerEventId("qualify_lead", "abc-123"), buildServerEventId("qualify_lead", "abc-123"));
  assert.notEqual(buildServerEventId("qualify_lead", "abc-123"), buildServerEventId("purchase", "abc-123"));

  // The browser Pixel lives ONLY in these two modules (consent-gated, see
  // tests/meta-pixel.test.mjs). Server-side Conversions API (graph.facebook.com)
  // and access tokens must not exist anywhere in the app code.
  const PIXEL_MODULES = new Set(["lib/analytics/meta-pixel.ts", "lib/analytics/meta-events.ts"]);
  const offenders = [];
  const scan = (dir) => {
    for (const name of readdirSync(join(ROOT, dir))) {
      const rel = `${dir}/${name}`;
      const full = join(ROOT, rel);
      if (statSync(full).isDirectory()) scan(rel);
      else if (/\.(tsx?|mjs|js)$/.test(name)) {
        const src = readFileSync(full, "utf8");
        const pattern = PIXEL_MODULES.has(rel)
          ? /graph\.facebook\.com|EAA[A-Za-z0-9]{20,}/
          : /fbq\(|connect\.facebook\.net|graph\.facebook\.com|EAA[A-Za-z0-9]{20,}/;
        if (pattern.test(src)) offenders.push(rel);
      }
    }
  };
  for (const dir of ["app", "components", "lib"]) scan(dir);
  assert.deepEqual(offenders, [], "Meta must not be activated without real credentials");

  const callers = read("components/sections/book-consultation/consultation-form-flow.tsx");
  for (const future of FUTURE_CONVERSION_EVENTS) {
    assert.equal(callers.includes(`"${future}"`), false, `${future} must not be emitted by the browser`);
  }
});

/* -------------------------------------------------------- WhatsApp button */

test("floating WhatsApp links to the verified number with the localized message", () => {
  assert.equal(
    buildWhatsAppLink("es", { intent: "floating" }),
    `https://wa.me/573243135964?text=${encodeURIComponent("Hola, CoreVia. Me gustaría recibir información sobre sus servicios y soluciones tecnológicas.")}`
  );
  assert.equal(
    buildWhatsAppLink("en", { intent: "floating" }),
    `https://wa.me/573243135964?text=${encodeURIComponent("Hello, CoreVia. I would like to learn more about your technology services and solutions.")}`
  );
  assert.equal(WHATSAPP_E164_DIGITS, "573243135964", "the verified number is unchanged");
});

test("floating WhatsApp component: size, position, a11y, motion and single-event tracking", () => {
  const src = read("components/shared/floating-whatsapp.tsx");
  assert.match(src, /size-\[54px\]/);
  assert.match(src, /md:size-\[60px\]/);
  assert.match(src, /bottom-\[calc\(1rem\+env\(safe-area-inset-bottom\)\)\]/);
  assert.match(src, /md:bottom-\[calc\(1\.5rem\+env\(safe-area-inset-bottom\)\)\]/);
  assert.match(src, /right-\[calc\(1rem\+env\(safe-area-inset-right\)\)\]/);
  assert.match(src, /md:right-\[calc\(1\.5rem\+env\(safe-area-inset-right\)\)\]/);
  assert.match(src, /bg-\[#25D366\]/);
  assert.match(src, /rounded-full/);
  assert.match(src, /aria-label=\{t\("whatsappFloating"\)\}/);
  assert.match(src, /focus-visible:ring-4/);
  assert.match(src, /motion-reduce:transition-none/);
  assert.match(src, /motion-reduce:hover:scale-100/);
  assert.match(src, /data-analytics-location="floating_button"/);
  assert.match(src, /intent: "floating"/);
  assert.match(src, /rel="noopener noreferrer"/);
  // No continuous animation, no auto popup, no dedicated click handler (the
  // delegated tracker counts the click once).
  assert.equal(/animate-|animation|keyframes|setTimeout|setInterval|onClick/.test(src.replace(/\/\*[\s\S]*?\*\//g, "")), false);
  assert.equal(/<span|<p>|\{t\(/.test(src.replace(/aria-label=\{t\("whatsappFloating"\)\}/, "")), false, "no visible text");

  for (const locale of ["en", "es"]) {
    const label = JSON.parse(read(`messages/${locale}.json`)).Common.whatsappFloating;
    assert.ok(label && label.includes("WhatsApp"), locale);
  }
});

test("floating WhatsApp is mounted once in the shared locale layout, below dialogs", () => {
  const layout = read("app/[locale]/layout.tsx");
  assert.equal((layout.match(/<FloatingWhatsApp \/>/g) ?? []).length, 1);
  assert.ok(layout.indexOf("<FloatingWhatsApp />") > layout.indexOf("<Footer />"));
  assert.ok(layout.indexOf("<FloatingWhatsApp />") < layout.indexOf("<CookieConsent />"));
  assert.match(read("components/shared/floating-whatsapp.tsx"), /z-\[42\]/);
  // Cookie banner (z-45) and dialogs (z-50) stay above it; the banner publishes its height.
  assert.match(read("components/consent/cookie-consent.tsx"), /--cookie-banner-offset/);
});

/* ----------------------------------------------------- form + service wiring */

test("form_start is guarded to once per form instance and ignores plain focus", () => {
  const src = read("components/sections/book-consultation/consultation-form-flow.tsx");
  assert.equal((src.match(/trackFormStart\(/g) ?? []).length, 1);
  assert.match(src, /if \(formStartedRef\.current\) return;\s*\n[\s\S]*formStartedRef\.current = true;\s*\n\s*trackFormStart/);
  assert.equal(/addEventListener\("focus(in)?"/.test(src), false, "focus alone must not start a form");
  // Never fired from validation, failure paths, or Skip/Back.
  const failure = src.slice(src.indexOf("if (!response.ok)"), src.indexOf("succeeded = true"));
  assert.equal(failure.includes("trackFormStart"), false);
  assert.equal(src.includes("attribution: readAttribution()"), true);
});

test("service cards expose one stable service key; old split markers are gone", () => {
  const cards = read("components/sections/services/services-categories.tsx");
  assert.match(cards, /data-analytics-service=\{analyticsService\}/);
  assert.match(cards, /<ServiceViewObserver/);
  assert.equal(/data-analytics-service=\{key\}/.test(cards), false, "raw camelCase keys are not reported");
  assert.equal(/data-analytics-service-(id|name)/.test(cards + read("components/analytics/analytics-tracker.tsx")), false);
});

test("legacy event and parameter names are fully retired", () => {
  const legacy = /consultation_click|portfolio_project_view|portfolio_live_site_click|service_click|social_click|page_locale|cta_location|from_locale|to_locale|social_platform/;
  for (const file of [
    "lib/analytics/gtm-events.ts",
    "lib/analytics/track.ts",
    "components/analytics/analytics-tracker.tsx",
    "components/shared/language-switcher.tsx",
    "components/sections/book-consultation/consultation-form-flow.tsx",
  ]) {
    assert.equal(legacy.test(read(file).replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "")), false, file);
  }
  assert.ok(existsSync(join(ROOT, "docs/analytics/COREVIA_ANALYTICS_TRACKING.md")), "tracking plan documented");
});

/* ------------------------------------------------ services, Meta, CRM, attribution */

test("service ids are stable, locale-free and only cover real service groups", () => {
  assert.deepEqual([...ANALYTICS_SERVICE_IDS].sort(), [
    "ai_automation", "business_integrations", "crm_dashboards",
    "custom_software", "digital_growth", "web_development",
  ]);
  const { serviceGroupKeys } = JSON.parse(
    JSON.stringify({ serviceGroupKeys: Object.keys(SERVICE_GROUP_TO_ID) })
  );
  const groups = read("lib/services.ts");
  for (const key of serviceGroupKeys) assert.ok(groups.includes(key), `${key} is a real service group`);
  assert.equal(serviceGroupToAnalyticsId("unknown"), undefined);
  for (const invented of ["erp", "digital_catalog", "multimedia"]) {
    assert.equal(ANALYTICS_SERVICE_IDS.includes(invented), false, invented);
  }
});

test("generate_lead service_name is set only for a single unambiguous service", () => {
  assert.equal(resolveLeadServiceName(["aiSolutions", "workflowAutomation"]), "ai_automation");
  assert.equal(resolveLeadServiceName(["aiSolutions", "dashboards"]), undefined, "several groups → no guess");
  assert.equal(resolveLeadServiceName(["other"]), undefined);
  assert.equal(resolveLeadServiceName([]), undefined);
  assert.equal(resolveLeadServiceName(undefined), undefined);
});

test("every service-card marker comes from the stable mapping; view_service is observer-driven", () => {
  const observer = read("components/analytics/service-view-observer.tsx");
  assert.match(observer, /DWELL_MS/);
  assert.match(observer, /IntersectionObserver/);
  assert.match(read("lib/analytics/track.ts"), /pushGtmEvent\("view_service"/);
  // view_service is no longer emitted from link clicks.
  const classifier = read("lib/analytics/gtm-events.ts");
  assert.equal(/event: "view_service"/.test(classifier), false);
});

test("Meta preparation is inert without configuration and carries no personal data", () => {
  assert.deepEqual(getMetaConfig({}).enabled, false);
  assert.equal(getMetaConfig({ NEXT_PUBLIC_META_PIXEL_ID: "not-a-number" }).enabled, false);
  const on = getMetaConfig({ NEXT_PUBLIC_META_PIXEL_ID: "1234567890123456", META_TEST_EVENT_CODE: "TEST1" });
  assert.equal(on.enabled, true);
  assert.equal(on.conversionsApi, false, "CAPI needs a token");
  assert.equal(canSendToMeta(on, { advertising: false }), false, "advertising consent is required");
  assert.equal(canSendToMeta(on, { advertising: true }), true);
  assert.equal(canSendToMeta(getMetaConfig({}), { advertising: true }), false);

  assert.deepEqual(
    { ...META_EVENT_MAP },
    {
      view_service: "ViewContent", view_portfolio: "ViewContent",
      whatsapp_click: "Contact", phone_click: "Contact", email_click: "Contact",
      generate_lead: "Lead",
    }
  );
  const lead = buildMetaEvent(
    "generate_lead",
    { page_path: "/es/contact", contact_method: "form", service_name: "ai_automation", event_id: "sub-abc12345" },
    { origin: "https://corevia-software.com", now: 1_700_000_000_000 }
  );
  assert.equal(lead.event_name, "Lead");
  assert.equal(lead.event_id, "sub-abc12345", "same id as the browser event → deduplication");
  assert.equal(lead.event_source_url, "https://corevia-software.com/es/contact");
  assert.equal(/"(email|phone|em|ph|fn|ln|user_data|message)"/i.test(JSON.stringify(lead)), false);
  assert.equal(buildMetaEvent("language_switch", { event_id: "abcdefgh" }), null);
  assert.equal(buildMetaEvent("cta_click", {}), null);

  // The Pixel is only wired through the consent-gated component; the shared
  // tracker and the link classifier never touch Meta directly.
  for (const file of ["components/analytics/analytics-tracker.tsx", "lib/analytics/gtm-events.ts"]) {
    assert.equal(/fbq\(|connect\.facebook\.net/.test(read(file)), false, file);
  }
  const env = read(".env.example");
  for (const name of ["NEXT_PUBLIC_META_PIXEL_ID=", "META_CONVERSIONS_API_ACCESS_TOKEN=", "META_TEST_EVENT_CODE="]) {
    assert.ok(env.split("\n").includes(name), `${name} is declared empty`);
  }
});

test("attribution accepts utm_id and ad_id and still rejects personal data", () => {
  const touch = captureTouch({
    href: "https://corevia-software.com/en?utm_source=meta&utm_medium=paid_social&utm_campaign=spring&utm_id=123&ad_id=987654&utm_term=a%40b.co",
    now: 1,
  });
  assert.equal(touch.utm_id, "123");
  assert.equal(touch.ad_id, "987654");
  assert.equal(touch.utm_term, undefined, "email-like values are dropped");
  assert.equal(applyConsent(touch, { analytics: true, advertising: false }).ad_id, "987654");
  assert.equal(applyConsent(touch, { analytics: false, advertising: false }), null);
});

test("CRM attribution lines: first/latest touch, no fbclid, nothing without consent", () => {
  assert.deepEqual(buildCrmAttributionLines(undefined), []);
  const first = { ts: 1, utm_source: "meta", utm_campaign: "spring", ad_id: "9", landing_page: "/es", fbclid: "abcdefghij" };
  const latest = { ts: 2, utm_source: "google", utm_medium: "cpc" };
  const lines = buildCrmAttributionLines({ first, latest });
  assert.equal(lines.length, 2);
  assert.match(lines[0], /^First touch: source=meta campaign=spring ad_id=9 landing=\/es$/);
  assert.match(lines[1], /^Latest touch: source=google medium=cpc$/);
  assert.equal(lines.join("").includes("fbclid"), false);
  assert.equal(buildCrmAttributionLines({ first, latest: first }).length, 1, "identical touches are listed once");
});

test("Command Station lead message includes attribution only when present", () => {
  const base = {
    fullName: "Ana Prueba", businessName: "", email: "", phone: "+57 300 000 0000",
    challenge: "", industry: "", role: "", companySize: "", services: [], otherService: "",
    referredBy: "", leadSource: "", businessCardFrom: null, language: "es",
  };
  const without = mapInquiryToCommandStationLead(base);
  assert.equal(without.message.includes("First touch"), false);
  const withAttr = mapInquiryToCommandStationLead({
    ...base,
    attribution: { first: { ts: 1, utm_source: "meta" }, latest: { ts: 1, utm_source: "meta" } },
  });
  assert.match(withAttr.message, /First touch: source=meta/);
});
