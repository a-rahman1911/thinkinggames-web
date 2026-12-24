# Round 29: three new layouts

Production builds in headless Chromium on a read-only copy of the live content (2026-12-24), with "Page layout" set in memory. Leaving and returning to the tab were simulated.

Screenshots, at 2x, phone 390×740 and computer 1366×768: `{steps-line,steps-header,search-first}-{parents,teachers}-{phone,computer}-` `1-first-visit` and `2-two-on-the-list`; also `steps-line-teachers-phone-3-filters`.

## Where the first Play / Open game button ends (px from the top, first visit)

| | Parents 1366×768 | Parents 390×740 | Teachers 1366×768 | Teachers 390×740 |
|---|---|---|---|---|
| Steps as one line | 616 | 724 | 1004 | 1050 |
| Steps are the header | 747 | 801 | 1096 | 1264 |
| Search in the middle | 680 | 714 | 649 | 744 |
| Games first, as live | 616 | 792 | 1032 | 1424 |

The Teachers numbers depend on which moment opens first (now the third).

## Games first and classic against `main`

Games first with the steps and the nudge, Games first without, classic, and a stored `quiet` against `main`'s classic; both pages; 360, 390, 768 and 1366px; first visit, two on the list, a search, a filter, and back from a game: 112 pairs. The HTML and what is stored for the visit are the same in all. 99 are the same to the pixel; the other 13 differ in rendering only, and `main` against itself does so too, by as much.

## The new layouts

- **360, 390, 768, 1024 and 1366px**, both pages, with and without games on the list: no sideways scroll, nothing cut off, one `h1`. Targets are at least 44px high, except the header (logo and pills) from 641px and the buttons in the Teachers grey bar from 861px, which are as on `main`.
- **Headlines and steps about twice as long**, 360, 768 and 1366px: they wrap, and the highlight does not cover the line above.
- **Saved list off**, 360, 768 and 1366px: no steps, "+ My list", nudge or bar, and no gap where they were.
- **Ticks:** a search ticks step 1 on Parents only; saving a game ticks step 2.
- **Nudge:** comes up back from a game that is not on the list; its × closes it.
- **Filters panel on a phone:** full screen; focus moves in, stays in, and returns to the button, which says "Filters · 2"; one choice per group on Teachers.
- **Keyboard, computer:** search, filters, tabs, accordion and cards are reached in order and have names; the steps and the sample buttons are not reached. No console errors.
- **Events** (`?analytics=debug`): `layout` is `steps_line`, `steps_header` or `search_first`.
