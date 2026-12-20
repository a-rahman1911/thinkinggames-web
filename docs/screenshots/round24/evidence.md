# Round 24: evidence ("+ Save" becomes "+ My list")

Checked on 2026-12-20 against production builds (`next build` + `next start`) of this branch and of `main` (1c8061b), both against the production dataset, read only. The "Saved list (test)" switch is **on in the live dataset** (`siteSettings.savedList: true`, read 2026-12-20), so these builds show what visitors will see once this is merged and deployed. The builds read the live dataset through `scripts/ideas-fixtures/mock.cjs`; its `EXTRA_FIXTURES` overlay (`[{"_id":"siteSettings","savedList":true}]`) set a value that was already true. Nothing was written to Sanity. (The first version of this file said the switch was off. It was never read as off; see the round 24 entry in `docs/STATUS.md`.) The browser is Playwright's Chromium (headless, Linux). Requests to anything but the local server and `cdn.sanity.io` were answered locally. Screenshots are at device scale 2.

## Label widths (`.btn-save`, Inter 700 14px, padding 9px 14px, border 2px, no min-width)

| Label | Width |
|---|---|
| + Save (before) | 78.4px |
| ✓ Saved (before) | 90.0px |
| + My list | 90.3px |
| ✓ On my list | **115.3px** |

`min-width` is now **124px** (was 96px). The site loads Inter's latin subset, which has no ✓ (U+2713), so the tick is drawn by a system font and its width differs by OS. 124px (the brief's figure) leaves about 9px for that; 116px (this machine, rounded up) would fit here only.

## Card footer fit (built CSS, both states)

At 360, 390, 768 and 1366px; Parents library (60 cards), Teachers first moment open (18 rows), Teachers search "math" (3 results). Counted for every visible button, before and after tapping the first three:

- "+ My list" and its Play / Open game button share a line: all, every width, both states.
- No label wraps or is cut off (`scrollWidth` ≤ `clientWidth`, one line high): all.
- Every button is at least 44px high: all.
- Tapping moves nothing: the button, the game button and their group keep the same page position and size.

Game button width at 360px with the new min-width: Parents 158px, Teachers moment 126px, Teachers search 162px.

## Analytics (`?analytics=debug`, consent accepted)

| Build | Page | First tap | Second tap |
|---|---|---|---|
| main | Parents | 1 × `game_saved` `{game:"All Ten", game_id:"game-all-ten", program:"Beast Academy", persona:"parent", surface:"library"}` | none |
| branch | Parents | the same, identical properties | none |
| main | Teachers (moment) | 1 × `game_saved` `{game:"Dominoes", game_id:"game-dominoes", program:"PBS KIDS", persona:"teacher", surface:"moment"}` | none |
| branch | Teachers (moment) | the same, identical properties | none |

(Both builds also send `parent_engaged` / `teacher_engaged` on the first tap, as on `main` since round 23.)

## Screen-reader announcement

Add one: "1 game on your list". Add another: "2 games on your list". Take both off: "Your list is empty".

## Screenshots

| | Computer (1366) | 390 |
|---|---|---|
| Parents card, before | [desktop](parents-card-before-desktop.png) | [390](parents-card-before-390.png) |
| Parents card, after | [desktop](parents-card-after-desktop.png) | [390](parents-card-after-390.png) |
| Teachers moment row, before | [desktop](teachers-row-before-desktop.png) | [390](teachers-row-before-390.png) |
| Teachers moment row, after | [desktop](teachers-row-after-desktop.png) | [390](teachers-row-after-390.png) |
| Bar at the bottom | [page](bar-desktop.png) · [bar](bar-element-desktop.png) | [page](bar-390.png) · [bar](bar-element-390.png) |
| Drawer, two games | [desktop](drawer-two-games-desktop.png) | [390](drawer-two-games-390.png) |
| Drawer, empty (heading "Your list is empty", text "Use “+ My list” on any game.") | [desktop](drawer-empty-desktop.png) | [390](drawer-empty-390.png) |
| Shared list from a link, Parents | [desktop](shared-parents-desktop.png) | [390](shared-parents-390.png) |
| Shared list from a link, Teachers | [desktop](shared-teachers-desktop.png) | [390](shared-teachers-390.png) |
| After "Add all to my list" | | [390](shared-after-add-all-390.png) |
| Shared link again: "All on your list ✓" | | [390](shared-all-on-your-list-390.png) |

## Repo search

"+ Save", "✓ Saved", "Save all", "All saved", "saved game", "Nothing saved" in `app`, `components`, `lib`, `sanity`, `seed`, `scripts`, `public`: no visitor-facing text. The hits left are code comments ("for a saved game this page does not list", and the old labels quoted as history in `SaveButton.tsx`), the `countLabel` example and its tests, and earlier rounds' entries in `docs/STATUS.md`.

## Not checked

A real phone, Safari, macOS or Windows fallback width of ✓, a screen reader (the announcement text was read from the live region).
