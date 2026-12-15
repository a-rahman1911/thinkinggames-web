# Round 23: evidence (page layout "games first", and the engaged events)

Checked on 2026-12-15 against production builds (`next build` + `next start`) of this branch and of `main` (c334d20). The sections follow part 6 of the brief.

## How it was checked

- **Five builds**, all against the production dataset, read only. The new values were overlaid **in memory only** by `scripts/ideas-fixtures/mock.cjs` (`EXTRA_FIXTURES`); nothing was written to Sanity.
  - **M**: `main` (port 3100).
  - **P**: this branch with today's content (port 3000). `layout` is not set on either page, so it is classic: how it ships.
  - **G**: P plus `layout: gamesFirst` on `parentsPage` and `teachersPage` (port 3200).
  - **GH**: G plus the Challenge's "Show" off on both pages (port 3300).
  - **CH**: P (classic) plus the Challenge's "Show" off on both pages (port 3400).
- **Today's content** (read 2026-12-15): neither page has `layout`; the Challenge shows on both, with three buttons each (Ages 5-6 / 7-8 / 9-10 and Grades K-1 / 2-3 / 4-5). Tracking is on, asking is off, the Google tag and the Meta Pixel IDs are set, and the two new engaged conversion fields are empty.
- **The browser** is Playwright's Chromium with a normal Chrome user agent. Every request to anything but the local server is intercepted and answered locally (an empty page for a new tab, an empty 204 for the rest). The only exception is the site's pictures on `cdn.sanity.io` (read only). Screenshots are at device scale 2; the pixel comparison is at scale 1.
- **Review mode** (`?analytics=debug`, `debug-gpc`) on `localhost` for the event checks. It sends nothing anywhere.
- The per-check scripts were run from a scratch folder and are not part of the PR.

## 6.1 Screenshots

**The first screen** (the window as it opens, no scrolling). "Hidden" is the Challenge's "Show" off.

| | 1440 | 1024 | 768 | 390 |
|---|---|---|---|---|
| Parents, classic | [1440](1-first-parents-classic-1440.jpg) | [1024](1-first-parents-classic-1024.jpg) | [768](1-first-parents-classic-768.jpg) | [390](1-first-parents-classic-390.jpg) |
| Parents, games first | [1440](1-first-parents-gamesfirst-1440.jpg) | [1024](1-first-parents-gamesfirst-1024.jpg) | [768](1-first-parents-gamesfirst-768.jpg) | [390](1-first-parents-gamesfirst-390.jpg) |
| Parents, classic, hidden | [1440](1-first-parents-classic-hidden-1440.jpg) | [1024](1-first-parents-classic-hidden-1024.jpg) | [768](1-first-parents-classic-hidden-768.jpg) | [390](1-first-parents-classic-hidden-390.jpg) |
| Parents, games first, hidden | [1440](1-first-parents-gamesfirst-hidden-1440.jpg) | [1024](1-first-parents-gamesfirst-hidden-1024.jpg) | [768](1-first-parents-gamesfirst-hidden-768.jpg) | [390](1-first-parents-gamesfirst-hidden-390.jpg) |
| Teachers, classic | [1440](1-first-teachers-classic-1440.jpg) | [1024](1-first-teachers-classic-1024.jpg) | [768](1-first-teachers-classic-768.jpg) | [390](1-first-teachers-classic-390.jpg) |
| Teachers, games first | [1440](1-first-teachers-gamesfirst-1440.jpg) | [1024](1-first-teachers-gamesfirst-1024.jpg) | [768](1-first-teachers-gamesfirst-768.jpg) | [390](1-first-teachers-gamesfirst-390.jpg) |
| Teachers, classic, hidden | [1440](1-first-teachers-classic-hidden-1440.jpg) | [1024](1-first-teachers-classic-hidden-1024.jpg) | [768](1-first-teachers-classic-hidden-768.jpg) | [390](1-first-teachers-classic-hidden-390.jpg) |
| Teachers, games first, hidden | [1440](1-first-teachers-gamesfirst-hidden-1440.jpg) | [1024](1-first-teachers-gamesfirst-hidden-1024.jpg) | [768](1-first-teachers-gamesfirst-hidden-768.jpg) | [390](1-first-teachers-gamesfirst-hidden-390.jpg) |

