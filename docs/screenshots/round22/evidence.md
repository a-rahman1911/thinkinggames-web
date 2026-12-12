# Round 22: evidence (cookie banner: bar, tally, two switches, relay)

Checked on 2026-12-12 against production builds (`next build` + `next start`) of this branch and of `main` (9aa0470). The numbers below follow part 5 of the brief.

## How it was checked

- **Four builds**, all against the production dataset, read only. The extra values were overlaid **in memory only** by `scripts/ideas-fixtures/mock.cjs`; nothing was written to Sanity.
  - **M**: `main` (port 3100).
  - **P**: this branch with today's content (port 3000). None of the three new fields is set, so it is the card, asking on and no tally: how it ships.
  - **B**: P plus `bannerStyle: bar` and `countBanner: true` (port 3200).
  - **O**: B plus `askFirst: false` (port 3300).
- **The browser** is Playwright's Chromium with a normal Chrome user agent. `navigator.webdriver` is hidden, because PostHog drops every event from a browser that says it is automated. Screenshots are at device scale 2.
- **Review mode** (`?analytics=debug`, `debug-gpc`) on `localhost` for the design, keyboard and switch checks.
- **Live checks.** `thinkinggames.com` was pointed at the local build, so tracking runs as on the production domain.
  - Every request to anything but the local server is intercepted, recorded and answered locally with an empty 204. The only exception is the site's pictures on `cdn.sanity.io` (read only), so the screenshots look as on the site.
  - PostHog's two hosts (`us.i.posthog.com`, `us-assets.i.posthog.com`) were pointed, on this machine only, at a **local stand-in**. It has its own test certificate, trusted only by the local server. It records what arrives (every header name included) and serves PostHog's own SDK files from `node_modules`, a remote config, and a test NPS survey that triggers on `second_game_opened`. So the relay and the tally's server call really went out, and **nothing reached PostHog**.
- **The relay without cookies (second pass).** P and O were rebuilt after the relay moved from `next.config.mjs` rewrites into `middleware.ts`, so it could drop the Cookie header. 5.6, the curl table and "Live, asking off" are from those builds. The other sections are from the first builds. They don't go through the relay or the middleware, except `/` with the audience cookie, checked again with curl.
- The per-check scripts were run from a scratch folder and are not part of the PR.

## 5.1 Screenshots

Each link is the screenshot; the size is the banner's, in CSS pixels. In every "by itself" shot, the card has two outlined buttons and the bar has **Accept filled** and Decline outlined. That includes the bar's card look at 390. From "Cookie settings" both designs show the current choice ticked and filled (`aria-pressed=true`) with "Your choice now: …". With GPC, "Cookie settings" has the GPC text and only Close.

**Card (as now)**

| | 1440 | 1024 | 768 | 390 |
|---|---|---|---|---|
| Banner by itself, `/parents` | [420×165](1-alone-parents-card-1440.png) | [420×165](1-alone-parents-card-1024.png) | [420×165](1-alone-parents-card-768.png) | [358×187](1-alone-parents-card-390.png) |
| `/` with the welcome pop-up | [420×165](2-welcome-card-1440.png) | [420×165](2-welcome-card-1024.png) | [420×165](2-welcome-card-768.png) | [358×187](2-welcome-card-390.png) |
| "Cookie settings", accepted | [420×201](3-settings-accepted-card-1440.png) | [420×201](3-settings-accepted-card-1024.png) | [420×201](3-settings-accepted-card-768.png) | [358×223](3-settings-accepted-card-390.png) |
| "Cookie settings", declined | [420×201](4-settings-declined-card-1440.png) | [420×201](4-settings-declined-card-1024.png) | [420×201](4-settings-declined-card-768.png) | [358×223](4-settings-declined-card-390.png) |
| GPC (`?analytics=debug-gpc`), "Cookie settings" | [420×144](5-gpc-settings-card-1440.png) | [420×144](5-gpc-settings-card-1024.png) | [420×144](5-gpc-settings-card-768.png) | [358×165](5-gpc-settings-card-390.png) |
| GPC, banner by itself | not shown | not shown | not shown | not shown |

