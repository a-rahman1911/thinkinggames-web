# Round 26: "Quiet line"

Production builds in headless Chromium, on a read-only copy of the live content (2026-12-22) with "Page layout" set in memory (`scripts/ideas-fixtures/mock.cjs`, `EXTRA_FIXTURES`). Leaving and returning to the tab, and the share sheet, were simulated.

Screenshots: `{parents,teachers}-{phone,computer}-…`, phone 390×740, computer 1366×768, at 2x.

- `1-first-visit`
- `2-back-from-a-game`: step 1 ticked, the nudge on the card
- `3-two-on-the-list`: two steps ticked, the bar
- `4-filter-open`: a filter panel with one choice

## Other layouts against `main`

`classic` and `gamesFirst`, both pages, 390 and 1366px, in four states (page, two on the list, drawer open, a filter in use; no filter was used on Teachers): 32 pairs. The HTML is the same in all. The pixels are the same, except in some runs at 1366px for anti-aliasing: at most 163 pixels, by at most 8 of 255 levels, which comes and goes between runs and which `main` also shows against itself.

## Quiet layout

- 360, 390, 768, 1024, 1100 and 1366px, both pages, with and without games on the list: no sideways scroll, no text cut off, every button and link in the page at least 44px high (footer not counted).
- 1366×660: two full rows of games on Parents (and Teachers). 390×740: one full card on both.
- A headline twice as long wraps and does not touch the steps.
- Phones: the last tab in view is cut off by the edge of the screen.
- Nudge: only on that card, once per visit (also after a reload), not from the drawer or a search, not when the game is on the list; goes on ×, when added and when another game is opened; page and focus do not move.
- Bar: the share sheet where there is one, otherwise the same `mailto:` as "Email this list"; clear of "Back to top"; hidden while the cookie banner shows, as before.
- Keyboard: tabs, filter panels, × and the bar; Esc and a click outside return focus to the button.
- Saved list off, or no localStorage: no steps, "+ My list", bar or nudge.
- `?analytics=debug`: `moment_opened` not sent on arrival; `nudge_shown` once and never to Meta or Google; one engaged event; `from` is `bar`, `drawer` or `nudge` as described.
