import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { beforeEach, test } from "node:test";

import { pushGtmEvent, resetPushGuard } from "../lib/analytics/gtm-events.ts";
import {
  buildMetaEvent,
  buildScheduleEvent,
  isMetaHostAllowed,
  metaAllowedHostsFromSiteUrl,
  parseMetaPixelId,
} from "../lib/analytics/meta-events.ts";
import {
  META_PIXEL_SCRIPT_URL,
  configureMetaPixel,
  isMetaPixelLoaded,
  resetMetaPixel,
  setMetaAdvertisingConsent,
  suspendMetaPixel,
  trackConsultationScheduled,
  trackMetaPageView,
} from "../lib/analytics/meta-pixel.ts";
import {
  isCalendlyOrigin,
  parseCalendlyScheduled,
} from "../lib/analytics/schedule.ts";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const PIXEL = "1708200834285245";
const HOSTS = ["corevia-software.com", "www.corevia-software.com"];

/** A minimal browser: records script tags and keeps fbq calls in the stub queue. */
function installWindow({ hostname = "corevia-software.com", webdriver = false } = {}) {
  const scripts = [];
  const firstScript = { parentNode: { insertBefore: (el) => scripts.push(el) } };
  const store = new Map();
  globalThis.sessionStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  };
  globalThis.window = {
    dataLayer: [],
    location: { origin: `https://${hostname}`, hostname },
    navigator: { webdriver },
    document: {
      createElement: () => ({}),
      getElementsByTagName: () => [firstScript],
    },
  };
  return { scripts, w: globalThis.window };
}

/** Calls recorded by the official fbq stub (loaded script is absent in tests). */
const calls = (w) => (w.fbq?.queue ?? []).map((a) => Array.from(a));
const tracked = (w, name) => calls(w).filter((c) => c[0] === "track" && c[1] === name);

beforeEach(() => {
  resetMetaPixel();
  resetPushGuard();
  delete globalThis.window;
  delete globalThis.sessionStorage;
});

/* ------------------------------------------------------------------ config */

test("pixel id must be numeric; production hosts only", () => {
  assert.equal(parseMetaPixelId(PIXEL), PIXEL);
  assert.equal(parseMetaPixelId(" 1708200834285245 "), PIXEL);
  assert.equal(parseMetaPixelId(""), null);
  assert.equal(parseMetaPixelId(undefined), null);
  assert.equal(parseMetaPixelId("abc"), null);
  assert.deepEqual(metaAllowedHostsFromSiteUrl("https://corevia-software.com"), HOSTS);
  assert.deepEqual(metaAllowedHostsFromSiteUrl("https://www.corevia-software.com"), HOSTS);
  assert.equal(isMetaHostAllowed("corevia-software.com", HOSTS), true);
  assert.equal(isMetaHostAllowed("WWW.corevia-software.com", HOSTS), true);
  for (const bad of ["localhost", "127.0.0.1", "coreviasoftware-abc.vercel.app", "evil-corevia-software.com", ""]) {
    assert.equal(isMetaHostAllowed(bad, HOSTS), false, bad);
  }
});

test("inert on previews, localhost, automated browsers and without an id", () => {
  for (const options of [{ hostname: "coreviasoftware-x.vercel.app" }, { hostname: "localhost" }, { webdriver: true }]) {
    const { scripts, w } = installWindow(options);
    assert.equal(configureMetaPixel({ pixelId: PIXEL, allowedHosts: HOSTS }), false);
    setMetaAdvertisingConsent(true, "/en");
    assert.equal(w.fbq, undefined);
    assert.equal(scripts.length, 0);
    resetMetaPixel();
  }
  const { w } = installWindow();
  assert.equal(configureMetaPixel({ pixelId: "", allowedHosts: HOSTS }), false);
  setMetaAdvertisingConsent(true, "/en");
  assert.equal(w.fbq, undefined);
});

/* ----------------------------------------------------------------- consent */