**Bar**

| | 1440 | 1024 | 768 | 390 |
|---|---|---|---|---|
| Banner by itself, `/parents` | [1440×84](1-alone-parents-bar-1440.png) | [1024×84](1-alone-parents-bar-1024.png) | [768×140](1-alone-parents-bar-768.png) | [358×187](1-alone-parents-bar-390.png) |
| `/` with the welcome pop-up | [1440×84](2-welcome-bar-1440.png) | [1024×84](2-welcome-bar-1024.png) | [768×140](2-welcome-bar-768.png) | [358×187](2-welcome-bar-390.png) |
| "Cookie settings", accepted | [1440×112](3-settings-accepted-bar-1440.png) | [1024×112](3-settings-accepted-bar-1024.png) | [768×168](3-settings-accepted-bar-768.png) | [358×223](3-settings-accepted-bar-390.png) |
| "Cookie settings", declined | [1440×112](4-settings-declined-bar-1440.png) | [1024×112](4-settings-declined-bar-1024.png) | [768×168](4-settings-declined-bar-768.png) | [358×223](4-settings-declined-bar-390.png) |
| GPC (`?analytics=debug-gpc`), "Cookie settings" | [1440×82](5-gpc-settings-bar-1440.png) | [1024×84](5-gpc-settings-bar-1024.png) | [768×140](5-gpc-settings-bar-768.png) | [358×165](5-gpc-settings-bar-390.png) |
| GPC, banner by itself | not shown | not shown | not shown | not shown |


**The card is unchanged:** P against M, the banner element and the whole window, pixel for pixel:

| Width | State | Banner | Whole window |
|---|---|---|---|
| 1440 | banner by itself | 420x166, 0 pixels differ | 1440x900, 0 pixels differ |
| 1440 | Cookie settings, accepted | 420x201, 0 pixels differ | 1440x900, 24508 pixels differ |
| 1440 | Cookie settings, declined | 420x201, 0 pixels differ | 1440x900, 0 pixels differ |
| 1024 | banner by itself | 420x166, 0 pixels differ | 1024x768, 0 pixels differ |
| 1024 | Cookie settings, accepted | 420x201, 0 pixels differ | 1024x768, 0 pixels differ |
| 1024 | Cookie settings, declined | 420x201, 0 pixels differ | 1024x768, 0 pixels differ |
| 768 | banner by itself | 420x166, 0 pixels differ | 768x1024, 0 pixels differ |
| 768 | Cookie settings, accepted | 420x201, 0 pixels differ | 768x1024, 75 pixels differ |
| 768 | Cookie settings, declined | 420x201, 0 pixels differ | 768x1024, 0 pixels differ |
| 390 | banner by itself | 358x187, 0 pixels differ | 390x844, 0 pixels differ |
| 390 | Cookie settings, accepted | 358x223, 0 pixels differ | 390x844, 0 pixels differ |
| 390 | Cookie settings, declined | 358x223, 0 pixels differ | 390x844, 0 pixels differ |

The only window differences, at 1440 and 768 with "accepted", are a game picture behind the banner that was still loading: the area and the count change from run to run.

**Asking off** (build O), "Cookie settings" for a visitor who has not chosen: [1440](6-asking-off-settings-no-choice-bar-1440.png), [390](6-asking-off-settings-no-choice-bar-390.png). It says "Tracking is on unless you decline.", with ✓ Accepted pressed. The banner does not show by itself.

**The bar at 1440:**
- [in the list with a game saved](7-bar-list-scrolled-saved-game-1440.png): no saved-list bar and no back-to-top under it;
- [at the end of the page](8-bar-footer-end-1440.png): the footer's last line is clear of it.

