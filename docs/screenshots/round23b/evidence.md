# Round 23b: evidence (games first: the brands strip in a navy box)

Checked on 2026-12-15 against production builds (`next build` + `next start`) of this branch and of `main` (53598fe, round 23 merged). The sections follow "Checks and evidence" in the brief.

## How it was checked

- **Four builds**, all against a read-only copy of the production dataset, read 2026-12-15. They were redone after each change: every number and screenshot here is from the last run, with the 12px floor. The layout was set **in memory only** by `scripts/ideas-fixtures/mock.cjs` (`EXTRA_FIXTURES`). Nothing was written to Sanity.
  - **M**: `main`, classic (port 3100).
  - **G0**: `main`, games first: the strip without the box (port 3200).
  - **P**: this branch, classic (port 3000).
  - **G**: this branch, games first: the navy box (port 3300).
- **The live documents already have "Games first" on both pages** (read 2026-12-15). So classic had to be set in memory for M and P, and **the navy box shows on the live site as soon as this is deployed**.
- **Today's content:** 10 brands on each page (Parents starts with Funexpected, Teachers with Math Jams).
- **The browser:** Playwright's Chromium with a normal Chrome user agent. Only the local server and the site's pictures on `cdn.sanity.io` were reached. Everything else (and `/relay`) was answered locally with an empty response.
- **Screenshots** are at device scale 2. The pixel comparison and the measurements are at scale 1. The window sizes are 1440×900, 1024×768, 768×1024 and 390×844.
- The per-check scripts were run from a scratch folder and are not part of the PR.

## 1. Screenshots (games first, G)

**The first screen** (the window as it opens, no scrolling):

| | 1440 | 1024 | 768 | 390 |
|---|---|---|---|---|
| Parents | [1440](1-first-parents-1440.jpg) | [1024](1-first-parents-1024.jpg) | [768](1-first-parents-768.jpg) | [390](1-first-parents-390.jpg) |
| Teachers | [1440](1-first-teachers-1440.jpg) | [1024](1-first-teachers-1024.jpg) | [768](1-first-teachers-768.jpg) | [390](1-first-teachers-390.jpg) |

**The box, close up** (the box plus 8px around it):

| | 1440 | 1024 | 768 | 390 |
|---|---|---|---|---|
| Parents: arrows at the start | [1440](2-row-parents-1440-1-start.png) | [1024](2-row-parents-1024-1-start.png) | [768](2-row-parents-768-1-start.png) | [390](2-row-parents-390-1-start.png) |
| Parents: in the middle | [1440](2-row-parents-1440-2-middle.png) | [1024](2-row-parents-1024-2-middle.png) | [768](2-row-parents-768-2-middle.png) | [390](2-row-parents-390-2-middle.png) |
| Parents: at the end | [1440](2-row-parents-1440-3-end.png) | [1024](2-row-parents-1024-3-end.png) | [768](2-row-parents-768-3-end.png) | [390](2-row-parents-390-3-end.png) |
| Parents: a tile hovered | [1440](3-hover-tile-parents-1440.png) | [1024](3-hover-tile-parents-1024.png) | [768](3-hover-tile-parents-768.png) | [390](3-hover-tile-parents-390.png) |
| Parents: an arrow hovered | [1440](3-hover-arrow-parents-1440.png) | [1024](3-hover-arrow-parents-1024.png) | [768](3-hover-arrow-parents-768.png) | [390](3-hover-arrow-parents-390.png) |
| Parents: keyboard focus on an arrow | [1440](4-focus-arrow-parents-1440.png) | [1024](4-focus-arrow-parents-1024.png) | [768](4-focus-arrow-parents-768.png) | [390](4-focus-arrow-parents-390.png) |
| Parents: keyboard focus on a tile | [1440](4-focus-tile-parents-1440.png) | [1024](4-focus-tile-parents-1024.png) | [768](4-focus-tile-parents-768.png) | [390](4-focus-tile-parents-390.png) |
| Teachers: arrows at the start | [1440](2-row-teachers-1440-1-start.png) | [1024](2-row-teachers-1024-1-start.png) | [768](2-row-teachers-768-1-start.png) | [390](2-row-teachers-390-1-start.png) |
| Teachers: in the middle | [1440](2-row-teachers-1440-2-middle.png) | [1024](2-row-teachers-1024-2-middle.png) | [768](2-row-teachers-768-2-middle.png) | [390](2-row-teachers-390-2-middle.png) |
| Teachers: at the end | [1440](2-row-teachers-1440-3-end.png) | [1024](2-row-teachers-1024-3-end.png) | [768](2-row-teachers-768-3-end.png) | [390](2-row-teachers-390-3-end.png) |
| Teachers: a tile hovered | [1440](3-hover-tile-teachers-1440.png) | [1024](3-hover-tile-teachers-1024.png) | [768](3-hover-tile-teachers-768.png) | [390](3-hover-tile-teachers-390.png) |
| Teachers: an arrow hovered | [1440](3-hover-arrow-teachers-1440.png) | [1024](3-hover-arrow-teachers-1024.png) | [768](3-hover-arrow-teachers-768.png) | [390](3-hover-arrow-teachers-390.png) |
| Teachers: keyboard focus on an arrow | [1440](4-focus-arrow-teachers-1440.png) | [1024](4-focus-arrow-teachers-1024.png) | [768](4-focus-arrow-teachers-768.png) | [390](4-focus-arrow-teachers-390.png) |
| Teachers: keyboard focus on a tile | [1440](4-focus-tile-teachers-1440.png) | [1024](4-focus-tile-teachers-1024.png) | [768](4-focus-tile-teachers-768.png) | [390](4-focus-tile-teachers-390.png) |

