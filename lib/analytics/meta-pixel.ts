/**
 * Meta Pixel runtime (browser) — consent-gated, single-instance, PII-free.
 *
 * This is the official Pixel bootstrap (https://developers.facebook.com/docs/meta-pixel)
 * adapted to a Next.js App Router site:
 *
 * - Nothing is loaded until the visitor grants ADVERTISING consent. Before
 *   that there is no `fbq`, no request to Meta and no Meta cookie. (The
 *   `<noscript>` image from the official snippet is deliberately omitted: it
 *   would contact Meta without consent.)
 * - Runs only on the real site (see `isMetaHostAllowed`) and never in automated
 *   browsers (`navigator.webdriver`), so previews, localhost and test runs
 *   cannot pollute production analytics.
 * - Loaded once (`fbq` stub + async `fbevents.js`), initialised once.
 * - Automatic collection is off: `autoConfig=false` disables automatic advanced
 *   matching (no email/phone/name hashing from form fields) and automatic
 *   button-click / page-metadata events. Advanced matching is NOT enabled.
 * - Pixel PageView on history changes is disabled (`disablePushState`) and sent
 *   by us once per real route change, so there are no duplicate PageViews.
 * - Conversion events arrive through the same sanitised, de-duplicated stream
 *   as the GTM events (`subscribeToGtmEvents`) and carry the same `event_id`
 *   as the eventual server-side Conversions API call.
 * - Withdrawing consent revokes the Pixel (`fbq("consent","revoke")`), stops
 *   every send and the consent module removes `_fbp` / `_fbc`.
 *
 * Dependency-free (no `@/` aliases, no React) so it runs in the Node test runner.
 */

import { createEventId, subscribeToGtmEvents, type GtmPayload } from "./gtm-events.ts";
import {
  buildMetaEvent,
  buildScheduleEvent,
  isMetaHostAllowed,
  parseMetaPixelId,
  toPixelCall,
  type MetaEventPayload,
} from "./meta-events.ts";

export const META_PIXEL_SCRIPT_URL = "https://connect.facebook.net/en_US/fbevents.js";

type Fbq = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[];
  push: Fbq;
  loaded: boolean;
  version: string;
  disablePushState?: boolean;
  allowDuplicatePageViews?: boolean;
};

type MetaWindow = {
  fbq?: Fbq;
  _fbq?: Fbq;
  document?: Document;
  location?: { origin?: string; hostname?: string };
  navigator?: { webdriver?: boolean };
};

function metaWindow(): MetaWindow | null {
  const w = (globalThis as { window?: MetaWindow }).window;
  return w ?? null;
}

type RuntimeState = {
  pixelId: string | null;
  loaded: boolean;
  granted: boolean;
  lastPageView: string | null;
  unsubscribe: (() => void) | null;
};

const state: RuntimeState = {
  pixelId: null,
  loaded: false,
  granted: false,
  lastPageView: null,
  unsubscribe: null,
};

/** Test helper: forget everything (also unsubscribes from the event stream). */
export function resetMetaPixel() {
  state.unsubscribe?.();
  state.pixelId = null;
  state.loaded = false;
  state.granted = false;
  state.lastPageView = null;
  state.unsubscribe = null;
  scheduleSeen.clear();
  lastKeylessSchedule = 0;
}

/**
 * The Pixel component unmounted: stop listening and sending, but keep the
 * loaded/initialised flags so a remount never loads or initialises Meta twice.
 */
export function suspendMetaPixel() {
  state.unsubscribe?.();
  state.unsubscribe = null;
  state.granted = false;
  state.lastPageView = null;
}

export function isMetaPixelLoaded(): boolean {
  return state.loaded;
}

export function isMetaPixelGranted(): boolean {
  return state.granted;
}

/**
 * Prepare the runtime. Returns false (and stays completely inert) when the id
 * is missing/invalid, the host is not the production site, or the browser is
 * automated. Safe to call repeatedly.
 */
export function configureMetaPixel(options: {
  pixelId: string | null | undefined;
  allowedHosts: readonly string[];
}): boolean {
  const w = metaWindow();
  const pixelId = parseMetaPixelId(options.pixelId);
  if (!w || !pixelId) return false;
  if (!isMetaHostAllowed(w.location?.hostname ?? "", options.allowedHosts)) return false;
  if (w.navigator?.webdriver === true) return false;

  state.pixelId = pixelId;
  if (!state.unsubscribe) {
    state.unsubscribe = subscribeToGtmEvents(onWebsiteEvent);
  }
  return true;
}