## 5.2 Room for the bar (build B, 1440 × 900, review mode)
- Scrolled into the list with one game saved: bar 84px tall at y=816; saved-list bar display: **none**; back-to-top track display: **none** (button visible: false).
- Scrolled to the end: --consent-h = 85px, body padding-bottom = 85px. Footer's last link "Cookie settings" ends at y=674; the footer bar ends at y=815; the bar starts at y=816. **Clear of the bar**.
- "Cookie settings" (the footer's last item) can be clicked there: true.
- After Accept: banner gone (true), body padding-bottom = 0px, --consent-h = "".
- Back in the list after Accept: saved-list bar display **flex**, back-to-top visible **true**.
- Welcome pop-up, card: backdrop padding-bottom 200px; pop-up ends at y=614, banner starts at y=719; banner z-index 101 over backdrop 100; Accept clickable: true.
- Welcome pop-up, bar: backdrop padding-bottom 105px; pop-up ends at y=662, banner starts at y=816; banner z-index 101 over backdrop 100; Accept clickable: true.

## 5.3 Keyboard (focus after each step; main = build M, card = P, bar = B)
- card at 1440: **same focus at every step as main**
- bar at 1440: **same focus at every step as main**
- card at 390: **same focus at every step as main**
- bar at 390: **same focus at every step as main**

The steps, as main and both designs give them at 1440:

    a. Tab 1 → banner: <a> "Privacy policy"
    a. Tab 2 → banner: <button.consent-primary> "Accept"
    a. Tab 3 → banner: <button> "Decline"
    a. Enter on Accept → body
    b. Enter on Cookie settings → banner: <section.consent.consent-wide> "Cookies"
    b. Esc → footer: <button> "Cookie settings"
    b. Tab ×3 → banner: <button> "Decline"
    b. Enter on Decline → footer: <button> "Cookie settings"
    b. reopen, Tab ×3 → banner: <button> "✓ Declined"
    b. Enter on the current choice (✓ Declined) → footer: <button> "Cookie settings"
    c. Tab ×3 → banner: <button> "Decline"
    c. Enter on Decline → body
    d. pop-up open → pop-up: <div.welcome> "×A free guide for teachers and parentsFi"
    d. Tab until the banner's first button → banner: <button.consent-primary> "Accept"
    d. Enter on Accept → pop-up: <div.welcome> "×A free guide for teachers and parentsFi"

The two new class names (`consent-wide`, `consent-primary`) are left out of the comparison. The steps:
- a. the banner by itself;
- b. "Cookie settings", with Esc, Decline and the current choice;
- c. Decline by itself;
- d. with the welcome pop-up open.

## 5.4 The tally

### Review mode, "Count…" on (build B): one console line per row of the table, nothing sent

| Step | Console | Requests to /api/banner |
|---|---|---|
| Load `/parents?gclid=…` (1440) | `[tally] shown computer /parents from_ad` | 0 |
| Accept | `[tally] accepted computer /parents from_ad` | 0 |
| "Cookie settings" → Decline | — | 0 |
| "Cookie settings" → Accept | — | 0 |
| Reload (a choice is stored) | — | 0 |
| Header pill → Teachers | — | 0 |
| New visitor: load `/teachers` (768) | `[tally] shown tablet /teachers` | 0 |
| Header pill → Parents while the banner shows (no reload) | — | 0 |
| Decline | `[tally] declined tablet /parents` | 0 |
| New visitor: load `/?utm_source=…` (390, pop-up open) | `[tally] shown phone / from_ad` | 0 |
| Reload, still no choice (a new page load) | `[tally] shown phone / from_ad` | 0 |
| New visitor with GPC: load `/privacy` (1440) | `[tally] gpc computer other` | 0 |
| "Cookie settings" → Close | — | 0 |
| Reload | `[tally] gpc computer other` | 0 |

### Review mode, "Count…" off (build P, production content): the same steps

| Step | Console | Requests to /api/banner |
|---|---|---|
| Load `/parents?gclid=…` (1440) | — | 0 |
| Accept | — | 0 |
| "Cookie settings" → Decline | — | 0 |
| "Cookie settings" → Accept | — | 0 |
| Reload (a choice is stored) | — | 0 |
| Header pill → Teachers | — | 0 |
| New visitor: load `/teachers` (768) | — | 0 |
| Header pill → Parents while the banner shows (no reload) | — | 0 |
| Decline | — | 0 |
| New visitor: load `/?utm_source=…` (390, pop-up open) | — | 0 |
| Reload, still no choice (a new page load) | — | 0 |
| New visitor with GPC: load `/privacy` (1440) | — | 0 |
| "Cookie settings" → Close | — | 0 |
| Reload | — | 0 |

### Live, as thinkinggames.com, "Count…" off (build P)

Four visits: Parents from an ad (Accept, then "Cookie settings" → Decline); Teachers on a phone (Decline); Teachers on a tablet with GPC ("Cookie settings" opened); Parents with a choice already stored.

- Requests to /api/banner: **0**
- Events that reached the stand-in PostHog from the server: **0**

### Live, as thinkinggames.com, "Count…" on (build B)

Four visits: Parents from an ad (Accept, then "Cookie settings" → Decline); Teachers on a phone (Decline); Teachers on a tablet with GPC ("Cookie settings" opened); Parents with a choice already stored.

- Requests to /api/banner: **5**
  - `{"answer":"shown","device":"computer","page":"/parents","from_ad":true}` · 204 · Cookie header sent: none · 71 bytes
  - `{"answer":"accepted","device":"computer","page":"/parents","from_ad":true}` · 204 · Cookie header sent: none · 74 bytes
  - `{"answer":"shown","device":"phone","page":"/teachers","from_ad":false}` · 204 · Cookie header sent: none · 70 bytes
  - `{"answer":"declined","device":"phone","page":"/teachers","from_ad":false}` · 204 · Cookie header sent: none · 73 bytes
  - `{"answer":"gpc","device":"tablet","page":"/teachers","from_ad":false}` · 204 · Cookie header sent: none · 69 bytes
- Events that reached the stand-in PostHog from the server: **5**
  - POST us.i.posthog.com/i/v0/e/ · event `consent_banner` · distinct_id `banner-tally` · properties `{"answer":"shown","device":"computer","page":"/parents","from_ad":true,"$process_person_profile":false,"$geoip_disable":true}` · x-forwarded-for: none · cookie: none · user-agent: node
  - POST us.i.posthog.com/i/v0/e/ · event `consent_banner` · distinct_id `banner-tally` · properties `{"answer":"accepted","device":"computer","page":"/parents","from_ad":true,"$process_person_profile":false,"$geoip_disable":true}` · x-forwarded-for: none · cookie: none · user-agent: node
  - POST us.i.posthog.com/i/v0/e/ · event `consent_banner` · distinct_id `banner-tally` · properties `{"answer":"shown","device":"phone","page":"/teachers","from_ad":false,"$process_person_profile":false,"$geoip_disable":true}` · x-forwarded-for: none · cookie: none · user-agent: node
  - POST us.i.posthog.com/i/v0/e/ · event `consent_banner` · distinct_id `banner-tally` · properties `{"answer":"declined","device":"phone","page":"/teachers","from_ad":false,"$process_person_profile":false,"$geoip_disable":true}` · x-forwarded-for: none · cookie: none · user-agent: node
  - POST us.i.posthog.com/i/v0/e/ · event `consent_banner` · distinct_id `banner-tally` · properties `{"answer":"gpc","device":"tablet","page":"/teachers","from_ad":false,"$process_person_profile":false,"$geoip_disable":true}` · x-forwarded-for: none · cookie: none · user-agent: node

### Unit tests (`lib/banner-tally.test.mts`, 19)

- **The route:** a valid body on each production host (with and without `www`, and with a port); nothing but the four fields reaches PostHog (no IP address, user agent or cookie); each invalid field dropped; a body over 200 bytes dropped, declared or streamed (200 accepted); any other host sends nothing; PostHog out of reach is still 204.
- **The browser sender:** console lines in review mode; one POST with no cookie, kept alive; `shown` and `gpc` once per page load; nothing with the switch off.

## 5.5 The two switches (review mode, `/parents`)

| State | main (M) | asking on (P) | asking off (O) |
|---|---|---|---|
| no choice | banner **shown**; tracking started ×0, $pageview ×0, [google] ×0, [meta] ×0 | banner **shown**; tracking started ×0, $pageview ×0, [google] ×0, [meta] ×0 | banner not shown; tracking started ×1, $pageview ×1, [google] ×3, [meta] ×5 |
| accepted | banner not shown; tracking started ×1, $pageview ×1, [google] ×3, [meta] ×5 | banner not shown; tracking started ×1, $pageview ×1, [google] ×3, [meta] ×5 | banner not shown; tracking started ×1, $pageview ×1, [google] ×3, [meta] ×5 |
| declined | banner not shown; tracking started ×0, $pageview ×0, [google] ×0, [meta] ×0 | banner not shown; tracking started ×0, $pageview ×0, [google] ×0, [meta] ×0 | banner not shown; tracking started ×0, $pageview ×0, [google] ×0, [meta] ×0 |
| GPC | banner not shown; tracking started ×0, $pageview ×0, [google] ×0, [meta] ×0 | banner not shown; tracking started ×0, $pageview ×0, [google] ×0, [meta] ×0 | banner not shown; tracking started ×0, $pageview ×0, [google] ×0, [meta] ×0 |

### Asking off (build O): "Cookie settings" for a visitor who has not chosen, Decline, then Accept

- Load: banner not shown; tracking started ×1, $pageview ×1, [google] ×3, [meta] ×5.
- Stand-in tracking values planted: cookies _fbp, _ga, _gcl_au, ph_phc_test_posthog; localStorage _gcl_ls, tg_games_opened.
- "Cookie settings": `We use cookies to see how this site is used and to measure our advertising. You can change your choice at any time. Privacy policy / Tracking is on unless you decline. / ✓ Accepted / Decline` (Accept aria-pressed=true).
- Decline: console `[google] consent update {ad_storage: denied, ad_user_data: denied, ad_personalization: denied, analytics_storage: denied} | [meta] consent revoke`; cookies now tg_consent (tg_consent=declined, 365 days); localStorage now "".
- A game opened after Decline: console lines since: 0 `card_clicked`.
- "Cookie settings" → Accept, no reload: console `[analytics debug] started. Events are written here and nothing is sent to PostHog. | [analytics debug] $pageview {site_version: next, $pathname: /parents} | [google] consent update {ad_storage: granted, ad_user_data: granted, ad_personalization: granted, analytics_storage: granted} | [meta] consent grant`; tg_consent=accepted.
- A game opened after that: `[analytics debug] card_clicked (beacon) | [meta] track ViewContent | [meta] trackCustom GameOpenedParent | [google] event game_opened_parent | [google] event conversion`.

### Live, asking off (build O, as thinkinggames.com, with the relay and the stand-in)

- no choice: banner not shown; relay requests 4; events at PostHog's host: $pageview; Google/Meta files asked for: GET www.googletagmanager.com, GET connect.facebook.net; tally: none; to posthog.com from the browser: 0; at the stand-in 4 requests, 0 with a Cookie header
- accepted: banner not shown; relay requests 4; events at PostHog's host: $pageview; Google/Meta files asked for: GET www.googletagmanager.com, GET connect.facebook.net; tally: none; to posthog.com from the browser: 0; at the stand-in 4 requests, 0 with a Cookie header
- declined: banner not shown; relay requests 0; events at PostHog's host: none; Google/Meta files asked for: none; tally: none; to posthog.com from the browser: 0; at the stand-in 0 requests, 0 with a Cookie header
- GPC: banner not shown; relay requests 0; events at PostHog's host: consent_banner; Google/Meta files asked for: none; tally: gpc; to posthog.com from the browser: 0; at the stand-in 1 requests, 0 with a Cookie header

### Unit tests (`lib/analytics.test.mts`)

- All eight combinations of "Ask with a cookie banner first" × no choice, accepted, declined, GPC, on the live host and in review mode.
- Left out counts as on (every document before round 22).
- With asking off, tracking stays off where the switch or the host says so.
- `bannerSetup()` defaults.

## 5.6 PostHog through the relay (build P: production content, asking on, as thinkinggames.com)

**Before Accept** (3 s on /parents): requests to /relay: **0**; to any posthog.com address: **0**; reached the stand-in: **0**; other outside requests: none.

**After Accept** (5 s):
- From the browser to the site's relay: 4 requests: `GET /relay/array/<token>/config.js`, `POST /relay/e/`, `GET /relay/static/1.450.0/surveys.js`, `GET /relay/api/surveys/`
- From the browser to any posthog.com address: **0**
- Other outside requests (answered locally): GET www.googletagmanager.com/gtm.js, GET connect.facebook.net/en_US
- What the relay passed on to PostHog's hosts (stand-in):
  - GET us-assets.i.posthog.com/array/<token>/config.js
  - POST us.i.posthog.com/e/ [$pageview]
  - GET us-assets.i.posthog.com/static/1.450.0/surveys.js
  - GET us.i.posthog.com/api/surveys/
- The `$pageview`: `$current_url` http://thinkinggames.com:3000/parents?gclid=TEST, `site_version` next, `$lib` web 1.450.0
- Headers the relay passed on with an event: user-agent `Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, l…`, x-forwarded-for `127.0.0.1`, cookie `none`

**Two different games opened** (Play on the first two cards):
- Events that reached PostHog's host through the relay: `card_clicked`, `$autocapture`, `card_clicked`, `second_game_opened`, `$autocapture`, `survey shown`
  - `card_clicked`: game All Ten, program Beast Academy, surface library, persona parent
  - `card_clicked`: game Awesome Obstacles, program PBS KIDS, surface library, persona parent
- Survey code and surveys, through the relay: `GET /relay/array/<token>/config.js`, `GET /relay/static/1.450.0/surveys.js`, `GET /relay/api/surveys/`
- The stand-in NPS survey (triggered by `second_game_opened`) showed: **true** ("Close surveyHow likely are you to recommend Thinking Games to a friend?012345678910Not likelyVery likelySubmitSurvey by …")
- From the browser to any posthog.com address, the whole visit: **0**

**Cookies** (Accept, a reload and two games). The visitor also had `_ga`, `_fbp` and `tg_audience` set beforehand, as cookies of the kinds this site can carry (Google's and Meta's scripts, which set the first two, are answered locally here):
- Requests from the browser to /relay: 14, of which 14 carried a Cookie header. The browser sent: `_fbp`, `_ga`, `ph_<token>_posthog`, `tg_audience`, `tg_consent`
- Requests that arrived at PostHog's hosts (stand-in): 14, of which **0** had a Cookie header.
- An event request as it arrived (`POST us.i.posthog.com/e/`), every header name: `accept`, `accept-encoding`, `cache-control`, `connection`, `content-length`, `content-type`, `host`, `origin`, `pragma`, `referer`, `user-agent`, `x-forwarded-for`, `x-forwarded-host`, `x-forwarded-port`, `x-forwarded-proto`
- PostHog needs none of those cookies: the visitor's IDs in the 8 events ($pageview, card_clicked, $autocapture, second_game_opened, survey shown), across the reload: distinct_id **one value**, $device_id **one value**, $session_id **one value**. `$pageview` events: 2.

**Decline, then a game and a move to Teachers:** relay requests from the browser: 1, the batch PostHog had queued with the `$autocapture` of the two clicks made before Decline ("Cookie settings" and "Decline" itself; `main` sends the same batch, see "Found while checking"). The game and the move to Teachers after it sent nothing; cookies left: tg_audience, tg_consent.

**[The stand-in survey through the relay](9-relay-stand-in-survey-1440.png)**, after the second game.

### Requests to the relay and the redirect (build P, `curl`)

Every relay request below was sent **with** a Cookie header (`tg_consent`, `tg_audience`, `_ga`, `ph_phc_x_posthog`).

| Request | Answer | What the stand-in got | Cookie header there |
|---|---|---|---|
| GET `/teachers/`, `/parents/`, `/a/b/` | 308 to the same path without the slash | — | — |
| GET `/privacy-policy/`, `/kids/` | 308 to `/privacy`, `/parents` (their own redirects) | — | — |
| GET `/` with `tg_audience=teachers`, `?gclid=x` | 307 to `/teachers?gclid=x` (the middleware's round 17/21 job, unchanged) | — | — |
| GET `/relay`, `/relay/` | 200, no redirect | GET `us.i.posthog.com/` | none |
| POST `/relay/e/` | 200 | POST `us.i.posthog.com/e/` | none |
| POST `/relay/i/v0/e/` | 200 | POST `us.i.posthog.com/i/v0/e/` | none |
| POST `/relay/flags/?v=2` | 200 | POST `us.i.posthog.com/flags/?v=2` | none |
| GET `/relay/static/surveys.js` | 200, 148 270 bytes | GET `us-assets.i.posthog.com/static/surveys.js` | none |
| GET `/relay/array/<token>/config.js` | 200 | GET `us-assets.i.posthog.com/array/<token>/config.js` | none |
| GET `/relay/api/surveys/?token=…` | 200 | GET `us.i.posthog.com/api/surveys/?token=…` | none |

The header names that arrived with each: `accept`, `connection`, `content-length` and `content-type` (on a POST), `host` (PostHog's), `user-agent`, `x-forwarded-for`, `x-forwarded-host`, `x-forwarded-port`, `x-forwarded-proto`. The path, its trailing slash and the query arrive as sent.

`lib/relay.test.mts` (6 tests) checks:
- where each path goes, and that the headers lose only Cookie and take PostHog's host;
- the middleware matcher, as Next.js's own matcher compiler reads it;
- that `next.config.mjs` has no rewrites left that could pass cookies around the middleware;
- the trailing-slash redirect.

**robots.txt** with `VERCEL_ENV=production` (the route run directly): `allow: /`, `disallow: /studio, /relay`, plus the sitemap. On previews and locally it still disallows everything (the build above serves `Disallow: /`).

## Blocker lists

The rules were downloaded on 2026-12-12 from the lists' own repositories.

- **Generic hiding rules tried on the real page** (card and bar, by itself and from "Cookie settings", 1440 and 390): EasyList general hide (13 626), EasyList Cookie general hide (15 270) and AdGuard Cookie Notices general (1 699).
  - **Before the rename, the EasyList Cookie rule `##.consent-bar` hid the bar.** That class is now `consent-wide`, and no rule matches the banner.
  - uBlock Origin's cookie list has only site rules, none for this site.
- **Network rules.** EasyList and EasyPrivacy have no rule for `/api/banner` or `/relay`.

## Found while checking, not changed

- **Clicks made just before Decline are sent after it.** On a visitor who accepted, the `$autocapture` of "Cookie settings" and of "Decline" itself goes out in PostHog's next batch, about 3 seconds after Decline. The same request went from `main` straight to PostHog (`us.i.posthog.com/e/`, checked in the same way) and from this branch through `/relay/e/`. Nothing captured after Decline is sent.
- **Location.** Through the middleware, `next start` passes on `x-forwarded-for` (127.0.0.1 here). On Vercel the visitor's address is passed on by Vercel's edge, which can't be tested here: check after the deploy that new events in PostHog still have a country.

## Tests, type check, build

- `npm test`: 187 tests, 187 pass.
- `npx tsc --noEmit`: clean.
- `next build`: passes for M, P, B and O. Its "Linting and checking validity of types" step passed. The repo has no ESLint config and no `lint` script, so there was no separate lint run.
