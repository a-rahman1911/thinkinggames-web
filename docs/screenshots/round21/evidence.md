# Round 21: evidence (advertising tags behind consent)

Checked on 2026-12-07 against production builds (`next build` + `next start`) of this branch and of `main` (9d634be).

## How it was checked

- **Three builds.** `main` (port 3100) and this branch (port 3000), both built against the production dataset, read only (both IDs are empty there today). And build **B** of this branch (port 3200): the same production content with the two IDs of part 7 and two test conversions added **in memory only** (`scripts/ideas-fixtures/mock.cjs` overlays them on what the build reads; nothing was written to Sanity):
  `googleTagId: GTM-M3DNQW3T`, `metaPixelId: 1599321374478691`, `googleParentConversion: AW-18368889206/TestParentConv`, `googleTeacherConversion: AW-18368889206/TestTeacherConv`.
- **The browser** is Playwright's Chromium with a normal Chrome user agent (Meta's Pixel settings drop events from "HeadlessChrome"). The name `thinkinggames.com` is pointed at the local server, so the site runs as on the production domain (the only host where tracking can start).
- **The real scripts, no data sent.** Every request to anything other than the local server is intercepted. `gtm.js`, `fbevents.js` and the Pixel's `signals/config` are fetched for real from `www.googletagmanager.com` and `connect.facebook.net`. Every other request, to every Google, Meta and PostHog address and to the Pixel's gateway, is recorded and answered locally with an empty 204.
- **Two independent records.** Playwright's interception, and Chrome's own network record (the devtools protocol), which also sees CORS preflights. Both are counted below.
- **The session's network** allows only `www.googletagmanager.com` and `connect.facebook.net` from Google and Meta. Every data address (`facebook.com`, `google.com`, `doubleclick.net`, `googleadservices.com`, the gateway on `on.aws`, `posthog.com`) is blocked, so even a request that escaped the interception could not have reached them. When the checks close a browser, every page is unloaded first while the interception is still on. After the closes: 0 requests escaped, and the proxy reported no refused connection.
- `ad=[…]` below are cookies; `ls=[…]` are localStorage keys (PostHog's own `ph_…` key is left out).

## 1. Before any choice, after Decline, with Global Privacy Control: nothing

Build B (both IDs set). Every step: 0 requests to a Google, Meta or PostHog address, counted both ways. No ad cookie, nothing in localStorage, no Google or Meta script in the page. The only other addresses seen were the games' own sites (`pbskids.org`, `beastacademy.com`, opened in new tabs).

| Step (`/?gclid=abc&fbclid=def` first) | Before a choice | After Decline | With GPC |
|---|---|---|---|
| Load `/` (pop-up open) | 0 requests | 0 | 0 |
| Decline | — | 0 | — |
| Pop-up: I'm a teacher | 0 | 0 | 0 |
| Open a game on Teachers | 0 | 0 | 0 |
| Header pill: Parents | 0 | 0 | 0 |
| Open a game on Parents | 0 | 0 | 0 |
| Reload `/parents` | 0 | 0 | 0 |
| "Cookie settings" (GPC text, no Accept) | — | — | 0 |
| Cookies at the end | `tg_audience` | `tg_audience`, `tg_consent` | `tg_audience` |

## 2. After Accept: what each platform was sent

Build B, `/teachers`, Accept, then a Teachers game, the Parents pill, a Parents game, the Teachers pill, browser Back, reload. Each line is one request. `<id>` is 18368889206, the Google Ads account the container sends to.

| Step | Google | Meta |
|---|---|---|
| Accept | `gtm.js?id=GTM-M3DNQW3T` loaded once. First page counted by the tag itself: `googleads.g.doubleclick.net/pagead/viewthroughconversion/<id>` and `www.google.com/rmkt/collect/<id>` (`en=gtag.config`, `url=/teachers`), `www.google.com/ccm/collect` (`en=page_view`, `gcs=G111`: consent granted), `ad.doubleclick.net/ccm/s/collect` | `fbevents.js` and `signals/config/1599321374478691` loaded once. `www.facebook.com/tr` `ev=PageView` `dl=/teachers`, and the same PageView to the gateway (`w2-c9dea2a8….ecs.eu-west-1.on.aws/events`) |
| Open a game on Teachers (Dominoes, PBS KIDS) | `viewthroughconversion` and `rmkt/collect` with `en=game_opened_teacher`, `data=event=game_opened_teacher;content_name=Dominoes;content_category=PBS KIDS;persona=teacher`; `ccm/collect` `en=game_opened_teacher` with `ep.content_name`, `ep.content_category`, `ep.persona`; **the conversion**: `www.googleadservices.com/pagead/conversion/<id>` `label=TestTeacherConv`, `data=event=conversion;content_name=Dominoes;content_category=PBS KIDS;persona=teacher` | `tr` `ev=ViewContent`, then `tr` `ev=GameOpenedTeacher`, each with `cd[content_name]=Dominoes`, `cd[content_category]=PBS KIDS`, `cd[persona]=teacher`; each also to the gateway |
| Header pill: Parents (no reload) | One page view: `viewthroughconversion` and `rmkt/collect` `en=page_view` `url=/parents`, `ccm/collect` `en=page_view` | One `tr` `ev=PageView` `dl=/parents` (and the gateway) |
| Open a game on Parents (All Ten, Beast Academy) | As on Teachers with `game_opened_parent` and `persona=parent`; the conversion `label=TestParentConv` | `ViewContent`, then `GameOpenedParent`, with the same three properties |
| Header pill: Teachers (no reload) | One page view (`/teachers`) | One PageView (`/teachers`) |
| Browser Back to `/parents` | One page view (`/parents`) | One PageView (`/parents`) |
| Reload `/parents` | Scripts load again; the first page counted once, as on Accept | Scripts load again; one PageView |

- **Exactly these, nothing else.** No other event reached Google or Meta: filters, search, saves, the pop-up and `second_game_opened` stay in PostHog only. No `value` and no `currency`. No `SubscribedButtonClick` or other automatic Meta event. No `ud[…]` (advanced matching) parameter on any Meta hit. No `em`, `ec_mode` or other user-data parameter on any Google hit.
- **One page view per page.** None on a change of query string. None for the pop-up's `/` → `/parents` (section 4).
- **Cookies after Accept:** `_gcl_au` and `_fbp`. With `gclid` and `fbclid` in the address, also `_gcl_aw` and `_fbc`. All are on `.thinkinggames.com`. **localStorage:** `_gcl_ls` (Google), `lastExternalReferrer`, `lastExternalReferrerTime`, and `multiFbc` with an `fbclid` (Meta).
- **The Pixel's gateway.** Meta's settings for this Pixel (`signals/config`) turn on a Conversions API Gateway ("OpenBridge"). The Pixel therefore also posts each event to `w2-c9dea2a81a9e4d3c963d5887958afeb5.ecs.eu-west-1.on.aws/events`, with `event_name`, `custom_data` (the same three properties), the `_fbp` value, the click id and the page address. That gateway is in Meta's settings, not in the site's code; see the PR for the owner. It follows the same consent: it is only reached by the Pixel, which only runs after Accept, and nothing goes to it after Decline.
- **The review log of the same calls**, with test IDs, is in section 6.

## 3. Accept, then Decline

**Withdraw across pages** (build B, `/parents?gclid=abc&fbclid=def`):

| Step | Google / Meta requests | Cookies (ad) | localStorage |
|---|---|---|---|
| Load | 0 | — | — |
| Accept | as in section 2 | `_fbc _fbp _gcl_au _gcl_aw` | `_gcl_ls lastExternalReferrer lastExternalReferrerTime multiFbc` |
| Open a game on Parents | `game_opened_parent` + conversion; `ViewContent` + `GameOpenedParent` | same | same + `tg_games_opened` |
| "Cookie settings", **Decline** | 0 | **none** | **none** |
| Open a game on Parents | **0** | none | none |
| Header pill: Teachers (no reload) | 0 | none | none |
| Open a game on Teachers | 0 | none | none |
| Reload `/teachers` | 0 (no script in the page) | none | none |
| Open a game on Teachers | 0 | none | none |
| "Cookie settings", **Accept again** (no reload) | both scripts load; first page counted | `_fbp _gcl_au` | `_gcl_ls lastExternalReferrer lastExternalReferrerTime` |
| Open a game on Teachers | `game_opened_teacher` + conversion; `ViewContent` + `GameOpenedTeacher` | same | same + `tg_games_opened` |

**Withdraw on the same page** (the scripts have already run): Accept on `/teachers`. Then Decline, which sends `fbq('consent','revoke')` and `gtag('consent','update', …denied)`. A game and the Parents pill then send 0 requests and leave no ad cookie or stored value. On "Accept again" with no reload, `gtag('consent','update', …granted)` and `fbq('consent','grant')` follow, and the page the visitor moved to while declined (`/parents`) is counted once by each. The next game sends both platforms' events again.

The one request seen after Decline in both runs is PostHog's: `us.i.posthog.com/e/?retry_count=3`. It is a retry of the first `$pageview`, and `main` makes the same retry at the same point (checked side by side). It retries only because the check answers PostHog with an empty 204 that has no CORS headers, so PostHog treats the first send as failed; PostHog's real answer succeeds the first time. That is round 14's code, not this change.

## 4. The welcome pop-up after Accept: no extra page view

Build B, `/?utm_source=test&gclid=abc&fbclid=def`. Accept while the pop-up is open, which counts the first page once. "I'm a parent" changes the address to `/parents?utm_source=test&gclid=abc&fbclid=def` with **0** Google or Meta requests: the same page, as PostHog counts it. A Parents game then sends `game_opened_parent` + conversion and `ViewContent` + `GameOpenedParent`. The Teachers pill sends one page view to each.

## 5. Both IDs empty: the same as `main`

This branch (production content, IDs empty) against `main`, the same visit:
1. `/teachers?gclid=abc&fbclid=def`
2. Accept
3. a game
4. the Parents pill
5. a game
6. reload
7. Decline

At every step the address, the requests, the cookies, localStorage, sessionStorage, the non-Next.js scripts in the page and the globals (`dataLayer`, `gtag`, `google_tag_manager`, `fbq`, `_fbq`) were **identical**. Only PostHog's requests appear: 0, 5, 2, 1, 3, 5 and 0 per step on both. No Google or Meta script, global, request, cookie or stored value appears.

## 6. Review mode (`?analytics=debug`)

This branch at `http://127.0.0.1:3000` (not the production host, where review mode is ignored). After Accept, the `[google]` and `[meta]` lines are written with the test IDs, and neither script loads. The visit made 0 requests to any Google, Meta or PostHog address, and no Google or Meta script is in the page.

```
----- Accept
[analytics debug] started. Events are written here and nothing is sent to PostHog.
[analytics debug] $pageview {"site_version":"next","$pathname":"/teachers"}
[google] consent default {"ad_storage":"granted","ad_user_data":"granted","ad_personalization":"granted","analytics_storage":"granted"}
[google] js "…"
[google] (review mode: https://www.googletagmanager.com/gtm.js?id=GTM-TEST000 is not loaded)
[meta] fbq.disablePushState = true; fbq.allowDuplicatePageViews = true
[meta] set autoConfig false 000000000000000
[meta] init 000000000000000
[meta] track PageView
[meta] (review mode: https://connect.facebook.net/en_US/fbevents.js is not loaded)
----- open a game on Teachers
[analytics debug] card_clicked (beacon) {"site_version":"next","program":"PBS KIDS","game":"Dominoes","game_id":"game-dominoes","persona":"teacher",…}
[meta] track ViewContent {"content_name":"Dominoes","content_category":"PBS KIDS","persona":"teacher"}
[meta] trackCustom GameOpenedTeacher {"content_name":"Dominoes","content_category":"PBS KIDS","persona":"teacher"}
[google] event game_opened_teacher {"content_name":"Dominoes","content_category":"PBS KIDS","persona":"teacher"}
[google] event conversion {"send_to":"AW-000000000/TestTeacher","content_name":"Dominoes","content_category":"PBS KIDS","persona":"teacher"}
----- header pill: Parents
[analytics debug] persona_selected {"site_version":"next","persona":"parent","method":"header"}
[meta] track PageView
[analytics debug] $pageview {"site_version":"next","persona":"parent","$pathname":"/parents"}
[google] event page_view {"page_location":"http://127.0.0.1:3000/parents"}
----- open a game on Parents
[analytics debug] card_clicked (beacon) {"site_version":"next","persona":"parent","program":"Beast Academy","game":"All Ten",…}
[meta] track ViewContent {"content_name":"All Ten","content_category":"Beast Academy","persona":"parent"}
[meta] trackCustom GameOpenedParent {"content_name":"All Ten","content_category":"Beast Academy","persona":"parent"}
[google] event game_opened_parent {"content_name":"All Ten","content_category":"Beast Academy","persona":"parent"}
[google] event conversion {"send_to":"AW-000000000/TestParent","content_name":"All Ten","content_category":"Beast Academy","persona":"parent"}
[analytics debug] second_game_opened (beacon) {"site_version":"next","persona":"parent","game":"All Ten",…}
----- Cookie settings, Decline
[meta] consent revoke
[google] consent update {"ad_storage":"denied","ad_user_data":"denied","ad_personalization":"denied","analytics_storage":"denied"}
----- open a game on Parents (declined)
----- Cookie settings, Accept again
[analytics debug] started. Events are written here and nothing is sent to PostHog.
[meta] consent grant
[analytics debug] $pageview {"site_version":"next","persona":"parent","$pathname":"/parents"}
[google] consent update {"ad_storage":"granted","ad_user_data":"granted","ad_personalization":"granted","analytics_storage":"granted"}
----- open a game on Parents
[analytics debug] card_clicked (beacon) {…"game":"All Ten",…}
[meta] track ViewContent {"content_name":"All Ten","content_category":"Beast Academy","persona":"parent"}
[meta] trackCustom GameOpenedParent {…}
[google] event game_opened_parent {…}
[google] event conversion {"send_to":"AW-000000000/TestParent",…}
```

**The PostHog review log is unchanged.** Doing the same visit on `main` and on this branch, the `[analytics debug]` lines and the step markers matched line for line, 21 lines each.

## 7. Part 6: the query string survives the home address

Build A (this branch), the build served as `thinkinggames.com`:

| Check | This branch | `main` |
|---|---|---|
| `/?utm_source=test&gclid=abc&fbclid=def`, pop-up "I'm a parent" | address becomes `/parents?utm_source=test&gclid=abc&fbclid=def` (pop-up closed, `tg_audience=parents`) | `/parents` |
| Same, "I'm a teacher": the link's `href` | `/teachers?utm_source=test&gclid=abc&fbclid=def`, followed to that address | `/teachers` |
| A returning visitor (`tg_audience=teachers`) at `/?utm_source=test&gclid=abc&fbclid=def` | `307` to `/teachers?utm_source=test&gclid=abc&fbclid=def`, `cache-control: no-store` | `307` to `/teachers` |
| A returning visitor (`tg_audience=parents`) at `/` with no query | `307` to `/parents` (unchanged) | `307` to `/parents` |

The redirect's URL is tested in `lib/audience.test.mts`.

## 8. Nothing a visitor sees changes

- **Pixels.** `/teachers` and `/parents` were captured at 390 and 1280px, full page, after every picture had loaded, with the banner showing as on a first visit. Each was taken from `main`, then from this branch, then from `main` again:

  | Page | Size | `main` vs branch | `main` vs `main` |
  |---|---|---|---|
  | teachers-390 | 390 × 7528 | 0 different pixels | 0 |
  | teachers-1280 | 1280 × 4110 | 0 | 0 |
  | parents-390 | 390 × 17176 | 0 | 0 |
  | parents-1280 | 1280 × 8177 | 0 | 0 |

  The page's HTML was the same length on both (37,000 and 84,141/84,154 characters).
- **With the tags loaded** (build B after Accept, against `main` after Accept): `/teachers` at 1280 and `/parents` at 390 had **0** different pixels. The tags add only `<script>` elements: no iframe, no image, nothing visible.

## 9. Typecheck, tests, build

- `npx tsc --noEmit`: passes.
- `npm test`: 158 tests pass. 32 are new: `lib/ads.test.mts` 19, `lib/ads-browser.test.mts` 10, `lib/audience.test.mts` 3.
- `next build` against production content (read only): passes, with 16 pages generated.

**Nothing was written to the production dataset.** The part 7 script was run as a dry run only: switch on; `googleTagId` empty, would become `"GTM-M3DNQW3T"`; `metaPixelId` empty, would become `"1599321374478691"`; both conversions empty and not changed.
