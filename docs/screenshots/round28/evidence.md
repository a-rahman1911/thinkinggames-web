# Round 28: "Search in the middle"

Production builds in headless Chromium on a read-only copy of the live content (2026-12-22), with "Page layout" set in memory. Leaving and returning to the tab were simulated.

Screenshots, at 2x, phone 390×740 and computer 1366×768: `{parents,teachers}-{phone,computer}-…` `1-first-visit`, `2-back-from-a-game` (scrolled to the nudge), `3-two-on-the-list`; on the computer also `4-search` and `5-panel`.

## Other layouts against `main`

`classic`, `gamesFirst`, `gamesFirst` with the steps and the nudge, and `quiet`; both pages; 390 and 1366px; first visit, back from a game (where there is a nudge), two on the list, a search, a filter: 63 pairs. The HTML is the same in all. 51 are the same to the pixel; 12 differ in anti-aliasing (at most 615 colour values, by at most 25 of 255). `main` against itself does so in 9.

## The new layout

- **320, 360, 390, 768, 859, 860, 1024, 1099, 1100 and 1366px**, both pages, with and without games on the list: 2, 3 or 4 to a row as the brief says, no sideways scroll, nothing cut off, targets at least 44px high, buttons lined up in each row, a cost on every game; on phones the last button in the row of choices is cut by the edge of the screen.
- **First row:** pictures at 435-708px and names to 742px at 1366×768; pictures at 469-638px and names from 650px at 390×740.
- **First Play / Open button:** starts at 820px on the computer (both pages); on the phone at 843px (Parents, "+ My list" above it) and 801px (Teachers). All below the first screen.
- **Search:** the box keeps its place and focus; the steps go and the results move up; the Challenge is hidden.
- **Filters panel**, 390 and 1366px: 420px wide on the computer, full screen on the phone; focus moves in and stays in; Esc, "Show N games" and a click outside close it, and focus returns to the button; it stays open when the window is resized; the page behind does not move. A chip's × and "Clear all" do not move the page.
- **Keyboard:** search, age buttons, tabs (arrows, Home, End, Enter), panel, nudge × and bar.
- **Nudge** at 360, 390 and 1366px: the text wraps, the × is 44×44px. No localStorage: no steps, "+ My list" or bar.
- **Headline twice as long** at 360, 768 and 1366px: wraps, clear of the box.
- **Events** (`?analytics=debug`): `layout: search_first`, no `steps`; an age button and the panel's option send the same `filter_applied`; a tab sends `moment_opened`, nothing on arrival.

## The bar on narrow phones, every layout with "Send to yourself"

"Search in the middle", "Quiet line" and "Games first" with the steps on; both pages; 2 and 12 games on the list; with and without a share sheet. Before (the last two, as on `main`): "Send to yourself" ended at 365px (2 games) or 371px (12 games) on a 360px screen. Now, at 360, 375 and 389px, both parts are inside the bar and the bar is inside the screen, each part is 44px high and the bar still 60px. At 390, 414 and 1366px the bar is the same as before to the pixel (60 pairs).

## Picture weight, phone (390×740), first load, no scrolling

| | Games first | Search in the middle, 2x screen | 3x screen |
|---|---|---|---|
| Parents | 68 KB (14 pictures) | 115 KB (18) | 163 KB (18) |
| Teachers | 52 KB (12) | 123 KB (18) | 176 KB (18) |

"Games first" is with the steps and the nudge on, as it is live; its pictures weigh the same on 2x and 3x screens.