**How "the middle" was reached.** The arrows move one screenful, which is five tiles from 761px up. With 10 brands, one click on → goes straight from the start to the end there: there is no middle stop for the arrows to show. So from 761px up the "middle" shot is the row slid two tiles, as a swipe or a trackpad does. At 390 (two tiles a click) it is one click on →, and the end is four clicks. This is how the strip already worked on `main`; nothing about the arrows changed.

**Measured on the page** (G, every width, both pages):

- **The box:** background `rgb(30, 30, 78)` (#1e1e4e), radius 20px, padding `22px 24px 24px` at 1440, 1024 and 768, and `18px 16px` (18 16 18) at 390.
- **"Brands we support":** `rgb(242, 115, 50)` (#f27332). Contrast on the navy, worked out: 5.39:1.
- **Arrows:** a 2px white border, no fill, a white arrow.
  - Hovered: white fill, ink arrow.
  - Disabled: opacity 0.4. Hovering a disabled arrow changes nothing (no fill, white arrow).
  - The arrows' states, as `prev / next`: start `disabled / enabled`; middle `enabled / enabled`; end `enabled / disabled`.
- **Tiles:** white with a 1px white border, so no visible edge, still 76px tall. The logos keep `mix-blend-mode: multiply`.
  - Hovered: the border turns orange and 1px of orange inset shadow is added inside it, so the orange is 2px wide.
  - Hovering doesn't move anything: the tile's and the logo's boxes are the same before and after the hover, to the pixel.
- **Clipping:** the row of tiles starts and ends 24px inside the box (16px at 390), and scrolls sideways there. A tile cut by the edge is clipped at the box's inner edge (see the 390 shots).
- **Keyboard:** from the headline, Tab goes to → (← is disabled at the start, so it is skipped, as on `main`), then to the first tile.
  - On the arrow: the site's 3px orange outline, 2px outside the button, on the navy.
  - On a tile: the same outline drawn 3px inside the tile (`outline-offset: -3px`, unchanged), on the white.
  - Both are clearly visible in the shots.
- **The markup in games first:** the same as `main`'s games first, character for character, except for two things (checked on `/parents`, `/teachers` and `/`):
  - the class `brands--navy` on the strip's `section`;
  - the spacing values around it: on Parents, the strip's top padding and the library's top padding; on Teachers, the main column's top padding and gap.

  So the contents, the order, the arrows' code and `brand_clicked` are untouched.

## 2. Classic is `main`

P (this branch, classic) against M (`main`, classic): whole pages, pixel for pixel, and the page's HTML without its scripts.

| Page | Width | Size | HTML | Pixels that differ |
|---|---|---|---|---|
| `/parents` | 1440 | 1440×8184 | same | 0 |
| `/parents` | 1024 | 1024×14566 | same | 0 |
| `/parents` | 768 | 768×14631 | same | 0 |
| `/parents` | 390 | 390×17108 | same | 0 |
| `/teachers` | 1440 | 1440×4120 | same | 0 |
| `/teachers` | 1024 | 1024×4295 | same | 0 |
| `/teachers` | 768 | 768×5654 | same | 0 |
| `/teachers` | 390 | 390×7460 | same | 0 |
| `/` | 1440 | 1440×8184 | same | 0 |
| `/` | 1024 | 1024×14566 | same | 0 |
| `/` | 768 | 768×14631 | same | 0 |
| `/` | 390 | 390×17108 | same | 0 |

There's no `brands--navy` on any classic page, and the dark Challenge band is there on all of them.

## 3. Where the first game starts

**Changed twice after review.**

1. The owner chose to tighten the space around the box. The box separates itself, so in games first the space above it shrinks by the box's top padding and the space below by its bottom padding. The box's own padding is unchanged.
2. The owner then set the least space left (the floor, `--navy-gap-min`) to **12px**. Before that it was 3px.

All the tightened spaces were under 12px, so the floor now applies at every width. The space above and below the box is 12px, except 14px below it on Teachers up to 640px.

The rule is `aroundNavy()` in `components/BrandsPanel.tsx`, with the values in `app/globals.css` (`--navy-pad-top`, `--navy-pad-bottom`, `--navy-gap-min`). When a page has no brands there is no box, and the space stays as it was.

Positions are CSS pixels from the top of the page, to two decimals as the browser reports them. The last column's shift is against "before the box".

| Width (window) | Page | Space above the strip: before → now | Space below: before → now | First game (Parents) / first moment (Teachers): before the box · box, gaps kept · 3px floor · **12px floor (now)** |
|---|---|---|---|---|
| 1440 (900) | Parents | 32 → 12 | 32 → 12 | 558.8 · 604.8 · 558.8 · **564.8 (+6)** |
| 1024 (768) | Parents | 30.72 → 12 | 30.72 → 12 | 534.7 · 580.7 · 534.7 · **543.27 (+8.57)** |
| 768 (1024) | Parents | 24 → 12 | 24 → 12 | 599.59 · 645.59 · 603.59 · **621.59 (+22)** |
| 390 (844) | Parents | 24 → 12 | 24 → 12 | 635.16 · 671.16 · 635.16 · **647.16 (+12)** |
| 1440 (900) | Teachers | 32 → 12 | 32 → 12 | 640.81 · 686.81 · 640.81 · **646.81 (+6)** |
| 1024 (768) | Teachers | 30.72 → 12 | 32 → 12 | 668.28 · 714.28 · 668.28 · **675.56 (+7.28)** |
| 768 (1024) | Teachers | 24 → 12 | 32 → 12 | 635.69 · 681.69 · 636.69 · **649.69 (+14)** |
| 390 (844) | Teachers | 24 → 12 | 32 → 14 | 919.83 · 955.83 · 919.83 · **925.83 (+6)** |

**What the columns are:**

- **Before the box:** G0 (`main`, games first).
- **Box, gaps kept:** the first commit (e50fdb6).
- **3px floor:** the second commit (437d13a).
- **12px floor:** this branch now.

**What the two spaces are:**

- **Above:** from the bottom of the headline's subline to the top of the strip.
- **Below:** on Parents, to the inside of the library's top padding (where the search box starts); on Teachers, to the "What's the moment?" section.
- The strip is 130px tall without the box. With it, it is 176px, or 166px up to 640px.

**Between the four widths** (window 900px tall; the shift of the first game against "before the box", with the 12px floor):

| Width | 640 | 641–800 | 833 | 860 | 900 | 1000 | 1440 |
|---|---|---|---|---|---|---|---|
| Parents | +12 | +22 | +20 | +18.4 | +16 | +10 | +6 |
| Teachers | +6 | +14 | +13 | +12.2 | +11 | +8 | +6 |

**So with the 12px floor the games start 6 to 22px lower than without the box.** That is no longer within a few pixels: the owner chose the 12px floor knowing this. The most is on Parents from 641 to 800px, where the page had the least space to give (24px above and below).

**On the first screen:** the first game (Parents) and the first moment (Teachers) are still on it wherever they were before. The tightest is Teachers at 1024×768: 92px of the first moment shows (100px before the box). Teachers at 390 was below the first screen before and still is.

## 4. Tests, type check, build

- `npm test`: 216 pass, 0 fail (the same 216 as on `main`; no logic changed).
- `npx tsc --noEmit`: clean.
- `next build` passes, against the production dataset (read only).