**How far down things start** (CSS pixels from the top of the page; the window's height in brackets). Games first starts the brands strip and the games exactly where classic does with the Challenge hidden: the band's place is simply gone.

| Width (window) | Page | Brands strip, classic → games first | First game (Parents) or moments (Teachers), classic → games first |
|---|---|---|---|
| 1440 (900) | Parents | 472 → 260 | 771 → **559** |
| 1440 (900) | Teachers | 472 → 260 | 853 → **641** |
| 1024 (768) | Parents | 433 → 237 | 731 → **535** |
| 1024 (768) | Teachers | 458 → 237 | 890 → **668** |
| 768 (1024) | Parents | 505 → 250 | 855 → **600** |
| 768 (1024) | Teachers | 467 → 212 | 891 → **636** |
| 390 (844) | Parents | 554 → 285 | 904 → **635** |
| 390 (844) | Teachers | 542 → 272 | 1189 → 920 |

So with games first the first games (Parents) and the moments (Teachers) are on the first screen at every width except Teachers at 390, where the filters come first (as on `main`).

**The Challenge in the list** (games first)

| | 1440 | 1024 | 768 | 390 |
|---|---|---|---|---|
| Parents: the card in the grid | [page](2-card-parents-1440.jpg) · [card](2-card-parents-1440-element.png) | [page](2-card-parents-1024.jpg) · [card](2-card-parents-1024-element.png) | [page](2-card-parents-768.jpg) · [card](2-card-parents-768-element.png) | [page](2-card-parents-390.jpg) · [card](2-card-parents-390-element.png) |
| Teachers: the row after the moments | [page](2-row-teachers-1440.jpg) · [row](2-row-teachers-1440-element.png) | [page](2-row-teachers-1024.jpg) · [row](2-row-teachers-1024-element.png) | [page](2-row-teachers-768.jpg) · [row](2-row-teachers-768-element.png) | [page](2-row-teachers-390.jpg) · [row](2-row-teachers-390-element.png) |
| Parents filtered to 3 games ("Systems thinking" + "Ages 6-8") | [1440](3-filtered-parents-1440.jpg) | [1024](3-filtered-parents-1024.jpg) | [768](3-filtered-parents-768.jpg) | [390](3-filtered-parents-390.jpg) |
| Parents, nothing matches | [1440](4-none-parents-1440.jpg) | [1024](4-none-parents-1024.jpg) | [768](4-none-parents-768.jpg) | [390](4-none-parents-390.jpg) |
| A search, Parents, classic | [1440](5-search-parents-classic-1440.jpg) | [1024](5-search-parents-classic-1024.jpg) | [768](5-search-parents-classic-768.jpg) | [390](5-search-parents-classic-390.jpg) |
| A search, Parents, games first | [1440](5-search-parents-gamesfirst-1440.jpg) | [1024](5-search-parents-gamesfirst-1024.jpg) | [768](5-search-parents-gamesfirst-768.jpg) | [390](5-search-parents-gamesfirst-390.jpg) |
| A search, Teachers, classic | [1440](5-search-teachers-classic-1440.jpg) | [1024](5-search-teachers-classic-1024.jpg) | [768](5-search-teachers-classic-768.jpg) | [390](5-search-teachers-classic-390.jpg) |
| A search, Teachers, games first | [1440](5-search-teachers-gamesfirst-1440.jpg) | [1024](5-search-teachers-gamesfirst-1024.jpg) | [768](5-search-teachers-gamesfirst-768.jpg) | [390](5-search-teachers-gamesfirst-390.jpg) |
| "Show" off, Parents, games first | [1440](6-hidden-parents-gamesfirst-1440.jpg) | [1024](6-hidden-parents-gamesfirst-1024.jpg) | [768](6-hidden-parents-gamesfirst-768.jpg) | [390](6-hidden-parents-gamesfirst-390.jpg) |
| "Show" off, Teachers, games first | [1440](6-hidden-teachers-gamesfirst-1440.jpg) | [1024](6-hidden-teachers-gamesfirst-1024.jpg) | [768](6-hidden-teachers-gamesfirst-768.jpg) | [390](6-hidden-teachers-gamesfirst-390.jpg) |

**Measured on the page** (G and GH, at 1440, 1024, 768 and 390 unless said):

- **Where the card is.** With all 60 games: after the 6th game at 1440, 1024 and 768, after the 4th at 390; at exactly 641px after the 6th, at 640px after the 4th. Always one card on the page. The order in the markup is the order on screen, row by row. The count still says "60 games".
- **Filtered to 3 games:** the card comes after the 3rd (the last) game, at every width; the count says "3 games".
- **Nothing matches:** no card; the empty message is the one on `main` ("Nothing matches all of those." and "Clear filters"). The filters can't reach zero by themselves (options with no games are disabled, as on `main`), so this was a search on top of the two filters; zero games without a search is covered by the unit tests.
- **A search** (the word "tubes"): no card on Parents and no row on Teachers, in games first; in classic the band stays where it is, as on `main`.
- **"Show" off:** no card, no row and no band on either page.
- **The card:** padding 14px, border 2px solid #f27332, radius 20px, background #fff8f3. Picture: background #fce3d6, the mascot at 70% of it, `alt=""`. Eyebrow "Opens on the Challenge site" in #b4501d (4.9:1 on #fff8f3). The title is an `h3` with the game name's font (800 18px Inter). Three buttons, each 44px tall, white with a 2px ink border and ink text, opening in a new tab; on hover ink with white text (the same as Play). They sit in one row and wrap at 390 (two, then one). No "+ Save".
- **The row:** the last thing in the moments list, after the 6 moments; one on the page. Border 2px solid #f27332, radius 20px, background #fff8f3. The title has the moment title's font. No open/close button and no count. The three buttons (44px) are on the right of the text at 1440, 1024 and 768, and under it, three in one row, at 390. From 641 to about 750px the buttons still sit on the right, in two lines (two, then one), so the text keeps at least 240px (measured at 641, 700, 740: two lines; 760, 768: one).

## 6.2 Classic is `main`

P (this branch, layout not set) against M (`main`), whole pages, pixel for pixel, and the HTML of the page's main content:

| Page | Width | Size | HTML | Pixels that differ |
|---|---|---|---|---|
| `/parents` | 1440 | 1440×8184 | same | 0 |
| `/parents` | 1024 | 1024×14566 | same | 0 |
| `/parents` | 768 | 768×14631 | same | 0 |
| `/parents` | 390 | 390×17108 | same | 314 |
| `/teachers` | 1440 | 1440×4120 | same | 0 |
| `/teachers` | 1024 | 1024×4295 | same | 0 |
| `/teachers` | 768 | 768×5654 | same | 0 |
| `/teachers` | 390 | 390×7460 | same | 511 |
| `/` | 1440 | 1440×8184 | same | 0 |
| `/` | 1024 | 1024×14566 | same | 0 |
| `/` | 768 | 768×14631 | same | 0 |
| `/` | 390 | 390×17108 | same | 1445 |

The differences at 390 are all in 11×11-pixel squares at the rounded corners of game pictures (where each differing pixel is was looked up), and they move from run to run. `main` against itself gives the same kind of noise (285 and 138 pixels at `/teachers` 390 in two runs). So classic looks as on `main`.

## 6.3 Keyboard

On G, Tab from the search box (Parents) or from the last moment (Teachers), at 1440, 768 and 390:

- **Parents:** Tab meets games 1–6, then the Challenge's three buttons, then the 7th game (at 390: games 1–4, the three buttons, the 5th game). That is the order on screen. Shift+Tab from the next card goes back through the three buttons.
- **Teachers:** the last moment's button, then the three grade buttons, then back-to-top and the footer.
- **Focus is visible** on every button: the site's 3px orange outline. Screenshots: [Parents 1440](7-focus-pill-parents-1440.png), [768](7-focus-pill-parents-768.png), [390](7-focus-pill-parents-390.png); [Teachers 1440](7-focus-pill-teachers-1440.png), [768](7-focus-pill-teachers-768.png), [390](7-focus-pill-teachers-390.png).

## 6.4 Review mode, each action on each page

Each row is a new visit to the page with `?analytics=debug`, at 1440: the first action, then a second, different one. The engaged lines come straight after the action's own lines. "4 lines" means PostHog's `parent_engaged` or `teacher_engaged`, Meta's `trackCustom`, Google's event and Google's conversion (the review mode's test ID). The second action gave no engaged line in every case, and `tg_engaged` in sessionStorage held the one persona.

