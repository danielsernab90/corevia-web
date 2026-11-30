/**
 * Unit tests for the GTM analytics core. Uses Node's built-in test runner
 * (`npm test`) and imports the dependency-free TypeScript modules directly.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  ALLOWED_PARAM_KEYS,
  buildPayload,
  BUTTON_LOCATIONS,
  classifyLinkClick,
  getPageContext,
  getProjectIdFromPath,
  isValidEventId,
  looksSensitive,
  pushGtmEvent,
  resetPushGuard,
  sanitizeParams,
} from "../lib/analytics/gtm-events.ts";
import { runInNewContext } from "node:vm";

import { getButtonLocation, getCtaLocation } from "../lib/analytics/cta-location.ts";
import { buildGtmLoaderScript, parseGtmId } from "../lib/analytics/gtm-snippet.ts";
import {
  ACCEPT_ALL,
  CONSENT_MAX_AGE_DAYS,
  CONSENT_SIGNALS,
  CONSENT_STORAGE_KEY,
  CONSENT_UPDATE_EVENT,
  DEFAULT_CONSENT_STATE,
  REJECT_ALL,
  buildConsentDefaultScript,
  parseStoredConsent,
  saveConsent,
  toConsentState,
} from "../lib/analytics/consent.ts";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

const ORIGIN = "https://corevia-software.com";
const portfolio = {
  projects: { summit: "Summit & Stone — Construction OS" },
  hosts: { "construction-os-eta.vercel.app": "summit" },
};
const classify = (href, extra = {}) =>
  classifyLinkClick({ href, pageOrigin: ORIGIN, portfolio, ...extra });

/* ---------------------------------------------------------------- payloads */

test("payload carries only allowlisted parameters", () => {
  const payload = buildPayload("view_service", {
    service_name: "custom_software",
    // @ts-expect-error — not allowlisted, must be dropped
    customer_name: "Ana Pérez",
  });
  assert.equal(payload.event, "view_service");
  assert.equal(payload.service_name, "custom_software");
  assert.equal("customer_name" in payload, false);
  for (const key of Object.keys(payload)) {
    assert.ok(key === "event" || ALLOWED_PARAM_KEYS.includes(key), key);
  }
});

test("absent keys are reset so GTM does not reuse stale values", () => {
  const payload = buildPayload("language_switch", { previous_language: "en", selected_language: "es" });
  assert.equal(payload.service_name, undefined);
  assert.ok("service_name" in payload, "key present (as undefined) to overwrite GTM state");
});

test("personal data and sensitive strings are dropped", () => {
  assert.equal(looksSensitive("ana@example.com"), true);
  assert.equal(looksSensitive("+57 324 313 5964"), true);
  assert.equal(looksSensitive("https://wa.me/573243135964?text=Hi"), true);
  assert.equal(looksSensitive("a=b"), true);
  assert.equal(looksSensitive("home-hero-heading"), false);
  assert.equal(looksSensitive("CRM, Dashboards y Sistemas de Gestión"), false);

  const clean = sanitizeParams({
    button_location: "ana@example.com",
    destination_domain: "https://wa.me/573243135964?text=Hola",
    service_name: "3243135964",
    project_name: "Summit",
    page_path: "/en/work?email=a@b.co",
  });
  assert.deepEqual(clean, { project_name: "Summit" });
});

test("values longer than 100 characters are dropped", () => {
  assert.deepEqual(sanitizeParams({ service_name: "x".repeat(101) }), {});
});

/* -------------------------------------------------------- link classifying */

test("WhatsApp click reports only the domain, never the pre-filled message", () => {
  const href =
    "https://wa.me/573243135964?text=" +
    encodeURIComponent("Hi! I'm interested in a custom software project");
  const [hit] = classify(href);
  assert.equal(hit.event, "whatsapp_click");
  assert.deepEqual(hit.params, {
    contact_method: "whatsapp",
    destination_domain: "wa.me",
    cta_name: "contact_whatsapp",
  });
  const payload = buildPayload(hit.event, hit.params);
  assert.equal(JSON.stringify(payload).includes("interested"), false);
  assert.equal(JSON.stringify(payload).includes("573243135964"), false);
});

test("tel: and mailto: links never include the number or address", () => {
  const [phone] = classify("tel:+14706832542");
  assert.equal(phone.event, "phone_click");
  assert.equal(JSON.stringify(buildPayload(phone.event, phone.params)).includes("470"), false);

  const [mail] = classify("mailto:someone@example.com");
  assert.equal(mail.event, "email_click");
  assert.equal(JSON.stringify(buildPayload(mail.event, mail.params)).includes("example"), false);
});

