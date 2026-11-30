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
| Site settings | Footer mission text and links (all pages) |
| Welcome pop-up | The small label above the headline, headline, highlight word, intro, the two choices, the note, and the on/off switch |
| Teachers page | Headline, search placeholder, Challenge banner, which moment opens first; SEO (title, description, share picture). The headline and highlight are also drawn on the Teachers share picture |
| Parents page | Headline, Challenge banner, empty-results message; SEO (title, description, share picture). The headline and highlight are also drawn on the Parents share picture (used by `/` too) |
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

PostHog, behind the cookie banner (round 14): nothing is captured until the visitor accepts, only on `thinkinggames.com`, and only while "Tracking and cookie banner" is switched on in Studio. Every event goes through `track()` in `lib/analytics.ts`; no component imports PostHog. Every event also carries `site_version` (`next`) and, once the visitor has chosen, `persona`. A property with no value is left out. `?analytics=debug` on any other host (a Vercel preview, localhost) writes the events to the browser console instead of sending them.

| Event | When | Properties |
|---|---|---|
| `card_clicked` | A game's outbound button, anywhere | `program`, `game`, `game_id`, `persona`, `external_url`, `surface` (`library`, `moment`, `search`, `saved_list`, `article`), `moment`, `article`, `position` |
| `second_game_opened` | Right after the `card_clicked` of the second **different** game (`game_id`) this browser opens, anywhere on the site, across pages and visits. Once per browser, never again (round 20; a PostHog survey triggers on it) | `game`, `game_id`, `program`, `persona`, `surface` (the second game's, as `card_clicked` built them) |
| `persona_selected` | A choice in the welcome pop-up, or a click on a header pill | `persona`, `method` (`popup`, `header`) |
| `challenge_clicked` | A Thinking Challenge button | `band`, `persona`, `external_url` |
| `welcome_popup_shown` | The pop-up is open and tracking is on; once per page load | |
| `welcome_popup_dismissed` | Closed without a choice | `method` (`close`, `escape`, `backdrop`) |
| `filter_applied` | A filter option ticked or unticked, either page | `page`, `group`, `value`, `selected`, `results_count` |
| `search_performed` | Teachers search, 1 second after typing stops, 2+ characters, once per query | `query`, `results_count` |
| `moment_opened` | A visitor opens a moment | `moment`, `position` |
| `game_saved` | "+ Save" (not un-saving) | `game`, `game_id`, `program`, `persona`, `surface` |
| `saved_list_opened` | "View list" | `count` |
| `saved_list_link_copied` | "Copy link to this list", "Copy as text", or the share sheet | `count`, `method` (`link`, `text`, `share`) |
| `saved_list_shared_opened` | A page opened with `?list=` shows the shared view | `count` |
| `brand_clicked` | A brand in "Brands we support" | `brand`, `external_url`, `page` |
| `article_link_copied` | "Copy link" on an article | `article` |

`card_clicked`, `second_game_opened`, `challenge_clicked` and `brand_clicked` use the beacon transport.

**`second_game_opened` and what the browser remembers.** To know which game is the second, the browser keeps `tg_games_opened` in localStorage (the first game's id, then only that the event was sent). It is written only after the visitor accepts, so games opened before accepting do not count. Declining (or Global Privacy Control) removes it with PostHog's own values (`clearPostHogStorage`), and a visitor who accepts again starts from zero. In the review mode it is kept for the page only. The rule is `secondGame()` in `lib/analytics.ts`, with tests.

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
- `components/ChallengeBanner.tsx`: shared banner with "Copy link"
- `sanity/schemas.ts`: the CMS content model
- `lib/derive.ts`: resolve per audience, then facts → filters, badges, sort order, which options a collapsed filter group shows (unit tests: `npm test`)
- `scripts/import-games.mts`: spreadsheet import
- `scripts/migrate-audience.mts`: one-off migration to the per-audience shape
- `scripts/migrate-minutes.mts`: one-off migration of minutes to the 10 / 20 / 30+ options (already run)
- `app/api/revalidate/route.ts`: webhook target that refreshes pages after a publish (and redraws the share pictures)
- `lib/seo.ts`: the search-and-share rules: title, description, the share pictures' sizes, colours and line breaking (unit tests); `lib/metadata.ts` turns them into each page's metadata
- `lib/share-picture.tsx` and `app/og/[name]/route.tsx`: the three share pictures, `/og/teachers.png`, `/og/parents.png`, `/og/site.png`, drawn with `next/og` from the Inter files in `assets/fonts/` and the SVGs in `public/brand/`
- `lib/analytics.ts`: consent, `track()`, what each event carries, and the `second_game_opened` rule (unit tests); `components/consent/`: the cookie banner and "Cookie settings"; `components/GameLink.tsx`: the game button that sends `card_clicked` and `second_game_opened`
- `lib/structured-data.ts` and `components/seo/JsonLd.tsx`: the JSON-LD (WebSite and Organization on every page, the games as an ItemList on Teachers and Parents; unit tests)

## Not yet done (Phase 6)
- PostHog + CookieYes consent gating, ported from the WordPress theme's `header.php`
- 301 redirects from old WordPress URLs, in `next.config.mjs`
- Privacy and Terms pages (the footer links point to `/privacy` and `/terms`)
- Real game images, URLs and copy (the seed data is placeholder)
- Middleware that sends returning visitors straight to their audience page (needs a decision; see `SITE-INVENTORY.md`)
