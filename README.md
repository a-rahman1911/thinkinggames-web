# thinkinggames-web

The Thinking Games website: Next.js 15 (App Router) + Sanity CMS, deployed on Vercel.

- **Site:** `/`, `/teachers`, `/parents`
- **CMS (Studio):** `/studio`. Editors log in here to edit text, games, moments, skills and "When" options. Publishing updates the live site in seconds, with no redeploy.

## First-time setup

```bash
npm install
cp .env.example .env.local

# 1. Create the Sanity project (log in with the account that should own it).
npx sanity init --env .env.local --create-project "Thinking Games" --dataset production
#    → this writes NEXT_PUBLIC_SANITY_PROJECT_ID into .env.local. Say "no" to any prompt
#      that offers to add config files or a template; they already exist here.

# 2. Load the placeholder content (6 games, 6 moments, skills, "When" options, page text).
#    --replace overwrites documents whose IDs match the seed file; it does not wipe the dataset,
#    so documents with other IDs are left in place. Never run it against the live dataset.
npm run seed

# 3. Run it.
npm run dev
```

Open http://localhost:3000 and http://localhost:3000/studio. The first time you open the Studio, Sanity asks you to add `http://localhost:3000` as a CORS origin; click **Add**.

## Deploy (Vercel)
1. Vercel → **Add New → Project** → import this repo. The framework is detected as Next.js.
2. Add the environment variables from `.env.local`, plus `SANITY_REVALIDATE_SECRET` (any long random string).
3. Deploy, then complete Phase 4 in `SETUP-GUIDE.md`: add CORS origins and the webhook to `https://<your-site>/api/revalidate` using the same secret.

