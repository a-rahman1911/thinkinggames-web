# Round 20: evidence

Taken on 2026-11-30 from the production build of this branch, in headless Chromium, against production content (read only). Nothing was sent to PostHog: in the review mode PostHog does not exist, and on the production host name every request to a PostHog address was caught in the browser and answered locally (the session's network does not allow PostHog's hosts either).

## 1. Review mode (`?analytics=debug`), console log

`http://localhost:3000/teachers?analytics=debug`, then Parents, then Teachers to Parents with the header pill. Teachers games are "Open game" in the open moment ("Early finishers"); Parents games are "Play" in the library. Copied from the console as written (one line per event; `# ...` lines are the steps, added here).

```
# Teachers: before accepting, open two different games
# Nothing was written to the console for those two games. Storage: no cookie, nothing in localStorage; sessionStorage holds only tg_analytics_debug (the review switch).
[analytics debug] started. Events are written here and nothing is sent to PostHog.
[analytics debug] $pageview {"site_version":"next","$pathname":"/teachers"}
# Teachers: open game A
[analytics debug] card_clicked (beacon) {"site_version":"next","program":"PBS KIDS","game":"Dominoes","game_id":"game-dominoes","persona":"teacher","external_url":"https://pbskids.org/games/play/alma-dominoes/1679821","surface":"moment","moment":"Early finishers","position":1}
# Teachers: open game A again
[analytics debug] card_clicked (beacon) {"site_version":"next","program":"PBS KIDS","game":"Dominoes","game_id":"game-dominoes","persona":"teacher","external_url":"https://pbskids.org/games/play/alma-dominoes/1679821","surface":"moment","moment":"Early finishers","position":1}
# Teachers: open game B
[analytics debug] card_clicked (beacon) {"site_version":"next","program":"PBS KIDS","game":"Reboot Rescue","game_id":"game-reboot-rescue","persona":"teacher","external_url":"https://pbskids.org/games/play/reboot-rescue/2663516","surface":"moment","moment":"Early finishers","position":2}
[analytics debug] second_game_opened (beacon) {"site_version":"next","game":"Reboot Rescue","game_id":"game-reboot-rescue","program":"PBS KIDS","persona":"teacher","surface":"moment"}
# Teachers: open game C
[analytics debug] card_clicked (beacon) {"site_version":"next","program":"PlayMath","game":"Blockbuster Billy","game_id":"game-blockbuster-billy","persona":"teacher","external_url":"https://playmath.org/games/block-buster-billy","surface":"moment","moment":"Early finishers","position":3}
# Storage after the four: cookie tg_consent=accepted; localStorage empty (the review mode remembers for the page only).
[analytics debug] started. Events are written here and nothing is sent to PostHog.
[analytics debug] $pageview {"site_version":"next","$pathname":"/parents"}
# Parents (a full page load): open game A
[analytics debug] card_clicked (beacon) {"site_version":"next","program":"Beast Academy","game":"All Ten","game_id":"game-all-ten","persona":"parent","external_url":"https://beastacademy.com/puzzles/daily/allten","surface":"library","position":1}
# Parents: open game A again
[analytics debug] card_clicked (beacon) {"site_version":"next","program":"Beast Academy","game":"All Ten","game_id":"game-all-ten","persona":"parent","external_url":"https://beastacademy.com/puzzles/daily/allten","surface":"library","position":1}
# Parents: open game B
[analytics debug] card_clicked (beacon) {"site_version":"next","program":"PBS KIDS","game":"Awesome Obstacles","game_id":"game-awesome-obstacles","persona":"parent","external_url":"https://pbskids.org/games/play/team-hamster-platformer/2149771","surface":"library","position":2}
[analytics debug] second_game_opened (beacon) {"site_version":"next","game":"Awesome Obstacles","game_id":"game-awesome-obstacles","program":"PBS KIDS","persona":"parent","surface":"library"}
# Parents: open game C
[analytics debug] card_clicked (beacon) {"site_version":"next","program":"PlayMath","game":"Big Numbers","game_id":"game-big-numbers","persona":"parent","external_url":"https://playmath.org/games/mm-big-numbers","surface":"library","position":3}
[analytics debug] started. Events are written here and nothing is sent to PostHog.
[analytics debug] $pageview {"site_version":"next","$pathname":"/teachers"}
# Teachers (a full page load): open game A
[analytics debug] card_clicked (beacon) {"site_version":"next","program":"PBS KIDS","game":"Dominoes","game_id":"game-dominoes","persona":"teacher","external_url":"https://pbskids.org/games/play/alma-dominoes/1679821","surface":"moment","moment":"Early finishers","position":1}
# Header: the Parents pill (no reload)
[analytics debug] persona_selected {"site_version":"next","persona":"parent","method":"header"}
[analytics debug] $pageview {"site_version":"next","persona":"parent","$pathname":"/parents"}
# (Checked: the same page, not a reload: a value set on window before the pill was still there after it.)
# Parents: open game B
[analytics debug] card_clicked (beacon) {"site_version":"next","persona":"parent","program":"PBS KIDS","game":"Awesome Obstacles","game_id":"game-awesome-obstacles","external_url":"https://pbskids.org/games/play/team-hamster-platformer/2149771","surface":"library","position":2}
[analytics debug] second_game_opened (beacon) {"site_version":"next","persona":"parent","game":"Awesome Obstacles","game_id":"game-awesome-obstacles","program":"PBS KIDS","surface":"library"}
```

