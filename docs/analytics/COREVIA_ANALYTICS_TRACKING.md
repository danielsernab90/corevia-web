# CoreVia analytics — customer-journey tracking, GTM/GA4 setup, CRM & Meta readiness

Container `GTM-W2454D4V` (published **Version 4**) · GA4 stream `G-53RMTWP0FY` · site <https://corevia-software.com>

## 0. Status at a glance

> **Rule:** the website pushes events to the GTM `dataLayer`. A push alone does **not**
> reach GA4 — an event reaches GA4 only when GTM has a trigger + GA4 event tag for it
> **and** that version is published. **Do not treat any event as "received by GA4" until it
> is seen in GTM Preview *and* GA4 DebugView (§10).**

| Area | State |
|---|---|
| 10 typed events pushed to `dataLayer` (allowlisted params, PII filter, `event_id`, duplicate guard) | **Implemented and tested** (unit tests + browser dataLayer tests, local production build and production site) |
| Floating WhatsApp button (global, EN/ES, new prefilled messages) | **Implemented and tested** |
| Campaign attribution capture (UTM, `utm_id`, `ad_id`, `fbclid`, landing, referrer; first + latest touch; consent-gated) | **Implemented and tested** |
| Attribution delivered to our own backend/CRM hand-off (internal email + Command Station message text) | **Implemented**; tested up to the request body/message text. The Command Station forward itself is not reachable from production (see §8) |
| GTM workspace (tag `CoreVia – GA4 Custom Events`, trigger `CoreVia – Custom Events`, 10 DLVs) | **Prepared by the owner — not verified by us.** Check §6 before publishing |
| GTM Version 5 | **Not published** (deliberately) |
| GA4 receiving the new events | **Not verified** — needs Preview + DebugView (§10) |
| GA4 key events / custom dimensions / funnel exploration | **Pending** (§7) |
| CRM lifecycle (`qualify_lead`, `close_convert_lead`, revenue) | **Prepared** (contract + mapping only). No events are simulated |
| Meta Pixel + Conversions API | **Prepared, inert.** No Pixel ID, token, script or request exists (§9) |

## 1. Architecture

```
UI ─► components/analytics/analytics-tracker.tsx  (one delegated click listener, view_portfolio)
UI ─► components/analytics/service-view-observer.tsx (view_service)
UI ─► lib/analytics/track.ts  (form_start, generate_lead, language_switch, modal CTAs)
            │
            ▼
   lib/analytics/gtm-events.ts  pushGtmEvent():
        allowlist + per-parameter shape check + PII filter + event_id + duplicate guard
            ▼
      window.dataLayer ─► GTM (GTM-W2454D4V) ─► GA4   (later: Meta, via the same event_id)
```

- **Single implementation.** GA4 is delivered only through GTM. There is no `gtag.js`
  and no second GTM snippet (verified in the rendered HTML: one `gtm.js` script, zero
  `gtag/js`). No event is ever sent through both paths.
- `lib/analytics/gtm-events.ts` — event catalog, allowlist, `sanitizeParams`, link
  classifier, `pushGtmEvent`. SSR-safe (no `window` ⇒ no-op), never throws, never
  blocks navigation (the listener is passive and runs in the capture phase).
- **Explicit reset:** parameters that do not apply to an event are pushed as `undefined`, so
  GTM's persistent dataLayer model never leaks a previous event's `service_name` etc.
- **Duplicate guard:** an identical push (same name + parameters) within 400 ms is dropped.
  This is what stops a link that also opens the booking modal from producing two `cta_click`s.
- **Consent:** the dataLayer push itself is not consent-gated; Google tags in GTM honour
  Consent Mode v2 (defaults are *denied* before GTM loads; `analytics_storage` denied ⇒
  cookieless pings, no identifiers). Attribution storage *is* gated on consent (§5).
- **Automatic GA4 events are untouched** (`page_view`, `session_start`, `first_visit`,
  `user_engagement`, `scroll`, outbound `click`, `view_search_results`, `file_download`,
  `video_*`). The site never pushes `page_view`. Client-side navigations produced exactly one
  `pushState` (one history change ⇒ one `page_view` from the Google tag); a language switch
  produced one `replaceState`.