test("social links are generic cta_click events named after the platform", () => {
  assert.deepEqual(classify("https://www.instagram.com/corevia_software/")[0], {
    event: "cta_click",
    params: { cta_name: "social_instagram", destination_domain: "www.instagram.com" },
  });
  assert.equal(classify("https://www.facebook.com/coreviasoftware/")[0].params.cta_name, "social_facebook");
});

test("portfolio live-site links are demo_click with the stable project id and domain only", () => {
  const [hit] = classify("https://construction-os-eta.vercel.app/");
  assert.equal(hit.event, "demo_click");
  assert.deepEqual(hit.params, {
    project_name: "summit",
    destination_domain: "construction-os-eta.vercel.app",
    cta_name: "view_demo",
  });
});

test("consultation links are cta_click(schedule_consultation) in both languages", () => {
  for (const href of ["/en/book-consultation", "/es/book-consultation/"]) {
    assert.deepEqual(classify(href), [
      {
        event: "cta_click",
        params: { cta_name: "schedule_consultation", service_name: undefined, project_name: undefined },
      },
    ]);
  }
  assert.deepEqual(classify("/en/services"), [], "plain navigation is not a CTA");
});

test("a service card CTA is exactly one cta_click carrying the stable service id", () => {
  const results = classify("/es/book-consultation", {
    service: { name: "ai_automation" },
    cta: "request_quote",
  });
  assert.equal(results.length, 1);
  assert.equal(results[0].event, "cta_click");
  assert.equal(results[0].params.cta_name, "request_quote");
  assert.equal(results[0].params.service_name, "ai_automation");
});

test("an explicit data-analytics-cta names the CTA; project pages add project_name", () => {
  assert.equal(classify("/en/about", { cta: "explore_services" })[0].params.cta_name, "explore_services");
  assert.equal(
    classify("/en/book-consultation", { currentProjectId: "summit" })[0].params.project_name,
    "summit"
  );
  assert.deepEqual(classify("https://example.org/", { cta: "a" }), [], "external links are not CTAs");
});

test("every link produces at most one event", () => {
  const hrefs = [
    "tel:+14706832542", "mailto:a@b.co", "https://wa.me/573243135964",
    "https://www.instagram.com/x", "https://construction-os-eta.vercel.app/",
    "/en/book-consultation", "/en/services",
  ];
  for (const href of hrefs) {
    assert.ok(classify(href, { service: { name: "s" }, cta: "c" }).length <= 1, href);
  }
});

test("unrelated, unsafe or malformed links produce no event", () => {
  assert.deepEqual(classify("https://example.org/"), []);
  assert.deepEqual(classify("javascript:alert(1)"), []);
  assert.deepEqual(classify("#main-content"), []);
});

/* ------------------------------------------------------------ page context */

test("page_path and page_language derive from the URL (pathname only)", () => {
  assert.deepEqual(getPageContext("/es/contact"), { page_path: "/es/contact", page_language: "es" });
  assert.deepEqual(getPageContext("/en"), { page_path: "/en", page_language: "en" });
  assert.deepEqual(getPageContext("/en/work/summit?utm_source=x#top"), {
    page_path: "/en/work/summit",
    page_language: "en",
  });
  assert.equal(getProjectIdFromPath("/es/work/cgs-operations-hub"), "cgs-operations-hub");
  assert.equal(getProjectIdFromPath("/en/work"), undefined);
});

/* --------------------------------------------------------------- dataLayer */

test("pushGtmEvent pushes one object to dataLayer and never throws", () => {
  const original = globalThis.window;
  try {
    resetPushGuard();
    globalThis.window = { dataLayer: [] };
    const payload = pushGtmEvent("generate_lead", { contact_method: "form", page_language: "en" });
    assert.equal(window.dataLayer.length, 1);
    assert.equal(window.dataLayer[0].event, "generate_lead");
    assert.equal(payload.contact_method, "form");
    assert.ok(isValidEventId(payload.event_id), "every event carries a unique event_id");
    assert.equal(
      pushGtmEvent("generate_lead", { contact_method: "form", page_language: "en" }),
      null,
      "an identical push inside the duplicate window is dropped"
    );
    assert.equal(window.dataLayer.length, 1);
    const second = pushGtmEvent("generate_lead", { contact_method: "phone" });
    assert.notEqual(second.event_id, payload.event_id);
    const own = pushGtmEvent("generate_lead", { event_id: "sub-abc12345" });
    assert.equal(own.event_id, "sub-abc12345", "a caller-supplied id (submission id) is preserved");

    globalThis.window = { dataLayer: Object.freeze([]) }; // push() throws
    assert.equal(pushGtmEvent("generate_lead"), null);

    delete globalThis.window; // server render
    assert.equal(pushGtmEvent("generate_lead"), null);
  } finally {
    globalThis.window = original;
  }
});