/** The official `fbq` stub + async script tag, executed once. */
function installFbq(w: MetaWindow): Fbq | null {
  if (w.fbq) return w.fbq;
  const doc = w.document;
  if (!doc) return null;

  const fbq = function () {
    // The official stub queues the real `arguments` object.
    // eslint-disable-next-line prefer-rest-params
    const args = arguments;
    // eslint-disable-next-line prefer-spread -- `arguments` must reach callMethod unchanged
    if (fbq.callMethod) fbq.callMethod.apply(fbq, args as unknown as unknown[]);
    else fbq.queue.push(args);
  } as Fbq;
  if (!w._fbq) w._fbq = fbq;
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = "2.0";
  fbq.queue = [];
  // We send one PageView per route change ourselves.
  fbq.disablePushState = true;
  fbq.allowDuplicatePageViews = true;
  w.fbq = fbq;

  const script = doc.createElement("script");
  script.async = true;
  script.src = META_PIXEL_SCRIPT_URL;
  const first = doc.getElementsByTagName("script")[0];
  if (first?.parentNode) first.parentNode.insertBefore(script, first);
  else doc.head?.appendChild(script);
  return fbq;
}

function send(name: string, data: Record<string, unknown> | undefined, eventId: string) {
  const w = metaWindow();
  const fbq = w?.fbq;
  if (!fbq) return false;
  fbq("track", name, data ?? {}, { eventID: eventId });
  return true;
}

/**
 * Apply the visitor's current ADVERTISING choice. First grant loads and
 * initialises the Pixel and sends the page's PageView; later grants re-enable
 * it; a withdrawal revokes it. `pagePath` is the current route (no query).
 */
export function setMetaAdvertisingConsent(granted: boolean, pagePath: string) {
  const w = metaWindow();
  if (!w || !state.pixelId) return;

  if (!granted) {
    if (state.granted && w.fbq) w.fbq("consent", "revoke");
    state.granted = false;
    state.lastPageView = null;
    return;
  }
  if (state.granted) return;
  state.granted = true;

  const wasLoaded = state.loaded;
  const fbq = installFbq(w);
  if (!fbq) {
    state.granted = false;
    return;
  }
  if (!wasLoaded) {
    // Order matters: disable automatic collection BEFORE init.
    fbq("set", "autoConfig", false, state.pixelId);
    fbq("init", state.pixelId);
    state.loaded = true;
  } else {
    fbq("consent", "grant");
  }
  trackMetaPageView(pagePath);
}

/** One PageView per real route change; the same path twice in a row is ignored. */
export function trackMetaPageView(pagePath: string): boolean {
  if (!state.granted || !state.loaded) return false;
  if (state.lastPageView === pagePath) return false;
  state.lastPageView = pagePath;
  return send("PageView", undefined, createEventId());
}

/** Send one already-built Meta event. Never throws; nothing without consent. */
export function trackMetaEvent(payload: MetaEventPayload): boolean {
  try {
    if (!state.granted || !state.loaded) return false;
    const call = toPixelCall(payload);
    return send(call.name, call.data, call.eventId);
  } catch {
    return false;
  }
}

/** Bridge: every pushed website event that Meta cares about. */
function onWebsiteEvent(payload: GtmPayload) {
  const metaEvent = buildMetaEvent(payload.event, payload, {
    origin: metaWindow()?.location?.origin,
  });
  if (metaEvent) trackMetaEvent(metaEvent);
}

/* --------------------------------------------------------------- Schedule */

const scheduleSeen = new Set<string>();
let lastKeylessSchedule = 0;
/** A booking confirmation without an identifier repeats within this window → one event. */
export const SCHEDULE_KEYLESS_WINDOW_MS = 60_000;
const SCHEDULE_STORAGE_KEY = "corevia_meta_schedule_seen";

function readSeen(): string[] {
  try {
    const raw = (globalThis as { sessionStorage?: Storage }).sessionStorage?.getItem(
      SCHEDULE_STORAGE_KEY
    );
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

function rememberSeen(key: string) {
  try {
    const next = [...readSeen(), key].slice(-20);
    (globalThis as { sessionStorage?: Storage }).sessionStorage?.setItem(
      SCHEDULE_STORAGE_KEY,
      JSON.stringify(next)
    );
  } catch {
    // Private mode: the in-memory guard still applies for this page.
  }
}

/**
 * Meta `Schedule` for a scheduler-CONFIRMED booking, at most once per booking:
 * the booking identifier is remembered in memory and sessionStorage, so a page
 * refresh, a retry or a repeated callback cannot count it twice. Without an
 * identifier, repeats inside one minute are collapsed.
 *
 * Nothing about the booking (invitee, time, notes) is ever sent to Meta.
 * Returns true only when an event was actually sent.
 */
export function trackConsultationScheduled(options: {
  bookingKey?: string | null;
  pagePath?: string;
  now?: number;
}): boolean {
  try {
    const now = options.now ?? Date.now();
    const key = options.bookingKey?.trim();
    if (key) {
      if (scheduleSeen.has(key) || readSeen().includes(key)) return false;
    } else if (lastKeylessSchedule && now - lastKeylessSchedule < SCHEDULE_KEYLESS_WINDOW_MS) {
      return false;
    }
    if (!state.granted || !state.loaded) return false;

    if (key) {
      scheduleSeen.add(key);
      rememberSeen(key);
    } else {
      lastKeylessSchedule = now;
    }
    return trackMetaEvent(
      buildScheduleEvent(createEventId(), {
        origin: metaWindow()?.location?.origin,
        pagePath: options.pagePath,
        now,
      })
    );
  } catch {
    return false;
  }
}