| Layout | Page | First action | Its event | Engaged |
|---|---|---|---|---|
| classic | Parents | open a game (Play) | `card_clicked` | `parent_engaged` `game_opened` "All Ten", 4 lines |
| classic | Parents | save a game | `game_saved` | `parent_engaged` `game_saved` "All Ten", 4 lines |
| classic | Parents | a brand | `brand_clicked` | `parent_engaged` `brand_clicked` "Funexpected", 4 lines |
| classic | Parents | a Challenge button | `challenge_clicked` `surface: band` | `parent_engaged` `challenge_clicked` "Ages 5-6", 4 lines |
| classic | Teachers | open a game | `card_clicked` | `teacher_engaged` `game_opened` "Dominoes", 4 lines |
| classic | Teachers | save a game | `game_saved` | `teacher_engaged` `game_saved` "Dominoes", 4 lines |
| classic | Teachers | a brand | `brand_clicked` | `teacher_engaged` `brand_clicked` "Math Jams", 4 lines |
| classic | Teachers | a Challenge button | `challenge_clicked` `surface: band` | `teacher_engaged` `challenge_clicked` "Grades K-1", 4 lines |
| games first | Parents | open a game | `card_clicked` | `parent_engaged` `game_opened` "All Ten", 4 lines |
| games first | Parents | save a game | `game_saved` | `parent_engaged` `game_saved` "All Ten", 4 lines |
| games first | Parents | a brand | `brand_clicked` | `parent_engaged` `brand_clicked` "Funexpected", 4 lines |
| games first | Parents | a Challenge button | `challenge_clicked` `surface: list` | `parent_engaged` `challenge_clicked` "Ages 5-6", 4 lines |
| games first | Teachers | open a game | `card_clicked` | `teacher_engaged` `game_opened` "Dominoes", 4 lines |
| games first | Teachers | save a game | `game_saved` | `teacher_engaged` `game_saved` "Dominoes", 4 lines |
| games first | Teachers | a brand | `brand_clicked` | `teacher_engaged` `brand_clicked` "Math Jams", 4 lines |
| games first | Teachers | a Challenge button | `challenge_clicked` `surface: moments` | `teacher_engaged` `challenge_clicked` "Grades K-1", 4 lines |

