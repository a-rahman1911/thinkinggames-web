// Saved list (test, round 8): the rules behind the list a visitor keeps in their browser.
// The list is a JSON array of game _ids under one localStorage key, shared by Teachers and Parents.
// Nothing is stored on a server. To remove the feature, see "Saved list" in docs/STATUS.md.
//
// Nothing here touches Sanity, React or the browser, so it is unit-tested directly (lib/saved.test.mts).

/** The words on the button that adds a game, and on the bar's "send" button. Also on the pictures of them in the steps (round 29). */
export const SAVE_LABEL = '+ My list'
export const SEND_LABEL = 'Send to yourself'

export const SAVED_KEY = 'tg_saved'
/** The address parameter of a shared list: /teachers?list=id,id */
export const LIST_PARAM = 'list'
/** At most this many games go into a link. */
export const MAX_LINK = 30

export type SavedAudience = 'teachers' | 'parents'

/** What a row in the list needs to know about a game. */
export type SavedRow = { _id: string; name: string; subtitle?: string | null; url?: string | null }

// Sanity document ids: letters, digits, dot, dash, underscore.
const ID = /^[A-Za-z0-9._-]{1,128}$/

/** Keep valid ids, each once, in order. Anything else is dropped. */
export function cleanIds(values: unknown): string[] {
  if (!Array.isArray(values)) return []
  const out: string[] = []
  for (const v of values) if (typeof v === 'string' && ID.test(v) && !out.includes(v)) out.push(v)
  return out
}

/** The stored value (a JSON array of ids) as a list. Missing or damaged values give an empty list. */
export function parseStored(raw: string | null | undefined): string[] {
  if (!raw) return []
  try {
    return cleanIds(JSON.parse(raw))
  } catch {
    return []
  }
}

/** The ids in a `?list=` value: comma-separated, at most MAX_LINK. */
export const parseListParam = (value: string | null | undefined): string[] =>
  value ? cleanIds(value.split(',').map((s) => s.trim())).slice(0, MAX_LINK) : []

/** Add the id if it is missing (at the end), remove it if it is there. */
export const toggleId = (ids: string[], id: string): string[] => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id])

/** The list with `more` added at the end, skipping ids already in it. */
export const mergeIds = (ids: string[], more: string[]): string[] => [...ids, ...more.filter((id) => !ids.includes(id))]

/** Only the ids that match a known game, in the same order. */
export const knownIds = (ids: string[], has: (id: string) => boolean): string[] => ids.filter(has)

/** "3 games" / "1 game", with words in between: countLabel(3, 'saved game') is "3 saved games". */
export const countLabel = (n: number, noun = 'game') => `${n} ${noun}${n === 1 ? '' : 's'}`

/** The link to a list, for the page the visitor is on. Only the first MAX_LINK ids go in. */
export const listUrl = (origin: string, audience: SavedAudience, ids: string[]): string =>
  `${origin.replace(/\/+$/, '')}/${audience}?${LIST_PARAM}=${ids.slice(0, MAX_LINK).join(',')}`

// ---------------------------------------------------------------------------------------------------
// Sharing (round 25): "Share list" (the share sheet, or the link copied) and "Email this list" (computers only).
// ---------------------------------------------------------------------------------------------------

/** How a list left the drawer: the `method` of `saved_list_link_copied`. */
export type ShareMethod = 'share' | 'link' | 'email'

/** The share sheet's title. */
export const SHARE_TITLE = 'Thinking Games list'
/** After this many names, the share message ends with "and N more". */
export const SHARE_NAMES = 5
/** Some email programs drop longer `mailto:` links: past this, the email is shortened (`emailHref`). */
export const MAX_MAILTO = 1800

/** "3 thinking games for you" / "1 thinking game for you": the share message's start and the email's subject. */
export const forYou = (n: number) => `${countLabel(n, 'thinking game')} for you`

/** "a, b and 3 more": the first `max` names, then how many are left out. */
function someNames(names: string[], max: number): string {
  const shown = names.slice(0, max).join(', ')
  return names.length > max ? `${shown} and ${names.length - max} more` : shown
}

/** The share sheet's text: "3 thinking games for you: Dominoes, Blockbuster Billy, Reboot Rescue", in list order. */
export const shareText = (names: string[]): string => `${forYou(names.length)}: ${someNames(names, SHARE_NAMES)}`

/** "• Name: subtitle", or "• Name" when the subtitle is empty or the same as the name. */
function emailLine(g: SavedRow, subtitles: boolean): string {
  const subtitle = g.subtitle?.trim()
  return `• ${g.name}${subtitles && subtitle && subtitle !== g.name ? `: ${subtitle}` : ''}`
}

/**
 * The email's body, with \r\n line breaks: a first line, a bullet for each game, then the list link. `shown` games get
 * a bullet (all by default); the rest are counted in an "and N more" line. No game's own address: the list link
 * opens the list with an Open button for every game.
 */
export function emailBody(games: SavedRow[], url: string, { subtitles = true, shown = games.length } = {}): string {
  const n = games.length
  const lines = [n === 1 ? 'Here’s a game I found on Thinking Games:' : `Here are ${n} games I found on Thinking Games:`, '']
  for (const g of games.slice(0, shown)) lines.push(emailLine(g, subtitles))
  if (shown < n) lines.push(`and ${n - shown} more`)
  lines.push('', 'See the list and open the games:', url)
  return lines.join('\r\n')
}

const mailto = (subject: string, body: string) => `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`

/**
 * "Email this list": a `mailto:` link with the subject and body filled in. If it is longer than MAX_MAILTO characters,
 * the subtitles go; if it is still longer, the first names that fit are listed and the rest counted ("and N more").
 * The list link always stays in full.
 */
export function emailHref(games: SavedRow[], url: string): string {
  const subject = forYou(games.length)
  let href = mailto(subject, emailBody(games, url))
  for (let shown = games.length; href.length > MAX_MAILTO && shown >= 0; shown--) {
    href = mailto(subject, emailBody(games, url, { subtitles: false, shown }))
  }
  return href
}
