# Round 27: steps and nudge in "Games first", footer switch

Production builds in headless Chromium on a read-only copy of the live content (2026-12-22), with the switches set in memory (`EXTRA_FIXTURES`). Leaving and returning to the tab, and the share sheet, were simulated.

Screenshots, at 2x: `{parents,teachers}-{phone,computer}-…` with both switches on (first visit, back from a game, two on the list), and `footer-statement-off-{phone,computer}`.

## All new fields empty, against `main`

`classic`, `gamesFirst` and `quiet`, both pages, 390 and 1366px, in four states (page, two on the list, drawer open, a filter in use; no filter was used on Teachers or in `quiet`): 48 pairs. The HTML is the same in all. 43 are the same to the pixel; 5 differ in 1 to 128 scattered pixels (anti-aliasing). `main` against itself does the same, in 6 of 24 pairs.

## With the switches on

- **Steps**, 360, 390, 768 and 1366px, both pages: 12px under the headline as the subline is, 16px text, one row (stacked on phones), no sideways scroll, no layout shift on load, still ticked after a reload; the bar is clear of "Back to top".
- **Nudge**, same widths and pages: only on the card the game was opened from, between its text and its tags and buttons; gone on × and on adding; once per visit, also after a reload; no scroll or focus move. Not from a search, the drawer or an article, nor for a game on the list.
- **A game in two moments** (made up for the test: no game is in two today): only the row it was opened from.
- **Teachers accordion:** opening a moment ticks step 1; the one open on arrival and closing one do not.
- **Each switch alone, both off, saved list off, no localStorage:** as the brief says. Steps only stores `opened` and `picked`; both off stores nothing.
- **Events:** `steps: true` with the steps showing, absent otherwise.
- **Footer** on Parents, Privacy, the 404 page and (off only) two test articles, 390 and 1366px: off removes the statement and the line, and keeps the logo and links.
- Round 26's behaviour checks of the quiet layout were run again on the shared code and pass.
