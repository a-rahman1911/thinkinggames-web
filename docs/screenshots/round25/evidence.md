# Round 25: evidence (Share list, and Email this list on computers)

Checked on 2026-12-21 against a production build (`next build` + `next start`) of this branch, reading the production dataset directly, read only (the Sanity hosts are reachable from this session; no mock was needed). The "Saved list (test)" switch is **on in the live dataset** (`siteSettings.savedList: true`, read 2026-12-21), so this goes live as soon as it is merged and deployed. Nothing was written to Sanity. Browser: Playwright's Chromium, headless, Linux. Requests to anything but the local server and `cdn.sanity.io` were answered locally. The list was the three games in the design: Dominoes, Blockbuster Billy, Reboot Rescue. The full run log is [run-log.txt](run-log.txt).

- **Computer:** 1366 × 900, mouse (`pointer: fine`), clipboard allowed.
- **Phone:** Playwright's iPhone 13 at 390 × 844 (touch, `pointer: coarse`), with `navigator.share` stubbed: it records what it was given and resolves, or rejects with `AbortError` for "closed the sheet".

## Screenshots

| | Parents | Teachers |
|---|---|---|
| Drawer, phone (Share list only) | [drawer-phone-parents.png](drawer-phone-parents.png) | [drawer-phone-teachers.png](drawer-phone-teachers.png) |
| Drawer, computer (Share list, Email this list) | [drawer-computer-parents.png](drawer-computer-parents.png) | [drawer-computer-teachers.png](drawer-computer-teachers.png) |
| "Link copied ✓" (computer; the pointer is still over the button, so it shows its hover colour) | [link-copied-parents.png](link-copied-parents.png) | [link-copied-teachers.png](link-copied-teachers.png) |
| Focus ring: Share list, Email this list, Clear list | [focus-share-list.png](focus-share-list.png) · [focus-email-this-list.png](focus-email-this-list.png) · [focus-clear-list.png](focus-clear-list.png) | |
| The email (decoded subject and body; there is no mail program on the test machine) | [email-decoded.png](email-decoded.png) | |

## The email href for the three games in the design

With the production origin (the live subtitles; Dominoes' subtitle in Sanity has a straight apostrophe, "Alma's", which `encodeURIComponent` leaves as it is). Both pages are in [email-href.txt](email-href.txt). Parents, 564 characters:

```
mailto:?subject=3%20thinking%20games%20for%20you&body=Here%20are%203%20games%20I%20found%20on%20Thinking%20Games%3A%0D%0A%0D%0A%E2%80%A2%20Dominoes%3A%20Match%20dominoes%20and%20outsmart%20Alma's%20family%0D%0A%E2%80%A2%20Blockbuster%20Billy%3A%20Build%20equations%20to%20clear%20a%20path%20to%20treasure%0D%0A%E2%80%A2%20Reboot%20Rescue%3A%20Use%20number%20puzzles%20to%20repair%20circuits%0D%0A%0D%0ASee%20the%20list%20and%20open%20the%20games%3A%0D%0Ahttps%3A%2F%2Fthinkinggames.com%2Fparents%3Flist%3Dgame-dominoes%2Cgame-blockbuster-billy%2Cgame-reboot-rescue
```

## Analytics (`?analytics=debug`, consent accepted)

| Where | Action | Events |
|---|---|---|
| Computer, Parents and Teachers | Share list | 1 × `saved_list_link_copied` `{count: 3, method: "link"}`; the link is on the clipboard; `navigator.share` not called |
| Computer, Parents and Teachers | Email this list | 1 × `saved_list_link_copied` `{count: 3, method: "email"}` |
| Phone, Parents and Teachers | Share list | 1 × `saved_list_link_copied` `{count: 3, method: "share"}`; the sheet got `{title: "Thinking Games list", text: "3 thinking games for you: Dominoes, Blockbuster Billy, Reboot Rescue", url: "…/parents?list=game-dominoes,game-blockbuster-billy,game-reboot-rescue"}` |
| Phone, Parents and Teachers | Share list, sheet closed (`AbortError`) | none; the label stays "Share list" |

Every event also carries `site_version` and `layout`, as on `main`. On the phone, "Email this list" is not in the page.

## Keyboard (computer, both pages)

From the drawer: × → (each row's Play/Open and ×) → **Share list → Email this list → Clear list**. Each shows `:focus-visible` with the site's ring (3px solid orange). Both buttons are 48px tall.

## Not checked

A real phone and its share sheet, Safari, Firefox, Windows or macOS mail programs (no mail program on the test machine, so the email was not opened in one), a screen reader.