/* ----------------------------------------------------- GTM + consent script */

test("GTM id validation", () => {
  assert.equal(parseGtmId("GTM-W2454D4V"), "GTM-W2454D4V");
  assert.equal(parseGtmId(" GTM-W2454D4V "), "GTM-W2454D4V");
  assert.equal(parseGtmId("G-53RMTWP0FY"), null, "a GA4 Measurement ID is not a container id");
  assert.equal(parseGtmId("16448258276"), null, "a stream id is not a container id");
  assert.equal(parseGtmId(undefined), null);
  assert.throws(() => buildGtmLoaderScript("nope"));
});

test("GTM loader loads the container once and installs no direct gtag.js", () => {
  const script = buildGtmLoaderScript("GTM-W2454D4V");
  assert.equal(script.split("googletagmanager.com/gtm.js").length - 1, 1);
  assert.equal(script.includes("GTM-W2454D4V"), true);
  assert.equal(script.includes("gtag/js"), false);
  assert.equal(script.includes("G-53RMTWP0FY"), false);
});

/* ---------------------------------------------------------- consent mode v2 */

const DAY = 24 * 60 * 60 * 1000;

/** Execute the real inline <head> script with a given localStorage value. */
function runHeadScript(stored) {
  const dataLayer = [];
  const window = {
    dataLayer,
    localStorage: { getItem: (key) => (key === CONSENT_STORAGE_KEY ? stored ?? null : null) },
  };
  runInNewContext(buildConsentDefaultScript(), { window, Date, JSON });
  // gtag() pushes `arguments` objects; normalise them for assertions.
  return dataLayer.map((entry) => Array.from(entry));
}

test("first visit: every optional signal is denied by default, everywhere", () => {
  const commands = runHeadScript(null);
  assert.equal(commands.length, 2);
  const [[cmd, type, state], [set, key, on]] = commands;
  assert.deepEqual([cmd, type], ["consent", "default"]);
  assert.deepEqual({ ...state }, DEFAULT_CONSENT_STATE);
  assert.equal("region" in state, false, "one global default, no regional auto-grant");
  for (const signal of CONSENT_SIGNALS) assert.ok(signal in state, signal);
  assert.equal(state.analytics_storage, "denied");
  assert.equal(state.ad_storage, "denied");
  assert.equal(state.security_storage, "granted");
  assert.deepEqual([set, key, on], ["set", "ads_data_redaction", true]);
});

test("returning visitor: the saved choice is re-applied before GTM loads", () => {
  for (const choice of [ACCEPT_ALL, REJECT_ALL, { analytics: true, advertising: false }]) {
    const stored = JSON.stringify({ v: 1, ts: Date.now() - DAY, ...choice });
    const commands = runHeadScript(stored);
    assert.equal(commands.length, 3);
    const [, , update] = commands[2];
    assert.deepEqual(commands[2].slice(0, 2), ["consent", "update"]);
    const expected = toConsentState(choice);
    for (const [signal, value] of Object.entries(update)) {
      assert.equal(value, expected[signal], `${signal} for ${JSON.stringify(choice)}`);
    }
  }
});

test("expired, outdated or malformed choices are ignored (banner asks again)", () => {
  const old = Date.now() - (CONSENT_MAX_AGE_DAYS + 1) * DAY;
  for (const raw of [
    JSON.stringify({ v: 1, ts: old, analytics: true, advertising: true }),
    JSON.stringify({ v: 0, ts: Date.now(), analytics: true, advertising: true }),
    JSON.stringify({ v: 1, ts: Date.now(), analytics: "yes", advertising: true }),
    "{not json",
  ]) {
    assert.equal(runHeadScript(raw).length, 2, raw);
    assert.equal(parseStoredConsent(raw), null, raw);
  }
  const valid = JSON.stringify({ v: 1, ts: Date.now(), analytics: true, advertising: false });
  assert.deepEqual(
    { ...parseStoredConsent(valid), ts: 0 },
    { v: 1, ts: 0, analytics: true, advertising: false }
  );
});

test("analytics and advertising consent are independent", () => {
  const analyticsOnly = toConsentState({ analytics: true, advertising: false });
  assert.equal(analyticsOnly.analytics_storage, "granted");
  for (const s of ["ad_storage", "ad_user_data", "ad_personalization", "personalization_storage"]) {
    assert.equal(analyticsOnly[s], "denied", s);
  }
  const adsOnly = toConsentState({ analytics: false, advertising: true });
  assert.equal(adsOnly.analytics_storage, "denied");
  assert.equal(adsOnly.ad_user_data, "granted");
});