- `video_start/progress/complete` Enhanced Measurement only tracks **embedded YouTube** videos.
  CoreVia's only video is a self-hosted `<video>` in the cinematic intro, so those events do
  not apply and are not expected.

## 2. Events (exact names)

Allowed parameters (everything else is dropped before the push): `page_path`,
`page_language`, `service_name`, `project_name`, `button_location`, `contact_method`,
`destination_domain`, `cta_name`, `previous_language`, `selected_language`, plus
`event_id` (unique per occurrence; for deduplication only). Each value must match a strict
shape (stable id / hostname / path / `en|es`); values that look like an email, phone number,
URL or free text are dropped.

| Event | Fires when | Parameters |
|---|---|---|
| `view_service` | A service card on `/services` has been ≥50 % visible for 1.5 s, once per page view (never on page load for cards below the fold; scrolling past quickly fires nothing) | `page_path`, `page_language`, `service_name` |
| `view_portfolio` | A real portfolio project page is opened, once per project per visit | `page_path`, `page_language`, `project_name` |
| `demo_click` | Click on a project's live-demo link (external links keep working) | `page_path`, `page_language`, `project_name`, `destination_domain`, `button_location`, `cta_name=view_demo` |
| `language_switch` | The visitor chooses the other language (never automatic) | `page_path`, `page_language` (= language **before** the switch), `previous_language`, `selected_language`, `button_location` |
| `cta_click` | A CTA link/button that is not WhatsApp/phone/email/demo (see names below) | `page_path`, `page_language`, `cta_name`, `button_location`, `service_name` (service CTAs), `project_name` (on project pages) |
| `whatsapp_click` | Any link to WhatsApp (floating button, hero, footer, contact…) | `page_path`, `page_language`, `button_location`, `contact_method=whatsapp`, `destination_domain=wa.me`, `cta_name=contact_whatsapp` |
| `phone_click` | Any `tel:` link (number never sent) | `…`, `contact_method=phone`, `cta_name=contact_phone` |
| `email_click` | Any `mailto:` link (address never sent). **The site currently has no `mailto:` link**, so this event is implemented but cannot fire today | `…`, `contact_method=email`, `cta_name=contact_email` |
| `form_start` | First real interaction (typing, choosing, pressing into a field) with a form instance — once per instance; plain focus is ignored | `page_path`, `page_language`, `button_location`, `contact_method=form`, `cta_name=contact_form` |
| `generate_lead` | **Only** after `/api/inquiry` returned success, once per form instance. Never on WhatsApp open, submit click, validation error, backend error, Skip/Back or a retry of an already-confirmed submission | `page_path`, `page_language`, `button_location`, `contact_method=form`, `cta_name=contact_form`, `service_name` (only when the selected services map to exactly one service), `event_id` (= submission id) |

**`cta_name` values:** `start_project`, `schedule_consultation`, `request_quote`
(service cards, with `service_name`), `explore_services`, `view_portfolio`, `contact_us`,
`view_demo`, `contact_whatsapp`, `contact_phone`, `contact_email`, `contact_form`,
`social_instagram`, `social_facebook`. Markers live in the markup as
`data-analytics-cta="…"`; link CTAs are mapped to one event only, so there is no overlap with
the contact/demo events.

**`button_location` values** (only ones that exist): `floating_button`, `hero`,
`navigation` (header + mobile menu), `footer`, `contact_section`, `service_page`,
`portfolio_page`, `booking_modal`, `page_content`.

**`service_name` values** (stable, locale-independent, only real services — one per group on
`/services`): `custom_software`, `ai_automation`, `crm_dashboards`, `web_development`,
`business_integrations`, `digital_growth`. ERP, digital catalogs and multimedia are **not**
offered as standalone services and are therefore not tracked as such (video/creative work
belongs to `digital_growth`). Mapping: `lib/analytics/services.ts`.

**`project_name`** is the stable registry id (e.g. `summit`, `montana-inmobiliaria`), not the
translated title. Only registry projects are reported.

### Floating WhatsApp button

