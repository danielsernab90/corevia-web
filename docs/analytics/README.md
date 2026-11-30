# CoreVia analytics — tracking plan, GTM/GA4 setup, CRM & Meta readiness

Container: `GTM-W2454D4V` (published **Version 4**) · GA4 property stream: `G-53RMTWP0FY`

> **Status rule:** the website pushes events to the GTM `dataLayer`. A push alone
> does **not** reach GA4. An event reaches GA4 only when GTM has a **trigger + GA4
> event tag** for it. As of Version 4 only `generate_lead` has one, and it sends no
> parameters. Everything under "GTM configuration" below is still to be done by the
> container owner. Do not treat any event as "received by GA4" until it is seen in
> **GTM Preview** *and* **GA4 DebugView** (checklist at the end).

## 1. Architecture

```
UI ──► lib/analytics/track.ts / analytics-tracker.tsx ──► pushGtmEvent()
                                                           │ allowlist + PII filter + event_id
                                                           ▼
                                                  window.dataLayer ──► GTM ──► GA4 (and, later, Meta)
```

- `lib/analytics/gtm-events.ts` — event catalog (`GTM_EVENTS`), parameter allowlist, PII
  filter, link classifier, `pushGtmEvent`. Dependency-free and unit-tested.
- `components/analytics/analytics-tracker.tsx` — **one** passive document-level click
  listener for every link-based event, plus `view_portfolio`. A click yields at most one event.
- `lib/analytics/track.ts` — helpers for non-link events (`form_start`, `generate_lead`,
  `language_switch`, button `cta_click`).
- `lib/analytics/consent.ts` + `components/consent/cookie-consent.tsx` — Consent Mode v2
  (unchanged behaviour). Defaults are denied before GTM loads.
- No `gtag.js` is installed and no page views are pushed manually: the Google tag in GTM
  owns `page_view` (including history changes).

## 2. Events and parameters

Allowed parameters (anything else is dropped before the push; values that look like an
email, phone number, URL or query string are dropped too):
`page_path`, `page_language`, `service_name`, `project_name`, `button_location`,
`contact_method`, `destination_domain`, `cta_name`, `previous_language`,
`selected_language`, and `event_id` (unique id per occurrence; for deduplication only).

| Event | Fires when | Parameters |
|---|---|---|
| `whatsapp_click` | Any link to WhatsApp (floating button, hero, footer, contact…) | `contact_method=whatsapp`, `destination_domain=wa.me`, `button_location`, `page_path`, `page_language` |
| `phone_click` | Any `tel:` link | `contact_method=phone`, `button_location`, `page_path`, `page_language` |
| `email_click` | Any `mailto:` link | `contact_method=email`, `button_location`, `page_path`, `page_language` |
| `cta_click` | Link to `/book-consultation` (`cta_name=book_consultation`), booking buttons that open the modal, Instagram/Facebook links (`cta_name=instagram|facebook`), any link with `data-analytics-cta="<name>"` | `cta_name`, `button_location`, `page_path`, `page_language` (+ `destination_domain` for social) |
| `view_service` | Click on a service card's CTA on `/services` | `service_name` (stable key, e.g. `aiAutomation`), `button_location`, `page_path`, `page_language` |
| `view_portfolio` | A portfolio project page is opened (once per project; a language switch on the same project is not a new view) | `project_name`, `page_path`, `page_language` |
| `demo_click` | Click on a portfolio project's live-site link | `project_name`, `destination_domain`, `button_location`, `page_path`, `page_language` |
| `language_switch` | Visitor switches EN⇄ES | `previous_language`, `selected_language`, `button_location=language_switcher`, `page_path`, `page_language` (= previous language) |
| `form_start` | First real interaction (typing, choosing, pressing into a field) with a form instance — once per instance; plain focus is ignored | `contact_method=form`, `button_location`, `page_path`, `page_language` |
| `generate_lead` | **Only** after `/api/inquiry` returned success — never on validation errors, failures, Skip/Back or a submit click alone; once per submission | `contact_method=form`, `button_location`, `page_path`, `page_language`, `event_id` (= the submission id) |

Notes
- `button_location` is a locale-independent label: explicit markers (`header`, `footer`,
  `mobile_menu`, `booking_modal`, `contact_form`, `cookie_banner`, `floating_whatsapp`) or the
  stable heading id of the enclosing section.
- **There are no individual service pages.** `view_service` therefore means "visitor opened
  a service's call to action". If service detail pages are added later, fire `view_service` there.
- GA4 Enhanced Measurement's automatic **outbound `click`** event is preserved and is *not*
  a lead. It will fire in addition to `whatsapp_click`/`demo_click` for external links — that is
  expected (different event names, so no double counting of the custom events).