test("nothing is loaded and nothing is sent before advertising consent", () => {
  const { scripts, w } = installWindow();
  assert.equal(configureMetaPixel({ pixelId: PIXEL, allowedHosts: HOSTS }), true);
  setMetaAdvertisingConsent(false, "/en");
  trackMetaPageView("/en");
  pushGtmEvent("whatsapp_click", { page_path: "/en", contact_method: "whatsapp" });
  pushGtmEvent("generate_lead", { page_path: "/en", contact_method: "form" });
  assert.equal(w.fbq, undefined, "no fbq");
  assert.equal(scripts.length, 0, "no Meta script");
  assert.equal(isMetaPixelLoaded(), false);
});

test("consent loads the pixel once: autoConfig off, init once, one PageView", () => {
  const { scripts, w } = installWindow();
  configureMetaPixel({ pixelId: PIXEL, allowedHosts: HOSTS });
  setMetaAdvertisingConsent(true, "/en");
  setMetaAdvertisingConsent(true, "/en");
  configureMetaPixel({ pixelId: PIXEL, allowedHosts: HOSTS });
  setMetaAdvertisingConsent(true, "/en");

  assert.equal(scripts.length, 1, "script tag inserted once");
  assert.equal(scripts[0].src, META_PIXEL_SCRIPT_URL);
  assert.equal(scripts[0].async, true);
  const all = calls(w);
  assert.deepEqual(all[0], ["set", "autoConfig", false, PIXEL], "automatic matching/collection disabled first");
  assert.deepEqual(all[1], ["init", PIXEL], "init once, with no advanced-matching object");
  assert.equal(all.filter((c) => c[0] === "init").length, 1);
  assert.equal(tracked(w, "PageView").length, 1);
  assert.equal(w.fbq.disablePushState, true);
  // PageView carries an eventID for future server-side deduplication.
  assert.match(tracked(w, "PageView")[0][3].eventID, /^[A-Za-z0-9_-]{8,}$/);
});

test("PageView: once per route change, none for the same path or without consent", () => {
  const { w } = installWindow();
  configureMetaPixel({ pixelId: PIXEL, allowedHosts: HOSTS });
  assert.equal(trackMetaPageView("/en"), false, "before consent");
  setMetaAdvertisingConsent(true, "/en");
  assert.equal(trackMetaPageView("/en"), false, "same path as the initial PageView");
  assert.equal(trackMetaPageView("/en/services"), true);
  assert.equal(trackMetaPageView("/en/services"), false);
  assert.equal(trackMetaPageView("/es/services"), true, "language switch is a new URL");
  assert.equal(tracked(w, "PageView").length, 3);
});

test("withdrawing consent revokes the pixel and stops every send; re-granting resumes", () => {
  const { scripts, w } = installWindow();
  configureMetaPixel({ pixelId: PIXEL, allowedHosts: HOSTS });
  setMetaAdvertisingConsent(true, "/en");
  setMetaAdvertisingConsent(false, "/en");
  assert.deepEqual(calls(w).at(-1), ["consent", "revoke"]);
  const before = calls(w).length;
  pushGtmEvent("whatsapp_click", { page_path: "/en", contact_method: "whatsapp" });
  trackMetaPageView("/en/services");
  assert.equal(calls(w).length, before, "nothing sent after withdrawal");

  setMetaAdvertisingConsent(true, "/en/services");
  assert.equal(scripts.length, 1, "no second script");
  assert.equal(calls(w).filter((c) => c[0] === "init").length, 1, "no second init");
  assert.deepEqual(calls(w).filter((c) => c[0] === "consent").at(-1), ["consent", "grant"]);
  assert.equal(tracked(w, "PageView").length, 2);
});

test("remounting the component does not load or initialise Meta twice", () => {
  const { scripts, w } = installWindow();
  configureMetaPixel({ pixelId: PIXEL, allowedHosts: HOSTS });
  setMetaAdvertisingConsent(true, "/en");
  suspendMetaPixel();
  configureMetaPixel({ pixelId: PIXEL, allowedHosts: HOSTS });
  setMetaAdvertisingConsent(true, "/en");
  assert.equal(scripts.length, 1);
  assert.equal(calls(w).filter((c) => c[0] === "init").length, 1);
});

/* ------------------------------------------------------------------ events */