`components/shared/floating-whatsapp.tsx`, mounted once in `app/[locale]/layout.tsx`
(all routes, EN/ES). Official WhatsApp glyph in a green circle (`#25D366`), no text, no
bounce, subtle shadow, hover scale, focus ring, `prefers-reduced-motion` respected.
54 px / 16 px offset below `md`, 60 px / 24 px from `md`, safe-area aware, `z-index 42`
(below the cookie banner and dialogs). It rides above the cookie banner via the
`--cookie-banner-offset` variable. Localised accessible label (`Common.whatsappFloating`).
Number: `+57 324 313-5964` (existing verified number). Messages (`lib/whatsapp.ts`):

- ES: `Hola, CoreVia. Me gustaría recibir información sobre sus servicios y soluciones tecnológicas.`
- EN: `Hello, CoreVia. I would like to learn more about your technology services and solutions.`

Click payload (plus `event_id`, pushed before navigation, never delaying it):
`{event:"whatsapp_click", page_path, page_language, button_location:"floating_button", contact_method:"whatsapp", destination_domain:"wa.me", cta_name:"contact_whatsapp"}`.

## 3. GTM — what the workspace must contain

Nothing here changes Consent Mode, the Google tag or existing triggers. Build and test in a
workspace, publish a new version only after Preview passes; Version 4 stays as rollback.

- **Variables** (Data Layer Variable, version 2, *Set Default Value off*): `DLV - page_path`,
  `page_language`, `service_name`, `project_name`, `button_location`, `contact_method`,
  `destination_domain`, `cta_name`, `previous_language`, `selected_language`
  (optionally `event_id`, reserved for Meta).
- **Trigger** `CoreVia – Custom Events` — Custom Event, **regex on**, event name exactly:
  `^(view_service|view_portfolio|demo_click|language_switch|cta_click|whatsapp_click|phone_click|email_click|form_start|generate_lead)$`