- **`form_start` name clash:** GA4 Enhanced Measurement "Form interactions" also emits automatic
  `form_start`/`form_submit`. It must stay **off** (GA4 Admin → Data streams → web stream →
  Enhanced measurement → ⚙ → *Form interactions* off). Note that the published container's
  auto-events block currently reports form interactions as enabled — verify the stream setting.
- The site has a contact/consultation form (used on `/contact`, `/book-consultation` modal,
  `/services`, `/referral`), so `form_start` and `generate_lead` are implemented.

## 3. GTM configuration (to be done in a **new workspace**; Version 4 stays untouched)

Create everything in a fresh workspace and **Submit/Publish as a new version only after
Preview passes**. Version 4 remains available for one-click rollback. Nothing below changes
Consent Mode, the existing Google tag, or the existing triggers.

### 3.1 Variables — type *Data Layer Variable*, Data Layer Version 2

Create one per row. Leave "Set Default Value" **off** (so unset parameters are omitted from GA4).

| Variable name | Data Layer Variable Name |
|---|---|
| `DLV - page_path` | `page_path` |
| `DLV - page_language` | `page_language` |
| `DLV - service_name` | `service_name` |
| `DLV - project_name` | `project_name` |
| `DLV - button_location` | `button_location` |
| `DLV - contact_method` | `contact_method` |
| `DLV - destination_domain` | `destination_domain` |
| `DLV - cta_name` | `cta_name` |
| `DLV - previous_language` | `previous_language` |
| `DLV - selected_language` | `selected_language` |
| `DLV - event_id` | `event_id` (not sent to GA4 now; reserved for the Meta tags later) |

### 3.2 Trigger — new

- **Name:** `CE - Site Custom Events`
- **Type:** Custom Event
- **Event name:** `^(view_service|view_portfolio|demo_click|language_switch|cta_click|whatsapp_click|phone_click|email_click|form_start)$`
- **Use regex matching:** ✔ checked
- **This trigger fires on:** All Custom Events

(`generate_lead` keeps its existing trigger `CE – Generate Lead`; do not add it to the regex, or
it would be sent twice.)

### 3.3 Tag — new

- **Name:** `GA4 - Site Custom Events`
- **Tag type:** Google Analytics: GA4 Event
- **Measurement ID:** `G-53RMTWP0FY` (same as the existing Google tag)
- **Event name:** `{{Event}}` (the built-in *Event* variable — enable it under Variables → Configure if needed)
- **Event parameters:**

| Parameter name | Value |
|---|---|
| `page_path` | `{{DLV - page_path}}` |
| `page_language` | `{{DLV - page_language}}` |
| `service_name` | `{{DLV - service_name}}` |
| `project_name` | `{{DLV - project_name}}` |
| `button_location` | `{{DLV - button_location}}` |
| `contact_method` | `{{DLV - contact_method}}` |
| `destination_domain` | `{{DLV - destination_domain}}` |
| `cta_name` | `{{DLV - cta_name}}` |
| `previous_language` | `{{DLV - previous_language}}` |
| `selected_language` | `{{DLV - selected_language}}` |

- **Send user properties / ecommerce data:** off
- **Trigger:** `CE - Site Custom Events`
- **Advanced → Consent settings:** leave *No additional consent required* — Google tags honour
  Consent Mode natively (denied `analytics_storage` ⇒ cookieless pings, no identifiers). If you
  want **no** hit at all before consent, choose *Require additional consent* → `analytics_storage`.
- **Tag firing options:** Once per event.

### 3.4 Tag — edit existing (inside the same workspace)

Open **`GA4 – Generate Lead`** (tag id 9, event `generate_lead`, trigger `CE – Generate Lead`)
and add event parameters: `page_path`, `page_language`, `contact_method`, `button_location`
(values `{{DLV - …}}` as above). Keep event name, trigger and Measurement ID unchanged.

### 3.5 Remaining checks in GTM

- Do **not** add a second Google tag or a GA4 *page_view* tag (the existing Google tag already
  sends `page_view`, history-change page views and Enhanced Measurement events).
- Do **not** add `form_start` to any auto form trigger (see the name-clash note above).

## 4. GA4 configuration

1. **Admin → Data display → Custom definitions → Create custom dimension** (scope **Event**),
   one per parameter, *Event parameter* = the exact name:
   `button_location`, `contact_method`, `cta_name`, `service_name`, `project_name`,
   `destination_domain`, `page_language`, `previous_language`, `selected_language`, `page_path`
   (name it "Event page path" to avoid confusion with the built-in *Page path*). Dimensions only
   populate from the moment they are created; allow up to 24 h before they appear in reports.