function ready() {
  const ctx = installWindow();
  configureMetaPixel({ pixelId: PIXEL, allowedHosts: HOSTS });
  setMetaAdvertisingConsent(true, "/en");
  return ctx;
}

test("ViewContent: services and portfolio projects, stable non-sensitive ids", () => {
  const { w } = ready();
  pushGtmEvent("view_service", { page_path: "/en/services", service_name: "web_development" });
  pushGtmEvent("view_portfolio", { page_path: "/en/work/cgs-operations-hub", project_name: "cgs-operations-hub" });
  const views = tracked(w, "ViewContent");
  assert.equal(views.length, 2);
  assert.deepEqual(views[0][2], { content_category: "service", content_name: "web_development" });
  assert.deepEqual(views[1][2], { content_category: "portfolio_project", content_name: "cgs-operations-hub" });
  assert.match(views[0][3].eventID, /^[A-Za-z0-9_-]{8,}$/);
});

test("Contact: WhatsApp, phone and email clicks — contact intent only", () => {
  const { w } = ready();
  pushGtmEvent("whatsapp_click", { page_path: "/en", contact_method: "whatsapp", button_location: "floating_button" });
  pushGtmEvent("phone_click", { page_path: "/en", contact_method: "phone" });
  pushGtmEvent("email_click", { page_path: "/en", contact_method: "email" });
  const contacts = tracked(w, "Contact");
  assert.deepEqual(
    contacts.map((c) => c[2]),
    [{ contact_method: "whatsapp" }, { contact_method: "phone" }, { contact_method: "email" }]
  );
  assert.equal(tracked(w, "Lead").length, 0, "a WhatsApp click is never a Lead");
  assert.equal(tracked(w, "Schedule").length, 0);
});

test("a duplicated dispatch of the same click sends one Contact", () => {
  const { w } = ready();
  pushGtmEvent("whatsapp_click", { page_path: "/en", contact_method: "whatsapp" });
  pushGtmEvent("whatsapp_click", { page_path: "/en", contact_method: "whatsapp" });
  assert.equal(tracked(w, "Contact").length, 1);
});