- **Tag** `CoreVia – GA4 Custom Events` — GA4 Event, Measurement ID `G-53RMTWP0FY`
  (or the Google tag's configuration), event name `{{Event}}`, the 10 parameters mapped as
  `{{DLV - <name>}}`, trigger `CoreVia – Custom Events`, firing once per event.

### ⚠ `generate_lead` double-send risk

Published Version 4 already contains tag **`GA4 – Generate Lead`** (id 9, trigger
`CE – Generate Lead`, no parameters). Your trigger regex includes `generate_lead`. If both
stay in Version 5, **every lead is sent to GA4 twice**. Before publishing either:

1. remove `generate_lead` from the regex, **or**
2. pause/delete tag 9 (recommended — the new tag also sends the parameters). If
   conversion marking depends on tag 9, mark `generate_lead` as a key event in GA4 instead.

Confirm in Preview that `generate_lead` fires exactly **one** GA4 tag.

### Other GTM checks

- Verify the regex above was saved exactly (no `.*`, no missing alternatives).
- The published container reports Enhanced-Measurement-style form listening enabled
  (`vtp_enableForm:true`). GA4 *Form interactions* also emits automatic `form_start` /
  `form_submit`, which collides with our `form_start`. Keep Form interactions **off** in the
  GA4 stream settings, and do not add a form trigger.
- Do not add a second Google tag or a page_view tag.

## 4. GA4 configuration (pending — manual)

1. **Custom dimensions** (scope Event, parameter = exact name): `button_location`,
   `contact_method`, `cta_name`, `service_name`, `project_name`, `destination_domain`,
   `page_language`, `previous_language`, `selected_language`, `page_path` (name it "Event page
   path"). Reports populate only from creation onward (up to 24 h).
2. **Key events:** mark `generate_lead`. `whatsapp_click`, `phone_click`, `email_click` are
   contact *intent*; keep them as events unless you deliberately want them as conversions.
   The container already marks `qualify_lead`, `close_convert_lead`, `purchase`.
3. **Funnel exploration** (suggested): `session_start` → `view_service`/`view_portfolio` →
   (`cta_click` | `whatsapp_click` | `phone_click`) → `form_start` → `generate_lead`.
   Break down by `page_language`, `service_name`, session source/medium/campaign.
4. **Campaign attribution:** use GA4's standard acquisition dimensions (session/first-user
   source / medium / campaign / content / term). UTMs are deliberately **not** duplicated as
   event parameters or custom dimensions.
5. **Enhanced measurement:** keep *Form interactions* off.

## 5. Campaign attribution & customer journey

`components/analytics/attribution-capture.tsx` + `lib/analytics/attribution.ts`

- Captures per page load: `utm_source|medium|campaign|content|term`, `utm_id`, `ad_id`
  (ad/creative identifier), `fbclid`, landing page (**pathname only**) and referring
  **hostname** (external only).
- **First touch** is stored once and never overwritten; **latest touch** is replaced only
  by a visit with campaign data or an external referrer (a later direct/internal visit does
  not erase the campaign that brought the lead). Internal links are never decorated with UTMs.
- **Consent-gated:** nothing is stored before consent. UTMs/ids/landing/referrer need
  *analytics* consent; `fbclid` needs *advertising* consent (verified: analytics-only consent
  stored UTMs and `ad_id` but not `fbclid`). Withdrawing consent deletes the record. Storage:
  `localStorage["corevia_attribution"]`, 90-day expiry.
- The sanitised record travels **only** to our own `/api/inquiry` with a submitted inquiry, and
  is never added to the dataLayer, GA4 or Meta. **Service of interest**, **language** and
  **contact method** are part of the inquiry itself (and of `generate_lead`).
- Journey stages with no browser signal (qualification, proposal, close, revenue) are **not**
  fabricated; they come from the CRM (§8).

## 6. Privacy and security

- No name, email, phone, free text, WhatsApp message, URL query string or full URL ever reaches
  the dataLayer (allowlist + shape check + PII filter; unit-tested including the WhatsApp
  number and message). Only `destination_domain` is reported for outbound links.
- No secret is in the repository or the bundle; Meta variables are declared empty in
  `.env.example`. Attribution is not stored without consent.
- Consent Mode v2 is unchanged; advertising consent is never assumed.

## 7. Tracking-plan consequences you should know

- There are no individual service pages, so `view_service` is the card-dwell event above.
- `whatsapp_click` / `demo_click` additionally trigger GA4's automatic outbound `click`; that
  is a different event name, so the custom events are not double counted.

## 8. CRM preparation

Findings: website → `/api/inquiry` → (1) Nest Leads API (`lead_source` only; **not deployed in
production**), (2) SQLite fallback (read-only on serverless), (3) Resend email, (4) Command Station
forward (free-text `message`; host not reachable from Vercel). None of the stores has attribution
columns, and no second CRM/database was added.

Implemented now (`lib/analytics/future-events.ts`, `lib/command-station-leads.ts`):

- `buildCrmAttributionLines()` adds `First touch: source=… campaign=… ad_id=… landing=…` /
  `Latest touch: …` lines to the Command Station lead message **only when the visitor consented**
  (no `fbclid`, no PII). The same data is in the internal notification email.
- `CrmLeadRecord` — the agreed interface for the CRM: lead source, campaign, ad creative,
  service, contact method, language, created date, status (`new` → `qualified` → `proposal_sent`
  → `converted`/`lost`), `contract_value`, `collected_revenue`.
- `qualify_lead`, `close_convert_lead`, `purchase` are **server-originated contracts** with
  deterministic ids (`buildServerEventId`); the browser can never emit them (tested).

Still needed (not done): persist attribution + `event_id` as columns in the CRM, a trusted
backend hook that emits `qualify_lead` / `close_convert_lead` / `purchase` on **real** stage
changes (GA4 Measurement Protocol needs a server-side API secret and the browser `client_id`),
and written definitions of "qualified"/"closed" and revenue rules. No fake leads were created
in production and no CRM credential is exposed to the browser.

## 9. Meta Pixel (live, consent-gated) + Conversions API (future)

Pixel ID `1708200834285245` via `NEXT_PUBLIC_META_PIXEL_ID` (Vercel **Production** only; public id,
not a secret). Files: `components/analytics/meta-pixel.tsx` (mounted once in `app/[locale]/layout.tsx`),
`lib/analytics/meta-pixel.ts` (runtime), `lib/analytics/meta-events.ts` (event model),
`lib/analytics/schedule.ts` (Calendly confirmation parsing), tests in `tests/meta-pixel.test.mjs`.

**Loading rules**
- Nothing loads until the visitor grants **advertising** consent (banner or Cookie preferences).
  Before that: no `fbq`, no request to Meta, no Meta cookie. The official snippet's `<noscript>`
  image is intentionally omitted because it would contact Meta without consent.
- Runs only on `corevia-software.com` / `www.` and never in automated browsers
  (`navigator.webdriver`). Previews, localhost and test runs stay inert even if the id leaks.
- One `fbq` stub + async `fbevents.js`, `init` once. `autoConfig=false` (set before `init`) turns off
  automatic advanced matching and automatic button/page-metadata events; advanced matching is **not**
  enabled. Pixel history-PageView is disabled (`disablePushState`); the site sends one PageView per
  real route change (deduplicated per path).
- Withdrawing consent → `fbq('consent','revoke')`, all sending stops, `_fbp`/`_fbc` are removed.

**Events** (all share the website `event_id`, ready for CAPI deduplication)

| Meta event | Fires when | Data sent |
| --- | --- | --- |
| `PageView` | initial load after consent + each client-side route change | none |
| `ViewContent` | a service card is meaningfully viewed (`view_service`); a portfolio project page is opened (`view_portfolio`) | `content_category` (`service`/`portfolio_project`), `content_name` (stable id) |
| `Contact` | click on a WhatsApp, `tel:` or `mailto:` link (intent only) | `contact_method` |
| `Lead` | the server confirmed an inquiry was stored (once per form) | `content_category` = service id, only if exactly one service was selected |
| `Schedule` | Calendly posts `calendly.event_scheduled` from a genuine calendly.com origin | `content_name: consultation` |

Never sent: names, email, phone, message, answers, booking details, values/currency. Opening the
scheduler, validation errors, failed submissions and button clicks without a confirmed result send nothing.
`Schedule` is once per booking (booking id remembered in memory + sessionStorage; not sent to Meta).
The Pixel itself reads the page URL; the site puts no personal data in URLs or query strings.

**Conversions API:** not implemented and not active (no token, no server call exists). The browser
and a future server adapter must reuse the same `event_id` (`buildMetaEvent` already produces the
CAPI-shaped payload). Needs: access token, `META_TEST_EVENT_CODE` testing, privacy review, approval.

**Manual steps in Meta Events Manager:** open the dataset → *Test events*, browse the live site with
the Pixel helper after accepting cookies, and confirm each event arrives once; mark `Lead`/`Schedule`
as the conversions you optimise for; review Aggregated Event Measurement priorities; do not enable
automatic advanced matching.

## 10. Verification checklist (required before claiming GA4 receives an event)

1. GTM → **Preview** on `https://corevia-software.com`; accept cookies.
2. For each interaction in §2 confirm in Tag Assistant: the event appears once, **one** GA4 tag
   fires (watch `generate_lead` — §3), parameters are correct and contain no personal data.
3. GA4 → Admin → **DebugView**: same names/parameters, once each.
4. Register the custom dimensions (§4), then check Realtime and, after 24 h, an Exploration.
5. Submit **one** clearly labelled test inquiry (it emails the notification address) and confirm a
   single `generate_lead`; confirm a validation error, Skip and Back produce none.
6. Reject cookies and repeat: Consent Mode must still apply (no identifiers).

## 11. Testing the website side yourself

- Unit/contract tests: `npm test` (`tests/analytics.test.mjs`, `tests/tracking-plan.test.mjs`).
- In DevTools Console: `dataLayer.filter(d => d.event && !d.event.startsWith("gtm."))` after
  each interaction. Block Google hosts first if you do not want real hits from a test browser.
- Typecheck/lint/build: `npm run typecheck && npm run lint && npm run build`.

## Resource Center (Insights / Recursos)

`/en/insights` and `/es/recursos` (and their articles) use the existing tracking unchanged: consent-aware
PageView on route change (GTM and Meta Pixel), the document-level click classifier for the consultation
CTA (`/book-consultation` → `cta_click`/`schedule_consultation`). No article-specific events are sent.
Share controls are `<button>`s (not links) so they cannot be classified as `whatsapp_click`/social clicks,
which would create a false Contact event. See `docs/insights/PUBLISHING_ARTICLES.md`.