## 2. With PostHog, on the production host name

The build served as `thinkinggames.com` (Chromium's host rules point the name at the local server). PostHog's answers were stand-ins: its project config with surveys switched on, and one pop-up survey that triggers on `second_game_opened` (a 0 to 10 question). `surveys.js` came from the installed `posthog-js` 1.450.0. Each row is what PostHog would have received after that step (its own `$autocapture`, `$pageview` and `survey shown` events aside, except where listed). `tg_games_opened` is the value in localStorage.

| Step | Events received | `tg_games_opened` |
|---|---|---|
| `/teachers`, before accepting: open Dominoes, then Reboot Rescue | none; 0 requests to a PostHog address | not there (no cookie, localStorage and sessionStorage empty) |
| Accept, then open Dominoes (A) | `card_clicked` | `{"first":"game-dominoes"}` |
| Dominoes again | `card_clicked` | unchanged |
| Reboot Rescue (B) | `card_clicked`, then `second_game_opened` (both beacon); the stand-in survey shows (`survey shown`) | `{"sent":true}` |
| Reload, then Blockbuster Billy (C) | `card_clicked` only (and `survey shown` again: see section 3) | unchanged |
| Header pill to Parents (no reload), then Cappy & Tappy | `card_clicked` only (and the pill's own `persona_selected` and `$pageview`) | unchanged |
| In all, from the start | `second_game_opened` received **once** | |
| Cookie settings, Decline | | gone. Left: cookies `tg_audience`, `tg_consent=declined`; localStorage and sessionStorage **empty** (every `ph_` value, `lastSeenSurveyDate` and `tg_games_opened` removed) |
| Reload, open two games | none; 0 requests to a PostHog address | not there; storage still empty |
| Cookie settings, Accept, then open Big Numbers | `card_clicked` | `{"first":"game-big-numbers"}` (from zero) |
| Then Blockbuster Billy | `card_clicked`, `second_game_opened` | `{"sent":true}` |

`second_game_opened` as received on B: `{"site_version":"next","game":"Reboot Rescue","game_id":"game-reboot-rescue","program":"PBS KIDS","persona":"teacher","surface":"moment"}`, sent with the beacon transport, right after B's `card_clicked`.

## 3. The survey among the site's floating elements

The same stand-in survey, PostHog's default look and place (no appearance set). Measured at 1280 × 800 and 390 × 844 on Parents and Teachers, with one game saved (so the saved-list bar shows) and the page scrolled into the list (so the back-to-top button shows).

| | 1280 × 800 | 390 × 844 |
|---|---|---|
| Survey | 300 × 209px, fixed, 30px from the right edge, on the bottom edge; z-index 2147483645 | the same (x 60 to 360, y 635 to 844) |
| Back-to-top button | under the survey's right side (button x 1220 to 1272, survey to 1250) | under it (button x 330 to 382) |
| Saved-list bar | clear (centred, x 520 to 761) | under it, entirely (x 75 to 316, y 768 to 828) |
| Footer, scrolled to the end | "Cookie settings" under the survey (a click there lands on the survey) | "Privacy", "Contact" and "Cookie settings" under it |
| Saved-list drawer open | the survey shows above the drawer and takes clicks; the drawer's Tab trap keeps the keyboard out of it; Esc closes the drawer and the survey stays | the same; on the phone it covers the drawer's "Copy link" and "Copy as text" buttons |
| Cookie banner | only on screen from "Cookie settings" (the survey shows only to visitors who accepted); opposite corner | would overlap |

Pressing the survey's × removes it, and everything under it is reachable again. Without the drawer open, the keyboard reaches the survey at the end of the page's Tab order (42 presses of Tab from the game button on Teachers); PostHog does not move focus to it. Once triggered and neither answered nor closed, PostHog shows it again on the next pages (after a reload above); that is PostHog's own rule.

- `1-survey-back-to-top-saved-bar-1280.png`, `1-survey-back-to-top-saved-bar-390.png`
- `2-survey-over-cookie-settings-1280.png`, `2-survey-over-cookie-settings-390.png`
- `3-survey-over-saved-list-drawer-390.png`

## 4. Pixels and HTML against `main`

`/teachers` and `/parents`, full page after every picture loaded, at 390 and 1280px, against `main` (9e40955) built the same way: identical (4 of 4). In another round Parents at 1280 differed by 92 pixels; `main` against itself differs by the same kind of amount between two takes (7 to 80 pixels, inside game pictures and at a card's corner, at most 8 of 255), so that is the screenshot, not the change. The HTML is the same apart from which script files are listed: `lib/analytics.ts` is now its own shared script file instead of being copied into two (Teachers and Parents download about 1.6 kB less gzipped script; first-load sizes per page unchanged).