test("saveConsent stores the choice, updates Google and clears withdrawn cookies", () => {
  const original = globalThis.window;
  const storage = new Map();
  const written = [];
  const document = {
    get cookie() {
      return "_ga=GA1.1.1; _ga_ABC=GS1; _gcl_au=1.1; NEXT_LOCALE=es";
    },
    set cookie(value) {
      written.push(value);
    },
  };
  try {
    globalThis.window = {
      dataLayer: [],
      document,
      location: { hostname: "www.corevia-software.com" },
      localStorage: {
        getItem: (k) => storage.get(k) ?? null,
        setItem: (k, v) => storage.set(k, v),
      },
    };
    saveConsent({ analytics: true, advertising: false }, 1_000);

    const [command, event] = window.dataLayer;
    assert.equal(Object.prototype.toString.call(command), "[object Arguments]");
    assert.deepEqual(Array.from(command), [
      "consent",
      "update",
      toConsentState({ analytics: true, advertising: false }),
    ]);
    assert.deepEqual(event, {
      event: CONSENT_UPDATE_EVENT,
      consent_analytics: "granted",
      consent_advertising: "denied",
    });
    assert.deepEqual(JSON.parse(storage.get(CONSENT_STORAGE_KEY)), {
      v: 1,
      ts: 1_000,
      analytics: true,
      advertising: false,
    });

    // Advertising withdrawn: only ad cookies are expired, on every parent domain.
    assert.ok(written.every((c) => c.startsWith("_gcl_au=;")), written.join(" | "));
    assert.ok(written.some((c) => c.includes("domain=.corevia-software.com")));
    assert.ok(written.every((c) => c.includes("Max-Age=0")));

    written.length = 0;
    saveConsent(REJECT_ALL, 2_000);
    const cleared = new Set(written.map((c) => c.split("=")[0]));
    assert.deepEqual([...cleared].sort(), ["_ga", "_ga_ABC", "_gcl_au"]);
    assert.equal(cleared.has("NEXT_LOCALE"), false, "essential cookies are never touched");
  } finally {
    globalThis.window = original;
  }
});

test("consent UI: equal-weight choices, no pre-ticked optional categories", () => {
  const src = read("components/consent/cookie-consent.tsx");
  for (const action of ["commit(ACCEPT_ALL)", "commit(REJECT_ALL)", "openPreferences"]) {
    assert.ok(src.includes(action), action);
  }
  assert.match(src, /stored \? \{ analytics: stored\.analytics, advertising: stored\.advertising \} : REJECT_ALL/);
  for (const locale of ["en", "es"]) {
    const messages = JSON.parse(read(`messages/${locale}.json`));
    const c = messages.CookieConsent;
    assert.ok(c.acceptAll && c.rejectAll && c.customize && c.save, locale);
    assert.ok(messages.Footer.cookiePreferences, `${locale} footer link`);
    assert.ok(messages.Privacy.sections.cookies, `${locale} privacy disclosure`);
  }
  const es = JSON.parse(read("messages/es.json")).CookieConsent;
  assert.deepEqual(
    [es.acceptAll, es.rejectAll, es.customize],
    ["Aceptar todas", "Rechazar las no esenciales", "Personalizar preferencias"]
  );
});

/* ------------------------------------------------- source-level regressions */