## How content flows
| Studio | Shows up on |
|---|---|
| Site settings | Footer mission text and links (all pages). "Show the footer statement" off hides the small orange line and the large statement; empty = on (round 27) |
| Welcome pop-up | The small label above the headline, headline, highlight word, intro, the two choices, the note, and the on/off switch |
| Teachers page | Headline, search placeholder, **Page layout** (classic: the Challenge band above the games; games first: the Challenge as the last row after the moments; steps as one line, steps are the header and search in the middle: see below; empty = classic), Challenge banner, which moment opens first; SEO (title, description, share picture). The headline and highlight are also drawn on the Teachers share picture |
| Parents page | Headline, **Page layout** (classic: the Challenge band above the games; games first: the Challenge as one card in the grid, after the 6th game from 641px and after the 4th on phones, not shown during a search; steps as one line, steps are the header and search in the middle: see below; empty = classic), Challenge banner, empty-results message; SEO (title, description, share picture). The headline and highlight are also drawn on the Parents share picture (used by `/` too) |
| Page layout → **Steps as one line** (round 29), on either page | A headline and three steps in one row, then the games as in games first, with the reminder on a card and "Send to yourself" in the bar. Parents uses the page's usual headline and highlight; Teachers uses the moments heading as its headline, with its own highlight and subline. Up to 860px the Teachers filters are one "Filters" button that opens the panel. The steps, the reminder and the bar's button need "Saved list (test)" on, in all three new layouts |
| Page layout → **Steps are the header** (round 29), on either page | The same page with a small line, a headline and the steps as three boxes (one box on phones). Its texts are in one group, "Steps are the header: texts". With "Saved list (test)" off it shows the usual headline, highlight and subline |
| Page layout → **Search in the middle** (round 28; the usual game cards since round 29), on either page | A headline and a big search box, one row of choices (Parents: the ages and "All filters"; Teachers: the moments), the three steps, then the games. The filters open in a panel at every width. Its texts: Search headline and Search highlight |
| **Step 1**, **Step 2**, **Step 3**, on either page | Used by steps as one line, search in the middle, and games first with its steps on. A typed step is used in all of them; an empty one uses the layout's own default (`lib/quiet.ts`), shown in grey. Every text of a layout shows in Studio only while a layout that uses it is chosen |
| Page layout → **Games first (old, to be removed)**, on either page (round 27) | Two switches, shown only while it is chosen, empty = off, each on its own. **Show the three steps**: the steps in place of the subline (the Step 1 to 3 fields) and "Send to yourself" in the bar. **Show the "Liked it?" nudge**: the reminder on the card of a game just played. Both need "Saved list (test)" on |
| Games | Three tabs. **Shared**: name, subtitle, URL, site name (optional: the card says "On PBS KIDS" above the game's name; left empty, the name is worked out from the URL in `lib/site.ts`), image, icon, and the facts (age range, minutes, players, cost, offline, no reading, platforms, skills, feels like), plus a `hidden` switch that takes the game off both pages. **Teachers**: "On Teachers page", grades (set by hand), and optional overrides. **Parents**: "On Parents page", "When", and the same overrides. An override (URL, subtitle, image, icon, minutes, skills, feels like, badges, featured) replaces the shared value on that page only; blank = use the shared value |
| Teacher moments | The accordion sections; `order` sets their position. Each moment has a **games** list: which games show under it and in what order. Drag to reorder in Studio. Only games that are on the Teachers page can be added |
| Skills | The skills line on cards, and the Parents "Thinking skill" filter. 1 to 3 per game |
| When options | Not shown on the site since round 12 (the Parents "When" filter is off). The data is kept |
| SEO (on Teachers page, Parents page, Ideas section, each article, Privacy policy) | **Title**: the whole title in the browser tab and in Google, as typed (no " · Thinking Games Initiative" added); empty = the page's usual title. **Description**: under the title in Google and in shared links; empty = the site's default (`lib/seo.ts`). **Share picture**: the picture of a shared link, cropped to 1200 × 630 around its hotspot; empty = the picture the site draws (round 19) |

The welcome pop-up's headline and highlight are also drawn on the Site share picture (Privacy, Ideas, and articles with no uploaded cover).

Games carry **facts only**. Everything shown is derived from them in `lib/derive.ts`, so filters and badges always agree. Each page first calls `resolve(game, 'teachers' | 'parents')`, which folds that audience's overrides into the shared values; every rule below works on the resolved values:

| Shown | Derived from |
|---|---|
| Teachers "Grade" (K-1, 2-3, 4-5) | `teachers.grades`, set by hand |
| Parents "Age" (4-5, 6-8, 9-11) | `ageFrom`–`ageTo`; a game matches every band its range overlaps |
| "Minutes" filter (10 / 20 / 30+) and the "N min" badge | resolved `minutes`, one of "10", "20", "30+"; each game matches its own value only; the badge reads e.g. "30+ min" |
| Parents "Also": No reading needed, Together | `noReading`; `players` has anything other than Solo |
| Badges (first one highlighted) | cost, players joined with " / ", "N min", Offline, No reading needed, in that order; the audience's badges list keeps only those kinds (empty = all) |
| Skills line | resolved skill titles, as a list with a dot between them |
| Order inside a moment | the moment's games list, as ordered in Studio |
| Teachers search and the Parents Library | that audience's featured first, then A–Z; hidden games and games switched off for that audience are left out |

## Analytics events

PostHog, behind the cookie banner (round 14): nothing is captured until the visitor accepts, only on `thinkinggames.com`, and only while "Turn on tracking" is switched on in Studio (Tracking and cookie banner). With "Ask with a cookie banner first" switched off (round 22, below), it starts for every visitor who has not declined instead. Since round 22 the browser sends PostHog's requests to the site's own `/relay`, which passes them on to PostHog. Every event goes through `track()` in `lib/analytics.ts`; no component imports PostHog. Every event also carries `site_version` (`next`) and, once the visitor has chosen, `persona`. Every event sent from the Parents page (`/parents` and `/`) or the Teachers page also carries `layout` (`steps_line`, `steps_header`, `search_first`, `games_first` or `classic`; `quiet` until round 29); events from other pages don't. A property with no value is left out. `?analytics=debug` on any other host (a Vercel preview, localhost) writes the events to the browser console instead of sending them.

Since round 27, events from a "Games first" page that is showing the three steps also carry `steps: true`, next to `layout`; it is left out otherwise. PostHog only, not Google or Meta.

| Event | When | Properties |
|---|---|---|
| `card_clicked` | A game's outbound button, anywhere | `program`, `game`, `game_id`, `persona`, `external_url`, `surface` (`library`, `moment`, `search`, `saved_list`, `article`), `moment`, `article`, `position` |
| `second_game_opened` | Right after the `card_clicked` of the second **different** game (`game_id`) this browser opens, anywhere on the site, across pages and visits. Once per browser, never again (round 20; a PostHog survey triggers on it) | `game`, `game_id`, `program`, `persona`, `surface` (the second game's, as `card_clicked` built them) |
| `persona_selected` | A choice in the welcome pop-up, or a click on a header pill | `persona`, `method` (`popup`, `header`) |
| `challenge_clicked` | A Thinking Challenge button | `band`, `persona`, `external_url`, `surface` (`band`: the classic band; `list`: the card in the Parents grid; `moments`: the row after the Teachers moments) |
| `welcome_popup_shown` | The pop-up is open and tracking is on; once per page load | |
| `welcome_popup_dismissed` | Closed without a choice | `method` (`close`, `escape`, `backdrop`) |
| `filter_applied` | A filter option ticked or unticked, either page | `page`, `group`, `value`, `selected`, `results_count` |
| `search_performed` | Teachers search, 1 second after typing stops, 2+ characters, once per query | `query`, `results_count` |
| `moment_opened` | A visitor opens a moment | `moment`, `position` |
| `game_saved` | "+ My list" (adding, not taking off) | `game`, `game_id`, `program`, `persona`, `surface`; `from: 'nudge'` when the card was showing "Liked it? Add it to your list." (round 26) |
| `nudge_shown` | The three new layouts, or games first with the nudge on: "Liked it? Add it to your list." comes up on a card when the visitor is back from its game. Once per visit; PostHog only (round 26) | `persona`, `game` |
| `saved_list_opened` | "View list" (with "Send to yourself" in the bar, on phones: "2 games on your list") | `count` |
| `saved_list_link_copied` | "Share list" (the share sheet, or the link copied) or "Email this list" (round 25; were "Copy link to this list" and "Copy as text") | `count`, `method` (`share`, `link`, `email`; `text` until round 25), `from` (`drawer`, or `bar` for "Send to yourself" in the three new layouts, or games first with the steps on; round 26) |
| `saved_list_shared_opened` | A page opened with `?list=` shows the shared view | `count` |
| `brand_clicked` | A brand in "Brands we support" | `brand`, `external_url`, `page` |
| `article_link_copied` | "Copy link" on an article | `article` |
| `parent_engaged`, `teacher_engaged` | Right after the first `card_clicked`, `game_saved`, `brand_clicked` or `challenge_clicked` of a visit on the Parents page (`/parents`, `/`) or the Teachers page. Once per persona per visit (round 23) | `action` (`game_opened`, `game_saved`, `brand_clicked`, `challenge_clicked`), `persona`, `layout`, `content_name` (the game, the brand, or the Challenge button's band) |

`card_clicked`, `second_game_opened`, `challenge_clicked`, `brand_clicked`, `parent_engaged` and `teacher_engaged` use the beacon transport.

**The engaged events and what the browser remembers** (round 23). A visit is a browser tab: the browser keeps `tg_engaged` in sessionStorage (the personas already sent, `["parent"]`, `["teacher"]` or both), so a reload doesn't send it again and a new tab does. The persona is the action's own (a game saved on Teachers is `teacher`), or for a brand the page it is on. Like `tg_games_opened`, it is written only once tracking is allowed, and Decline or Global Privacy Control removes it. The rules are `engagedEvent()` and `engagedOnce()` in `lib/analytics.ts`, with tests.

**`second_game_opened` and what the browser remembers.** To know which game is the second, the browser keeps `tg_games_opened` in localStorage (the first game's id, then only that the event was sent). It is written only after the visitor accepts, so games opened before accepting do not count. Declining (or Global Privacy Control) removes it with PostHog's own values (`clearTrackingStorage`), and a visitor who accepts again starts from zero. In the review mode it is kept for the page only. The rule is `secondGame()` in `lib/analytics.ts`, with tests.

## Advertising tags: Google tag and Meta Pixel (round 21)

They are loaded only for a visitor who accepted cookies, only on `thinkinggames.com`, and only while "Turn on tracking" is switched on: the same gate as PostHog, with no switch of their own. (With "Ask with a cookie banner first" switched off, round 22, that gate opens for every visitor who has not declined.) Before a choice, after Decline, with Global Privacy Control, on Vercel previews and on localhost there is no Google or Meta script, request, cookie or stored value. The code that knows about them is `lib/ads.ts`, which only `lib/analytics.ts` imports; components keep calling `track()`. Details and checks: `docs/STATUS.md`, round 21.

**The six fields.** Studio → Tracking and cookie banner → **Advertising tags**. A value of the wrong shape is refused there. An empty field means that tag or conversion is off.

| Field | Shape | What it does |
|---|---|---|
| Google tag ID | `GTM-…`, `GT-…`, `AW-…` or `G-…` | Loads the Google tag (`GTM-M3DNQW3T` is the container Google Ads gave) |
| Google Ads conversion: a parent opens a game | `AW-…/…` (the conversion action's "send to") | Sent with each game opened as a parent |
| Google Ads conversion: a teacher opens a game | `AW-…/…` | Sent with each game opened as a teacher |
| Google Ads conversion: parent engaged (send to) | `AW-…/…` | Sent with `engaged_parent` (round 23) |
| Google Ads conversion: teacher engaged (send to) | `AW-…/…` | Sent with `engaged_teacher` (round 23) |
| Meta Pixel ID | digits | Loads the Pixel |

**What is sent, and when.**
- **On Accept, the tag files load.** Google gets `gtag('consent','default', …granted)` and `gtag('js', new Date())`. Meta gets `fbq('set','autoConfig',false,id)`, `fbq('init',id)` and a `PageView`.
- **Pages.** Each page is counted once: the first page by the tags themselves, and each move between pages without a reload by the site (`page_view` for Google, `PageView` for Meta). A change of query string, or the pop-up's `/` → `/parents`, is not a new page.
- **A game opened (`card_clicked`):**

  | Persona | Meta | Google |
  |---|---|---|
  | parent | `ViewContent`, then `GameOpenedParent` | `game_opened_parent`, plus a `conversion` to the parent "send to" if set |
  | teacher | `ViewContent`, then `GameOpenedTeacher` | `game_opened_teacher`, plus the teacher conversion if set |

  Every call carries `content_name` (the game), `content_category` (the site name) and `persona`. There is no value and no currency. The mapping is `gameOpenedCalls()` in `lib/ads.ts`, with tests.
- **An engaged visitor (`parent_engaged`, `teacher_engaged`, round 23):**

  | Persona | Meta | Google |
  |---|---|---|
  | parent | `trackCustom('EngagedParent')` | `engaged_parent`, plus a `conversion` to the "parent engaged" send to if set |
  | teacher | `trackCustom('EngagedTeacher')` | `engaged_teacher`, plus the "teacher engaged" conversion if set |

  Every call carries `action`, `persona`, `layout` and `content_name`. With the conversion field empty, the Google event is still sent, with no conversion. The mapping is `engagedCalls()` in `lib/ads.ts`, with tests.
- **Nothing else.** No other event goes to Google or Meta, and there is no advanced matching. The site has no Conversions API code (but see the gateway note in STATUS).
- **Decline after Accept stops both at once.** Google gets consent updated to denied, and Meta gets `fbq('consent','revoke')`. Their cookies (`_fbp`, `_fbc`, `_fbleid`, `_gcl_…`, `_ga…`) and stored values (`_gcl_ls`, `lastExternalReferrer`, `lastExternalReferrerTime`, `multiFbc`) are removed with PostHog's. Accepting again switches both back on without a reload.
- **Review mode.** `?analytics=debug` on a preview or localhost writes every call to the console as `[google] …` or `[meta] …`, with test IDs, and loads neither script.

**Limits.** A visitor who declines, sends Global Privacy Control or blocks ads is not counted. A click id (`gclid`, `fbclid`) is read from the address of the page where the visitor accepts; it is lost if they move to another page first. Coming in at `/`, the query string is kept through the redirect and the welcome pop-up (`audiencePath()` in `lib/audience.ts`).

**Adding a conversion later.**
1. In Google Ads, create the conversion action: Goals → Conversions → New conversion action → Website → set it up with code / event snippet.
2. Copy its `send_to` value (`AW-18368889206/…`) into the matching field in Studio (a game opened or engaged; parent or teacher), and publish. No deploy is needed.
3. A conversion on another action needs code: a case in `adCalls()` in `lib/ads.ts`, a field in `lib/ad-ids.ts` and `sanity/schemas.ts`, and a test.

**Setting the IDs** (once, after round 21 is deployed):

```bash
node --env-file-if-exists=.env.local scripts/ads/write.mts
```

That dry run shows what would change. Then the write:

```bash
node --env-file-if-exists=.env.local scripts/ads/write.mts --write
```

The write sets `googleTagId` and `metaPixelId` only. After that the IDs are edited in Studio.

**Differs from the brief.**
- Meta's "automatic setup" is switched off (`autoConfig`), and the Pixel's own history page views are off.
- Decline also removes Meta's `_fbleid` cookie and both tags' localStorage values.
- No transport setting was added: both libraries already send with `sendBeacon` or a keep-alive `fetch` where they can, and a game opens in a new tab, so the page sending stays open.

## Cookie banner: design, tally, the two switches and the relay (round 22)

Studio → **Tracking and cookie banner**. Every field below is read with the banner's texts, so a publish goes live without a deploy. Details and checks: `docs/STATUS.md`, round 22, and `docs/screenshots/round22/evidence.md`.

| Field | Default (also when never set) | What it does |
|---|---|---|
| Turn on tracking (`enabled`) | off | Off: no banner, no "Cookie settings" link, no analytics, no advertising tags. Renamed from "Tracking and cookie banner" |
| Ask with a cookie banner first (`askFirst`) | on | On: nothing is tracked until the visitor accepts. Off: PostHog and the advertising tags start for every visitor who has not declined; the banner never shows by itself |
| Banner design (`bannerStyle`) | card | `card`: the corner card. `bar`: a bar across the bottom from 641px up, Accept filled; up to 640px the card |
| Count how the cookie banner is answered (`countBanner`) | off | Sends the anonymous tally below |

**The rules that do not change with any setting.** Production hosts only (`thinkinggames.com`, `www.thinkinggames.com`). Global Privacy Control counts as declined. A stored "declined" is always respected. The banner is not a dialog. The review mode (`?analytics=debug`, `debug-gpc`, `off`) sends nothing. Who is tracked is `consentState()` in `lib/analytics.ts`, with tests for every combination.

**With asking off.** Decline (from "Cookie settings") stops PostHog, Google and Meta at once, clears their cookies and stored values, and stores `tg_consent=declined` for 12 months. "Cookie settings" for a visitor who has not chosen says "Tracking is on unless you decline." with Accept marked as the current choice. **Check the Privacy page before switching it off.**

**The tally (`consent_banner` in PostHog).** With "Count…" on, the browser posts one small anonymous record to `/api/banner` (no cookie, `credentials: 'omit'`) when the banner shows by itself (once per page load), when that banner is answered, and when a browser sends GPC (once per page load). Nothing is sent from "Cookie settings" or for a visitor who has already chosen. The server (`app/api/banner/route.ts`, logic in `lib/banner-tally.ts`) keeps only four fields from fixed lists and sends them to PostHog with a fixed `distinct_id` (`banner-tally`), no person profile and no location:

| Property | Values |
|---|---|
| `answer` | `shown`, `accepted`, `declined`, `gpc` |
| `device` | `phone` (up to 640px wide), `tablet` (641–1024), `computer` |
| `page` | `/`, `/parents`, `/teachers`, `other` |
| `from_ad` | `true` when the address has `gclid`, `gbraid`, `wbraid`, `fbclid` or `utm_source` |

Anything else, a body over 200 bytes, or a host other than production is dropped; the answer is always an empty 204. In review mode the browser writes `[tally] shown computer /parents from_ad` to the console instead.

**Reading it.** PostHog → Product analytics → new Trends insight → event `consent_banner`, total count, broken down by `answer` (add `device`, `page` or `from_ad` as a second breakdown or a filter). Answer rate = (`accepted` + `declined`) ÷ `shown`; acceptance = `accepted` ÷ `shown`. `gpc` is counted on its own (those visitors never see the banner by itself). Visitors whose blocker stops `/api/banner` or the banner are not counted.

**The relay.** `middleware.ts` passes `/relay/static/…` and `/relay/array/…` on to `us-assets.i.posthog.com` and the rest of `/relay/…` to `us.i.posthog.com` (PostHog's guide "Next.js proxy file reverse proxy"; the logic is `lib/relay.ts`, with tests). It forwards the browser's headers **minus its cookies**: PostHog needs none of them, because posthog-js sends the visitor's IDs in each request. Don't move it back to `next.config.mjs` rewrites: those can't drop headers. PostHog starts with `api_host: '/relay'` and `ui_host: 'https://us.posthog.com'`. The trailing-slash redirect leaves `/relay/…` alone, and robots.txt disallows it. Nothing is requested from it before tracking is allowed. Google and Meta still load from their own hosts.

## Importing games from the spreadsheet

Editors fill in the Games spreadsheet (see its Guide and Lists tabs) and send it with a folder of images.

```bash
npm run import:games -- Games.xlsx ./images --dry-run   # validate only, prints a per-row error table
npm run import:games -- Games.xlsx ./images             # write
npm run import:games -- Games.xlsx ./images --prune     # also delete games that are no longer in the sheet
npm run import:games -- scripts/games-final.xlsx scripts/images --sheet=Sheet2 --dry-run   # the final games list (below)
```

- Needs `SANITY_WRITE_TOKEN` in `.env.local` (Sanity → API → Tokens, Editor role). Server only.
- Columns are the Shared, Teacher* and Parent* columns described on the sheet's Guide tab (`scripts/games-template.xlsx`). A Teacher*/Parent* "only if different" column left blank means "use the Shared value". Teacher grades are required when "On Teachers page" is Yes; "When (parents)" is required when "On Parents page" is Yes.
- Every row is validated first. If any row has a problem, nothing is written.
- Games are upserted by `game-<slugified name>`, so re-running updates. Rows whose Notes contain "EXAMPLE ROW" are skipped.
- Skills, moments and "When" values are matched case-insensitively against the Lists tab and the dataset; new ones are created.
- "Teacher moments": the game is added to the **end** of each listed moment's games list if it is not already there. Existing entries are never reordered or removed; reorder in Studio. Sheet row order sets the order of the games added in one run.
- An override image reuses the shared image description as its alt text.
- A "hidden" flag set in Studio survives re-imports.
- Minutes must be 10, 20 or 30+ (the sheet's dropdown). Anything else, 5 included, is a row error.
- A subtitle over 50 characters is listed in the report and imported as written.
- `--allow-missing-images` (testing only) replaces an image file that cannot be found with a grey placeholder instead of failing the row. Off by default.

### Card images

An "Image file" cell (or a Teacher/Parent image file) can be a file name or a link, including a Google Drive share link. The import looks first for a file in the images folder whose name, or name without extension, is the cell or its Drive file ID (`scripts/images/<drive id>.png`, say), then downloads it (Drive files through `drive.usercontent.google.com`, which needs the file shared with "Anyone with the link"; the download is saved to the images folder, so each Drive file is fetched once). Every card image is then centre-cropped to 16:10, resized to 1600×1000 and saved as a JPG on white (quality 85, under 1 MB; copies in `<images>/processed/`). A source a crop would cut by more than a quarter, such as a wide logo, is fitted on white with a margin instead; because cards show a square crop of the image, which would cut such a logo too, it also gets a 1000×1000 version fitted on white with the same margin, stored as the game's icon unless the row has its own icon file or the game already has an icon (cards show the icon when a game has one). A game always keeps the icon it has unless the row supplies an icon file. Icons are uploaded as they are. `scripts/images/` is git-ignored.

### The final games list (`--sheet=Sheet2`)

`scripts/games-final.xlsx`, tab "Sheet2", is the real data for the 60 games. A tab with its headers (Game, URL, Primary skills, Best teacher moment, Parent moment, Feels like, Teacher Group, Parent Group, Subtitle, Minutes, Players, No Reading Needed?, Banners, optional Image description) only **updates existing games**:

- Each row must match an existing game by name (case-insensitive). Nothing is created; `--prune` is refused.
- Skills, moments and "When" values must already exist. "Last 10 minutes" means "The last 10 minutes" and "Friday reward" means "Friday reward time". Feels like "Game" means "A game".
- Parent Group 5-6 / 7-8 / 9-10 sets Age from and Age to. Teacher Group sets Teacher grades.
- Image description is optional; blank means "{name} screenshot".
- Only those fields are written. Cost, Works offline, platforms, partner, notes, icon, the on-page switches, overrides, featured and hidden keep their current values (a game with no icon gets the square version of a banner that was fitted on white).
- An image that cannot be found or downloaded is listed, and that game keeps its current image. Every other problem stops the run as usual.

### Game tiles

`scripts/icons/` holds a square tile (1000×1000 PNG, original artwork drawn for this site) for each game that would otherwise share a brand logo with other games. `scripts/set-icons.mts` sets each as the game's shared icon, matched by the game names listed in the script. It only writes `icon`, and is safe to re-run. The import keeps an icon a game already has.

```bash
node --env-file-if-exists=.env.local scripts/set-icons.mts --dry-run
node --env-file-if-exists=.env.local scripts/set-icons.mts
```

### One-off migration of minutes to options

Minutes used to be a whole number. `scripts/migrate-minutes.mts` turns the shared and override values into the option strings (10 or less → "10", 20 → "20", 30 or more → "30+"; anything else goes up to the next option and is listed). The 5-minute option was dropped on 2026-11-23 (round 15); the migration has already run and is kept only as a record. Run it once the code that reads strings is deployed. Safe to re-run.

```bash
node --env-file-if-exists=.env.local scripts/migrate-minutes.mts --dry-run
node --env-file-if-exists=.env.local scripts/migrate-minutes.mts
```

### One-off migration to the audience shape

`scripts/migrate-audience.mts` moved existing games from the old `showOn` / `featured` / `when` / `moments` fields to `teachers{}` and `parents{}` (grades worked out once from the age range) and built each moment's games list from the old game → moment links. It is safe to re-run; games already in the new shape are left alone.

```bash
node --env-file-if-exists=.env.local scripts/migrate-audience.mts --dry-run
node --env-file-if-exists=.env.local scripts/migrate-audience.mts
```

## Code map
- `app/(site)/`: pages (server components that fetch from Sanity)
- `components/TeachersView.tsx`: search, one-open-at-a-time accordion, in-moment filters
- `components/ParentsView.tsx`: library filters (OR within a group, AND across groups) and live counts; up to 860px (phones and tablets) the filters open as a full-screen panel from a sticky "Filters" button; from 861px they are a sidebar beside the list that scrolls inside itself, with "Thinking skill" showing four options until "Show all 9", and the search box, count and chips stay at the top as one bar
- `lib/breakpoints.ts`: the widths the stylesheet and the scripts share (640px phones, 860px the filters panel); `lib/breakpoints.test.mts` fails if `app/globals.css` uses others
- `components/BackToTop.tsx`: the back-to-top button on Teachers and Parents (when it shows is CSS, in `app/globals.css`)
- `components/TopLink.tsx`: the link to the top of the page behind the footer logo and the back-to-top button
- `components/ChallengeBanner.tsx`: the Thinking Challenge in its three looks: the classic band, the card in the Parents grid and the row after the Teachers moments (round 23), all sending `challenge_clicked` with their `surface`
- `lib/page-layout.ts`: the Page layout field's values, which page an address is (`pageAudience`), and where the Challenge card goes in the Parents grid (`challengeSlot`; unit tests); `components/useMedia.ts`: a media-query hook (on the server it answers as from 641px)
- `components/quiet/`: what the layouts with steps share (the folder keeps the name of round 26's "Quiet line", removed in round 29). `StepsTop.tsx`: the top of steps as one line and steps are the header, whose pages are in `ParentsView.tsx` and `TeachersView.tsx`; `Steps.tsx`, `Nudge.tsx`, `FilterPanel.tsx`; `Search*.tsx`, `useParentsGames.ts` and `useTeachersGames.ts`: search in the middle. The rules (texts and defaults, step ticks, tabs, when the nudge shows) are in `lib/quiet.ts` with unit tests; what the browser remembers during a visit is in `visit.ts` (`tg_visit` in sessionStorage). Styles: the blocks "The steps, the nudge and the bar", "steps pages" and "Search in the middle" of `app/globals.css`
- `sanity/schemas.ts`: the CMS content model
- `lib/derive.ts`: resolve per audience, then facts → filters, badges, sort order, which options a collapsed filter group shows (unit tests: `npm test`)
- `scripts/import-games.mts`: spreadsheet import
- `scripts/migrate-audience.mts`: one-off migration to the per-audience shape
- `scripts/migrate-minutes.mts`: one-off migration of minutes to the 10 / 20 / 30+ options (already run)
- `app/api/revalidate/route.ts`: webhook target that refreshes pages after a publish (and redraws the share pictures)
- `lib/seo.ts`: the search-and-share rules: title, description, the share pictures' sizes, colours and line breaking (unit tests); `lib/metadata.ts` turns them into each page's metadata
- `lib/share-picture.tsx` and `app/og/[name]/route.tsx`: the three share pictures, `/og/teachers.png`, `/og/parents.png`, `/og/site.png`, drawn with `next/og` from the Inter files in `assets/fonts/` and the SVGs in `public/brand/`
- `lib/analytics.ts`: consent, `track()`, what each event carries, and the `second_game_opened` rule (unit tests); `components/consent/`: the cookie banner and "Cookie settings"; `components/GameLink.tsx`: the game button that sends `card_clicked` and `second_game_opened`
- `lib/ads.ts`: the Google tag and the Meta Pixel (loading, consent, pages, what a game opened sends; unit tests and a stand-in browser test); `lib/ad-ids.ts`: the six Studio fields and their shapes; `scripts/ads/write.mts`: the one-time write of the two IDs (dry run by default)
- `lib/banner-tally.ts` and `app/api/banner/route.ts`: the cookie banner's anonymous tally (round 22; unit tests); `lib/relay.ts` and `middleware.ts`: the PostHog relay at `/relay`, which passes on no cookies (unit tests)
- `lib/structured-data.ts` and `components/seo/JsonLd.tsx`: the JSON-LD (WebSite and Organization on every page, the games as an ItemList on Teachers and Parents; unit tests)

## Not yet done (Phase 6)
- PostHog + CookieYes consent gating, ported from the WordPress theme's `header.php`
- 301 redirects from old WordPress URLs, in `next.config.mjs`
- Privacy and Terms pages (the footer links point to `/privacy` and `/terms`)
- Real game images, URLs and copy (the seed data is placeholder)
- Middleware that sends returning visitors straight to their audience page (needs a decision; see `SITE-INVENTORY.md`)
