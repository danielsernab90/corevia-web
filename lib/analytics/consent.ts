/**
 * Google Consent Mode v2 for CoreVia.
 *
 * Dependency-free (no `@/` aliases, no React) so the same code runs in the
 * browser, in the inline <head> script builder, and in the Node test runner.
 *
 * Model
 * - Essential (always on): security_storage, functionality_storage
 *   (language, theme and this consent choice).
 * - Analytics (opt-in): analytics_storage.
 * - Advertising & personalization (opt-in): ad_storage, ad_user_data,
 *   ad_personalization, personalization_storage.
 *
 * Every optional signal is denied until the visitor chooses. The choice is
 * stored in localStorage and re-applied synchronously in <head> on every page
 * load, before Google Tag Manager runs.
 */

export const CONSENT_STORAGE_KEY = "corevia_consent";
export const CONSENT_VERSION = 1;
/** Ask again after this many days so a choice never lasts indefinitely. */
export const CONSENT_MAX_AGE_DAYS = 180;
const CONSENT_MAX_AGE_MS = CONSENT_MAX_AGE_DAYS * 24 * 60 * 60 * 1000;

/** Window event that opens the preferences dialog (e.g. from the footer). */
export const OPEN_COOKIE_PREFERENCES_EVENT = "corevia:open-cookie-preferences";

/** dataLayer event pushed after every saved choice (usable as a GTM trigger). */
export const CONSENT_UPDATE_EVENT = "cookie_consent_update";

/** Window event dispatched after every saved choice (detail = ConsentChoices). */
export const CONSENT_CHANGED_WINDOW_EVENT = "corevia:consent-changed";

export type ConsentChoices = { analytics: boolean; advertising: boolean };

export type StoredConsent = ConsentChoices & { v: number; ts: number };

export type ConsentValue = "granted" | "denied";

export const CONSENT_SIGNALS = [
  "ad_storage",
  "ad_user_data",
  "ad_personalization",
  "analytics_storage",
  "functionality_storage",
  "personalization_storage",
  "security_storage",
] as const;

export type ConsentSignal = (typeof CONSENT_SIGNALS)[number];

export type ConsentState = Record<ConsentSignal, ConsentValue>;

export const DEFAULT_CONSENT_STATE: ConsentState = {
  ad_storage: "denied",
  ad_user_data: "denied",
  ad_personalization: "denied",
  analytics_storage: "denied",
  functionality_storage: "granted",
  personalization_storage: "denied",
  security_storage: "granted",
};

export const ACCEPT_ALL: ConsentChoices = { analytics: true, advertising: true };
export const REJECT_ALL: ConsentChoices = { analytics: false, advertising: false };

const value = (on: boolean): ConsentValue => (on ? "granted" : "denied");

/** Full Consent Mode state for a visitor's choices. */
export function toConsentState(choices: ConsentChoices): ConsentState {
  const ads = value(choices.advertising);
  return {
    ad_storage: ads,
    ad_user_data: ads,
    ad_personalization: ads,
    analytics_storage: value(choices.analytics),
    functionality_storage: "granted",
    personalization_storage: ads,
    security_storage: "granted",
  };
}

/** Validates a stored choice; anything malformed, outdated or expired is ignored. */
export function parseStoredConsent(
  raw: string | null | undefined,
  now: number = Date.now()
): StoredConsent | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Partial<StoredConsent> | null;
    if (!data || data.v !== CONSENT_VERSION) return null;
    if (typeof data.ts !== "number" || !(data.ts > 0)) return null;
    if (now - data.ts >= CONSENT_MAX_AGE_MS) return null;
    if (typeof data.analytics !== "boolean" || typeof data.advertising !== "boolean") {
      return null;
    }
    return {
      v: CONSENT_VERSION,
      ts: data.ts,
      analytics: data.analytics,
      advertising: data.advertising,
    };
  } catch {
    return null;
  }
}

/* ------------------------------------------------------- inline <head> script */

const formatState = (state: ConsentState) =>
  Object.entries(state)
    .map(([signal, v]) => `${signal}:'${v}'`)
    .join(",");

/**
 * Runs synchronously in <head>, before the GTM loader:
 * 1. Consent Mode v2 defaults — every optional signal denied, everywhere.
 * 2. Ads data redaction while advertising consent is denied.
 * 3. A saved, unexpired choice is applied as an immediate `update`, so a
 *    returning visitor's tags never fire with the wrong state.
 */