test("generate_lead fires once, only after a confirmed successful submission", () => {
  const src = read("components/sections/book-consultation/consultation-form-flow.tsx");
  const calls = src.match(/trackGenerateLead\(/g) ?? [];
  assert.equal(calls.length, 1, "exactly one conversion call site");

  const failureGuard = src.indexOf("if (!response.ok)");
  const lead = src.indexOf("trackGenerateLead(");
  const confirm = src.indexOf("setStep(CONFIRMATION_STEP)");
  const catchBlock = src.indexOf("} catch (error) {", lead);
  assert.ok(failureGuard > -1 && lead > failureGuard, "after the !response.ok early return");
  assert.ok(confirm > lead, "immediately before the confirmation step");
  assert.ok(catchBlock > lead, "not inside the network-error handler");
  // Not fired from validation or from opening the form.
  const validate = src.slice(src.indexOf("const validateStep"), src.indexOf("const submitInquiry"));
  assert.equal(validate.includes("trackGenerateLead"), false);
});

test("no direct GA4 installation and no hard-coded container ids in source", () => {
  const files = [
    "app/[locale]/layout.tsx",
    "components/analytics/gtm.tsx",
    "components/analytics/analytics-tracker.tsx",
    "lib/analytics/gtm-events.ts",
    "lib/analytics/gtm-snippet.ts",
    "lib/analytics/consent.ts",
    "components/consent/cookie-consent.tsx",
  ];
  for (const file of files) {
    const src = read(file);
    assert.equal(/gtag\/js/.test(src), false, `${file} installs gtag.js`);
    assert.equal(/G-53RMTWP0FY|GTM-W2454D4V/.test(src), false, `${file} hard-codes an id`);
  }
});

test("page views are not pushed manually (the Google tag owns history page views)", () => {
  for (const file of ["components/analytics/analytics-tracker.tsx", "lib/analytics/gtm-events.ts"]) {
    assert.equal(/["']page_view["']/.test(read(file)), false, file);
  }
});

/** Minimal DOM stand-in: closest() walks a parent chain by simple selectors. */
function fakeEl({ tag = "div", attrs = {}, parent = null } = {}) {
  const el = {
    tag,
    attrs,
    parent,
    getAttribute: (name) => (name in attrs ? attrs[name] : null),
    get id() {
      return attrs.id ?? "";
    },
    closest(selector) {
      for (let node = el; node; node = node.parent) {
        if (selector === "[data-analytics-location]" && "data-analytics-location" in node.attrs) return node;
        if (selector === "section" && node.tag === "section") return node;
      }
      return null;
    },
  };
  return el;
}

test("button_location uses explicit markers, never bare header/dialog tags", () => {
  const siteHeader = fakeEl({ tag: "header", attrs: { "data-analytics-location": "header" } });
  assert.equal(getCtaLocation(fakeEl({ parent: siteHeader })), "header");

  const menu = fakeEl({ attrs: { role: "dialog", "data-analytics-location": "mobile_menu" } });
  assert.equal(getCtaLocation(fakeEl({ parent: menu })), "mobile_menu");

  // A page's own semantic <header> (project hero) must NOT be reported as the site header.
  const pageHeader = fakeEl({ tag: "header" });
  const main = fakeEl({ tag: "main", parent: null });
  pageHeader.parent = main;
  assert.equal(getCtaLocation(fakeEl({ parent: pageHeader })), "main");

  const section = fakeEl({ tag: "section", attrs: { "aria-labelledby": "services-heading" } });
  assert.equal(getCtaLocation(fakeEl({ parent: section })), "services-heading");
  assert.equal(getCtaLocation(null), undefined);
});

test("mobile menu booking button passes event so cta_location resolves to mobile_menu", () => {
  const src = read("components/layout/MobileMenu.tsx");
  assert.match(src, /requestOpenBooking\(event\)/);
});

test("consultation form passes container ref so generate_lead captures its placement", () => {
  const src = read("components/sections/book-consultation/consultation-form-flow.tsx");
  assert.match(src, /trackGenerateLead\(\s*containerRef\.current,\s*submissionId,/);
});

test("button_location maps raw markers to the reporting vocabulary", () => {
  const marker = (value) => fakeEl({ attrs: { "data-analytics-location": value } });
  assert.equal(getButtonLocation(marker("header"), "/en"), "navigation");
  assert.equal(getButtonLocation(marker("mobile_menu"), "/en"), "navigation");
  assert.equal(getButtonLocation(marker("footer"), "/es"), "footer");
  assert.equal(getButtonLocation(marker("floating_button"), "/es/work"), "floating_button");
  assert.equal(getButtonLocation(marker("booking_modal"), "/en"), "booking_modal");
  const hero = fakeEl({ tag: "section", attrs: { "aria-labelledby": "home-hero-heading" } });
  assert.equal(getButtonLocation(fakeEl({ parent: hero }), "/en"), "hero");
  assert.equal(getButtonLocation(null, "/es/services"), "service_page");
  assert.equal(getButtonLocation(null, "/en/work/summit"), "portfolio_page");
  assert.equal(getButtonLocation(null, "/en/contact"), "contact_section");
  assert.equal(getButtonLocation(null, "/en"), "page_content");
});

test("button_location mapping never emits a value outside BUTTON_LOCATIONS", () => {
  for (const raw of ["header", "mobile_menu", "footer", "floating_button", "booking_modal", "contact_form", "weird-id", undefined]) {
    const el = raw ? fakeEl({ attrs: { "data-analytics-location": raw } }) : null;
    assert.ok(BUTTON_LOCATIONS.includes(getButtonLocation(el, "/en")), String(raw));
  }
});