What the console shows for the first row of games first, as written:

```
[analytics debug] card_clicked (beacon) {site_version: next, layout: games_first, program: Beast Academy, game: All Ten, game_id: game-all-ten, persona: parent, external_url: …}
[meta] track ViewContent {content_name: All Ten, content_category: Beast Academy, persona: parent}
[meta] trackCustom GameOpenedParent {…}
[google] event game_opened_parent {…}
[google] event conversion {send_to: AW-000000000/TestParent, …}
[analytics debug] parent_engaged (beacon) {site_version: next, layout: games_first, action: game_opened, persona: parent, content_name: All Ten}
[meta] trackCustom EngagedParent {action: game_opened, persona: parent, layout: games_first, content_name: All Ten}
[google] event engaged_parent {action: game_opened, persona: parent, layout: games_first, content_name: All Ten}
[google] event conversion {send_to: AW-000000000/TestParentEngaged, action: game_opened, persona: parent, layout: games_first, content_name: All Ten}
```

**One visit across both pages** (both layouts): Parents, open a game → `parent_engaged`; a brand → nothing; the header's Teachers link (no reload); save a game → `teacher_engaged`; a Challenge button → nothing; back to Parents; a Challenge button → nothing. `tg_engaged` = `["parent","teacher"]`.

**A new tab** in the same browser: saving a game sends `parent_engaged` again (a new tab is a new visit).

**Decline** from "Cookie settings": Google consent is denied and Meta revoked, sessionStorage keeps only the review flag (`tg_engaged` is gone), and the four actions on Parents and opening a game on Teachers afterwards log nothing at all.

**Global Privacy Control** (`?analytics=debug-gpc`): the four actions log nothing; nothing is stored.

## 6.5 `layout` and `surface`

`surface` on `challenge_clicked`: `band` (classic, both pages), `list` (Parents, games first), `moments` (Teachers, games first), from the table above.

`layout` on every event, in order, for a visit Parents → a filter → Teachers → open a moment → a filter → Privacy → Parents:

| | classic | games first |
|---|---|---|
| `$pageview` `/parents` | `classic` | `games_first` |
| `filter_applied` | `classic` | `games_first` |
| `persona_selected` (header, from Parents) | `classic` | `games_first` |
| `$pageview` `/teachers` | `classic` | `games_first` |
| `moment_opened` | `classic` | `games_first` |
| `filter_applied` | `classic` | `games_first` |
| `$pageview` `/privacy` | none | none |
| `persona_selected` (header, from Privacy) | none | none |
| `$pageview` `/parents` | `classic` | `games_first` |

`/` carries the Parents page's `layout` (it shows the Parents page); an Ideas article does not (unit tests).

## Unit tests, type check, build

- `npm test`: **216 pass** (187 on `main`; 29 new):
  - `lib/page-layout.test.mts` (11): the layout field's values and titles, `pageAudience`, where the card goes (6 / 4, filtered, none, searching), which actions engage and with what, once per persona, the stored value.
  - `lib/analytics-engaged.test.mts` (12): the review mode's lines in order; once per visit, also after a reload; the other page's persona; each action on each page; `/` and an article; a new tab; nothing before tracking or after Decline; GPC; sessionStorage blocked (kept in memory for the page); `layout` on events and in `before_send`.
  - `lib/ads.test.mts` (6 new): the two new fields' shapes in Studio and on the site; parent and teacher engaged calls with the Studio values (event and conversion) and without them (event only); only the four properties go out.
- `npx tsc --noEmit`: clean.
- `next build`: passes (in the repo, and in each of the four builds above). `/parents` 209 B / 188 kB first load (main 208 B / 187 kB); `/teachers` 2.41 kB / 187 kB (main 2.33 kB / 186 kB).