export function buildConsentDefaultScript(): string {
  const key = JSON.stringify(CONSENT_STORAGE_KEY);
  // Same mapping as toConsentState(); `a` = analytics, `m` = advertising.
  const update =
    "ad_storage:m,ad_user_data:m,ad_personalization:m,analytics_storage:a,personalization_storage:m";
  return [
    "(function(){",
    "var w=window,d=w.dataLayer=w.dataLayer||[];",
    "function g(){d.push(arguments);}",
    `g('consent','default',{${formatState(DEFAULT_CONSENT_STATE)}});`,
    "g('set','ads_data_redaction',true);",
    "try{",
    `var s=JSON.parse(w.localStorage.getItem(${key})||'null');`,
    `if(s&&s.v===${CONSENT_VERSION}&&typeof s.ts==='number'&&s.ts>0&&Date.now()-s.ts<${CONSENT_MAX_AGE_MS}`,
    "&&typeof s.analytics==='boolean'&&typeof s.advertising==='boolean'){",
    "var a=s.analytics?'granted':'denied',m=s.advertising?'granted':'denied';",
    `g('consent','update',{${update}});`,
    "}}catch(e){}",
    "})();",
  ].join("");
}

/* ------------------------------------------------------------ browser side */

type ConsentWindow = {
  dataLayer?: unknown[];
  localStorage?: Storage;
  location?: Location;
};

function browser(): (ConsentWindow & typeof globalThis) | null {
  const w = (globalThis as { window?: ConsentWindow & typeof globalThis }).window;
  return w ?? null;
}

export function readStoredConsent(): StoredConsent | null {
  try {
    return parseStoredConsent(browser()?.localStorage?.getItem(CONSENT_STORAGE_KEY));
  } catch {
    return null;
  }
}

function writeStoredConsent(choices: ConsentChoices, now: number): StoredConsent {
  const stored: StoredConsent = { v: CONSENT_VERSION, ts: now, ...choices };
  try {
    browser()?.localStorage?.setItem(CONSENT_STORAGE_KEY, JSON.stringify(stored));
  } catch {
    // Private mode / storage disabled: the choice still applies to this page.
  }
  return stored;
}

/** GTM only treats real `arguments` objects as gtag() commands, not arrays. */
const gtagCommand = function () {
  // eslint-disable-next-line prefer-rest-params
  return arguments;
} as (...values: unknown[]) => IArguments;

const ANALYTICS_COOKIE = /^(_ga|_ga_.+|_gid|_gat.*)$/;
/** Google (`_gcl_*`, `_gac_*`) and Meta (`_fbp`, `_fbc`) advertising cookies. */
const ADVERTISING_COOKIE = /^(_gcl_.+|_gac_.+|_fbp|_fbc)$/;

/** Expire Google cookies on the current host and each parent domain. */
function clearCookies(pattern: RegExp) {
  const w = browser();
  const doc = (w as { document?: Document } | null)?.document;
  if (!w || !doc) return;
  const names = doc.cookie
    .split(";")
    .map((part) => part.split("=")[0]?.trim())
    .filter((name): name is string => Boolean(name) && pattern.test(name));
  if (names.length === 0) return;

  const labels = (w.location?.hostname ?? "").split(".");
  const domains = [""];
  for (let i = 0; i < labels.length - 1; i += 1) {
    domains.push(`; domain=.${labels.slice(i).join(".")}`);
  }
  for (const name of names) {
    for (const domain of domains) {
      doc.cookie = `${name}=; Max-Age=0; path=/${domain}`;
    }
  }
}

/**
 * Save a choice, tell Google Consent Mode, and remove cookies for any
 * category that was withdrawn. Never throws.
 */
export function saveConsent(choices: ConsentChoices, now: number = Date.now()): StoredConsent {
  const stored = writeStoredConsent(choices, now);
  try {
    const w = browser();
    if (!w) return stored;
    w.dataLayer = w.dataLayer ?? [];
    w.dataLayer.push(gtagCommand("consent", "update", toConsentState(choices)));
    w.dataLayer.push({
      event: CONSENT_UPDATE_EVENT,
      consent_analytics: value(choices.analytics),
      consent_advertising: value(choices.advertising),
    });
    if (!choices.analytics) clearCookies(ANALYTICS_COOKIE);
    if (!choices.advertising) clearCookies(ADVERTISING_COOKIE);
    if (typeof w.dispatchEvent === "function") {
      w.dispatchEvent(new CustomEvent(CONSENT_CHANGED_WINDOW_EVENT, { detail: choices }));
    }
  } catch {
    // Consent handling must never break the page.
  }
  return stored;
}

export function requestOpenCookiePreferences() {
  const w = browser();
  if (!w || typeof w.dispatchEvent !== "function") return;
  w.dispatchEvent(new CustomEvent(OPEN_COOKIE_PREFERENCES_EVENT));
}