test("Lead: shares the website event_id and carries no personal data", () => {
  const { w } = ready();
  pushGtmEvent("generate_lead", {
    page_path: "/es/contact",
    contact_method: "form",
    service_name: "ai_automation",
    event_id: "sub-1234abcd",
  });
  const leads = tracked(w, "Lead");
  assert.equal(leads.length, 1);
  assert.deepEqual(leads[0][2], { content_category: "ai_automation" });
  assert.equal(leads[0][3].eventID, "sub-1234abcd");
  const serialised = JSON.stringify(calls(w));
  assert.equal(/@|\+57|\+1 ?470|danielserna|message|phone|email"|"name"/i.test(serialised.replace(/contact_method/g, "")), false);
});

test("events that Meta does not need are never sent", () => {
  const { w } = ready();
  pushGtmEvent("cta_click", { page_path: "/en", cta_name: "start_project" });
  pushGtmEvent("form_start", { page_path: "/en" });
  pushGtmEvent("language_switch", { previous_language: "en", selected_language: "es" });
  pushGtmEvent("demo_click", { project_name: "cgs-operations-hub" });
  assert.equal(calls(w).filter((c) => c[0] === "track").length, 1, "only the initial PageView");
});

test("PII-looking values are dropped before they can reach Meta", () => {
  const { w } = ready();
  pushGtmEvent("whatsapp_click", {
    page_path: "/en?email=a@b.co",
    contact_method: "whatsapp",
    service_name: "someone@example.com",
  });
  const serialised = JSON.stringify(calls(w));
  assert.equal(serialised.includes("@"), false);
  assert.equal(serialised.includes("?email"), false);
});

/* ---------------------------------------------------------------- Schedule */

test("Calendly: only a genuine booking confirmation from calendly.com counts", () => {
  assert.equal(isCalendlyOrigin("https://calendly.com"), true);
  assert.equal(isCalendlyOrigin("https://assets.calendly.com"), true);
  for (const bad of ["http://calendly.com", "https://calendly.com.evil.io", "https://evilcalendly.com", "", undefined, null]) {
    assert.equal(isCalendlyOrigin(bad), false, String(bad));
  }
  const booked = {
    event: "calendly.event_scheduled",
    payload: { event: { uri: "https://api.calendly.com/scheduled_events/AAAAAAAAAAAAAAAA" } },
  };
  assert.deepEqual(parseCalendlyScheduled("https://calendly.com", booked), { bookingKey: "AAAAAAAAAAAAAAAA" });
  assert.deepEqual(parseCalendlyScheduled("https://calendly.com", { event: "calendly.event_scheduled" }), { bookingKey: null });
  // Opening the scheduler, selecting a time, or a spoofed origin are not bookings.
  for (const event of ["calendly.profile_page_viewed", "calendly.event_type_viewed", "calendly.date_and_time_selected"]) {
    assert.equal(parseCalendlyScheduled("https://calendly.com", { event }), null, event);
  }
  assert.equal(parseCalendlyScheduled("https://evil.example", booked), null);
  assert.equal(parseCalendlyScheduled("https://calendly.com", null), null);
  assert.equal(parseCalendlyScheduled("https://calendly.com", "calendly.event_scheduled"), null);
});

test("Schedule: sent once per booking, never without consent, no booking data", () => {
  const { w } = ready();
  assert.equal(trackConsultationScheduled({ bookingKey: "AAAAAAAAAAAAAAAA", pagePath: "/en/book-consultation" }), true);
  assert.equal(trackConsultationScheduled({ bookingKey: "AAAAAAAAAAAAAAAA", pagePath: "/en/book-consultation" }), false, "repeated callback");
  assert.equal(trackConsultationScheduled({ bookingKey: "BBBBBBBBBBBBBBBB" }), true, "a different booking");
  const schedules = tracked(w, "Schedule");
  assert.equal(schedules.length, 2);
  assert.deepEqual(schedules[0][2], { content_name: "consultation" });
  assert.equal(JSON.stringify(schedules).includes("AAAAAAAAAAAAAAAA"), false, "booking id is not sent to Meta");
});

test("Schedule: a page refresh (new page, same session) cannot count a booking twice", () => {
  const first = ready();
  assert.equal(trackConsultationScheduled({ bookingKey: "CCCCCCCCCCCCCCCC" }), true);
  assert.equal(tracked(first.w, "Schedule").length, 1);

  // Simulate a reload: module state is rebuilt, sessionStorage survives.
  const stored = globalThis.sessionStorage;
  resetMetaPixel();
  delete globalThis.window;
  const second = installWindow();
  globalThis.sessionStorage = stored;
  configureMetaPixel({ pixelId: PIXEL, allowedHosts: HOSTS });
  setMetaAdvertisingConsent(true, "/en");
  assert.equal(trackConsultationScheduled({ bookingKey: "CCCCCCCCCCCCCCCC" }), false);
  assert.equal(tracked(second.w, "Schedule").length, 0);
});

test("Schedule without an id collapses repeats; without consent nothing is sent", () => {
  const { w } = ready();
  assert.equal(trackConsultationScheduled({ now: 1_000_000 }), true);
  assert.equal(trackConsultationScheduled({ now: 1_010_000 }), false);
  assert.equal(trackConsultationScheduled({ now: 1_070_000 }), true);
  assert.equal(tracked(w, "Schedule").length, 2);

  resetMetaPixel();
  const cold = installWindow();
  configureMetaPixel({ pixelId: PIXEL, allowedHosts: HOSTS });
  assert.equal(trackConsultationScheduled({ bookingKey: "DDDDDDDDDDDDDDDD" }), false);
  assert.equal(cold.w.fbq, undefined);
});

test("the opened scheduler alone is never a Schedule (only the confirmed message is wired)", () => {
  const flow = read("components/sections/book-consultation/consultation-form-flow.tsx");
  assert.match(flow, /parseCalendlyScheduled\(event\.origin, event\.data\)/);
  assert.match(flow, /if \(booking\) trackScheduleConfirmed\(booking\.bookingKey\)/);
  assert.equal(/trackScheduleConfirmed/.test(read("lib/booking-events.ts")), false);
  assert.equal(/trackScheduleConfirmed|trackConsultationScheduled/.test(read("components/sections/book-consultation/booking-modal.tsx")), false);
});

test("Schedule payload builder is PII-free and deduplicable", () => {
  const payload = buildScheduleEvent("evt-12345678", { origin: "https://corevia-software.com", pagePath: "/en/book-consultation", now: 1_700_000_000_000 });
  assert.equal(payload.event_name, "Schedule");
  assert.equal(payload.event_id, "evt-12345678");
  assert.equal(payload.event_source_url, "https://corevia-software.com/en/book-consultation");
  assert.deepEqual(payload.custom_data, { content_name: "consultation" });
  assert.equal(buildMetaEvent("view_service", { event_id: "evt-12345678", service_name: "ai_automation" }).custom_data.content_name, "ai_automation");
});

/* ------------------------------------------------------------------ source */

test("Lead is only fired from the server-confirmed success path", () => {
  const flow = read("components/sections/book-consultation/consultation-form-flow.tsx");
  const submit = flow.slice(flow.indexOf("const submitInquiry"), flow.indexOf("const goNext"));
  const okCheck = submit.indexOf("if (!response.ok)");
  const lead = submit.indexOf("trackGenerateLead(");
  assert.ok(okCheck > 0 && lead > okCheck, "generate_lead (→ Meta Lead) only after the !ok early return");
  assert.match(submit.slice(okCheck, lead), /return;/);
  assert.equal((flow.match(/trackGenerateLead\(/g) ?? []).length, 1);
  // Meta is reached only through the shared stream, never called from forms.
  assert.equal(/fbq\(|meta-pixel/.test(flow), false);
});

test("wiring: one Pixel installation, consent-gated, no noscript tracker, no secrets", () => {
  const layout = read("app/[locale]/layout.tsx");
  assert.equal((layout.match(/<MetaPixel/g) ?? []).length, 1);
  assert.match(layout, /parseMetaPixelId\(process\.env\.NEXT_PUBLIC_META_PIXEL_ID\)/);
  assert.match(layout, /isGtmEnabled\(\) \|\| metaPixelId \? <CookieConsent/);

  const component = read("components/analytics/meta-pixel.tsx");
  assert.match(component, /readStoredConsent\(\)\?\.advertising === true/);
  assert.match(component, /CONSENT_CHANGED_WINDOW_EVENT/);

  const runtime = read("lib/analytics/meta-pixel.ts");
  assert.match(runtime, /connect\.facebook\.net\/en_US\/fbevents\.js/);
  assert.match(runtime, /"autoConfig", false/);

  // The pixel id is only ever read from the environment; no id, token or
  // facebook.com/tr noscript tracker is hard-coded anywhere in app code.
  const everything = [layout, component, runtime, read("lib/analytics/meta-events.ts")].join("\n");
  assert.equal(everything.includes(PIXEL), false, "no hard-coded pixel id");
  assert.equal(/facebook\.com\/tr|noscript/i.test(everything.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "")), false);
  assert.equal(/EAA[A-Za-z0-9]{20,}/.test(everything), false, "no access token");
  assert.equal(/fbq\("init", state\.pixelId, \{/.test(runtime), false, "no advanced matching object");

  // Withdrawing consent also removes Meta's cookies.
  assert.match(read("lib/analytics/consent.ts"), /ADVERTISING_COOKIE = \/\^\(_gcl_\.\+\|_gac_\.\+\|_fbp\|_fbc\)\$\//);
});

test("consent copy and privacy policy disclose Meta in English and Spanish", () => {
  for (const [locale, needle] of [["en", "Meta"], ["es", "Meta"]]) {
    const messages = JSON.parse(read(`messages/${locale}.json`));
    assert.ok(messages.CookieConsent.categories.advertising.description.includes(needle), locale);
    assert.ok(messages.Privacy.sections.cookies.body.includes("Meta Pixel") || messages.Privacy.sections.cookies.body.includes("Píxel de Meta"), locale);
    assert.ok(messages.Privacy.sections.cookies.body.includes("Meta Platforms"), locale);
  }
});