2. **Admin → Data display → Events:** mark **`generate_lead`** as a **key event** (the published
   container already marks `qualify_lead`, `close_convert_lead` and `purchase`).
   `whatsapp_click`, `phone_click` and `email_click` are *contact intent*, not leads — keep them
   as ordinary events and report them in Explorations (or mark them key events only if you
   deliberately want them counted as conversions).
3. **Enhanced measurement:** keep *Form interactions* off (see §2).
4. **Data collection:** Google signals is enabled in the container; keep Consent Mode as is.

## 5. Campaign attribution (website side, for CRM — never sent to GA4)

`components/analytics/attribution-capture.tsx` + `lib/analytics/attribution.ts`

- Captures per page load: `utm_source|medium|campaign|content|term`, `fbclid`, landing page
  (**pathname only**), referring **hostname** (external only).
- **First touch** is stored once; **latest touch** is replaced only by a visit carrying campaign
  data or an external referrer (a later direct visit does not erase the campaign).
- **Consent-gated:** nothing is stored until the visitor consents. UTMs/landing/referrer need
  *analytics* consent; `fbclid` needs *advertising* consent. Withdrawing consent deletes the record.
  Storage: `localStorage["corevia_attribution"]`, 90-day expiry. A visitor who consents after landing
  on a campaign URL is still attributed (the landing snapshot is kept in memory).
- On a successful submission the sanitised record is sent **to our own `/api/inquiry` only** and
  appears in the internal notification email under "Campaign Attribution". It is **not** added
  to the dataLayer, GA4 or Meta.
- Not yet persisted by the Nest Leads API / SQLite (their schemas have no attribution column) —
  see CRM prerequisites.

## 6. Future CRM and Meta integration (prepared, not activated)

`lib/analytics/future-events.ts` defines the contract for `qualify_lead`, `close_convert_lead` and
`purchase`. They are **server-originated** events, emitted only when a real CRM stage change or
payment happens. Nothing simulates them and the browser never emits them.

**Deduplication:** every browser event has a unique `event_id`. `generate_lead.event_id` equals the
inquiry `submissionId`, which is also sent to the server — so when a Meta Pixel `Lead` (browser) and a
Conversions API `Lead` (server) are both sent with that same id as `event_id`, Meta counts one.
CRM-only stages use `buildServerEventId(event, leadId)` (deterministic, so retries deduplicate).

Planned mapping (`META_EVENT_MAP`): `generate_lead → Lead` (Pixel + CAPI), `qualify_lead →
QualifiedLead` (custom, CAPI), `close_convert_lead → ClosedLead` (custom, CAPI), `purchase →
Purchase` (CAPI).

**Prerequisites before anything is switched on (none exist in the code today):**
1. A real **Meta Pixel / dataset ID** and a **Conversions API access token**, supplied by the
   business as *server-side* environment variables (never `NEXT_PUBLIC_*`).
2. A GTM Meta Pixel tag gated on `ad_storage`/`ad_user_data` consent, using `{{DLV - event_id}}`
   as the Pixel `eventID`.
3. A server endpoint (or CRM webhook) that emits `qualify_lead` / `close_convert_lead` / `purchase`
   with the lead id returned by `/api/inquiry`, hashing any matching data (email/phone) server-side.
4. Persisting `attribution` (and the original `event_id`) with the lead in the Nest Leads API
   schema; capturing the Meta `_fbp`/`_fbc` values only with advertising consent.
5. For server → GA4 events: a GA4 Measurement Protocol API secret (server-side env var) and
   the browser `client_id` captured with the lead (not collected today).
6. Decisions on lead stage definitions (what "qualified" and "closed" mean) and on currency/value rules.

## 7. Verification checklist (required before claiming GA4 receives an event)

1. GTM → **Preview**, connect to `https://corevia-software.com`, accept cookies.
2. For each interaction in §2, confirm in Tag Assistant: the event appears once in the
   timeline, `GA4 - Site Custom Events` (or `GA4 – Generate Lead`) **fired once**, and the
   dataLayer shows the expected parameters and **no** name/phone/email/message.
3. GA4 → Admin → **DebugView**: confirm the same event names and parameters arrive once.
4. After registering custom dimensions, check **Reports → Realtime** and, after 24 h, an Exploration.
5. Submit one clearly labelled test inquiry and confirm `generate_lead` appears exactly once;
   confirm that a validation error, Skip and Back produce no `generate_lead`.
6. Reject cookies in the banner and repeat: events must still obey Consent Mode (no identifiers).
