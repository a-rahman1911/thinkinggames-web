// `second_game_opened` in the review mode, against a stand-in browser (round 20).
//
// `node --test` runs each test file in its own process, so the stand-in `window` and `document` set up here do not
// reach lib/analytics.test.mts, which checks that `track()` touches no browser global while tracking is off.
// PostHog itself (the `live` mode) is not loaded here; it was checked in a browser (docs/STATUS.md, round 20).

import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'

/** localStorage / sessionStorage. */
class Store {
  private m = new Map<string, string>()
  get length() {
    return this.m.size
  }
  key(i: number) {
    return [...this.m.keys()][i] ?? null
  }
  getItem(k: string) {
    return this.m.get(k) ?? null
  }
  setItem(k: string, v: string) {
    this.m.set(k, String(v))
  }
  removeItem(k: string) {
    this.m.delete(k)
  }
  keys() {
    return [...this.m.keys()].sort()
  }
}

/** `document.cookie`: reading gives "a=1; b=2"; writing one with Max-Age=0 removes it. */
const jar = new Map<string, string>()
const doc = {
  get cookie() {
    return [...jar].map(([k, v]) => `${k}=${v}`).join('; ')
  },
  set cookie(line: string) {
    const [pair, ...attrs] = line.split(';')
    const i = pair.indexOf('=')
    const name = pair.slice(0, i).trim()
    if (attrs.some((a) => a.trim().toLowerCase() === 'max-age=0')) jar.delete(name)
    else jar.set(name, pair.slice(i + 1).trim())
  },
}

const win = {
  location: { hostname: 'preview.example.test', pathname: '/teachers', search: '' },
  localStorage: new Store(),
  sessionStorage: new Store(),
}
Object.assign(globalThis, { window: win, document: doc })

// Imported after the stand-ins are in place.
const { GAMES_OPENED_KEY, cardClicked, clearPostHogStorage, startAnalytics, stopAnalytics, trackGameOpened, track } = await import('./analytics.ts')

/**
 * What the console sink wrote: event name and properties, `$pageview` and the start line left out. Also the engaged
 * events of round 23, which these games send too: they are checked in lib/analytics-engaged.test.mts.
 */
let logged: { name: string; props: Record<string, unknown> }[] = []
const realLog = console.log
const LEFT_OUT = new Set(['started.', '$pageview', 'parent_engaged', 'teacher_engaged'])
beforeEach(() => {
  logged = []
  console.log = (line: string, props?: Record<string, unknown>) => {
    const m = /^\[analytics debug\] (\S+)/.exec(line)
    if (m && !LEFT_OUT.has(m[1])) logged.push({ name: m[1], props: props || {} })
  }
})
afterEach(() => {
  console.log = realLog
  stopAnalytics()
  jar.clear()
  // Round 23: the engaged events keep the visit's personas in sessionStorage; Decline (stopAnalytics) removes them.
})

type Game = { _id: string; name: string; url: string; site: string | null }
const games: Record<'a' | 'b' | 'c', Game> = {
  a: { _id: 'game-all-ten', name: 'All Ten', url: 'https://beastacademy.com/all-ten', site: 'Beast Academy' },
  b: { _id: 'game-big-numbers', name: 'Big Numbers', url: 'https://playmath.org/games/mm-big-numbers', site: null },
  c: { _id: 'game-down-the-tubes', name: 'Down the Tubes', url: 'https://pbskids.org/games/down-the-tubes', site: null },
}

/** What GameLink does on a click. */
function open(g: Game, where: Parameters<typeof cardClicked>[1]) {
  const props = cardClicked(g, where)
  track('card_clicked', props)
  trackGameOpened(props)
}

const names = () => logged.map((e) => e.name)

test('review mode: A, A again, B, C. card_clicked each time, second_game_opened once, right after B', () => {
  startAnalytics('debug')
  open(games.a, { audience: 'teachers', surface: 'moment', moment: 'Morning warm-up', position: 1 })
  assert.deepEqual(names(), ['card_clicked'])
  open(games.a, { audience: 'teachers', surface: 'moment', moment: 'Morning warm-up', position: 1 })
  assert.deepEqual(names(), ['card_clicked', 'card_clicked'])
  open(games.b, { audience: 'teachers', surface: 'search', position: 2 })
  assert.deepEqual(names(), ['card_clicked', 'card_clicked', 'card_clicked', 'second_game_opened'])
  assert.deepEqual(logged[3].props, {
    site_version: 'next',
    game: 'Big Numbers',
    game_id: 'game-big-numbers',
    program: 'PlayMath',
    persona: 'teacher',
    surface: 'search',
  })
  open(games.c, { audience: 'teachers', surface: 'moment', moment: 'Morning warm-up', position: 3 })
  open(games.a, { audience: 'teachers', surface: 'moment', moment: 'Morning warm-up', position: 1 })
  assert.deepEqual(names().slice(4), ['card_clicked', 'card_clicked'])
  // The review mode remembers the games for the page only: nothing in localStorage or cookies. (sessionStorage holds
  // only the engaged events' personas, round 23.)
  assert.deepEqual(win.localStorage.keys(), [])
  assert.deepEqual(win.sessionStorage.keys(), ['tg_engaged'])
  assert.equal(doc.cookie, '')
})

test('a game on Teachers and the next on Parents (a move between pages, not a reload) sends it on the second', () => {
  startAnalytics('debug')
  open(games.a, { audience: 'teachers', surface: 'moment', moment: 'Morning warm-up', position: 1 })
  win.location.pathname = '/parents'
  open(games.b, { audience: 'parents', surface: 'library', position: 4 })
  win.location.pathname = '/teachers'
  assert.deepEqual(names(), ['card_clicked', 'card_clicked', 'second_game_opened'])
  assert.equal(logged[2].props.persona, 'parent')
  assert.equal(logged[2].props.surface, 'library')
})

test('before accepting: two games send nothing and nothing is remembered; the next game after accepting is the first', () => {
  open(games.a, { audience: 'parents', surface: 'library', position: 1 })
  open(games.b, { audience: 'parents', surface: 'library', position: 2 })
  assert.deepEqual(names(), [])
  assert.deepEqual(win.localStorage.keys(), [])
  startAnalytics('debug')
  open(games.b, { audience: 'parents', surface: 'library', position: 2 })
  assert.deepEqual(names(), ['card_clicked'])
  open(games.c, { audience: 'parents', surface: 'library', position: 3 })
  assert.deepEqual(names(), ['card_clicked', 'card_clicked', 'second_game_opened'])
})

test('declined, then accepted again: starts from zero', () => {
  startAnalytics('debug')
  open(games.a, { audience: 'parents', surface: 'library', position: 1 })
  stopAnalytics()
  open(games.b, { audience: 'parents', surface: 'library', position: 2 })
  assert.deepEqual(names(), ['card_clicked'])
  startAnalytics('debug')
  // A was forgotten with the decline, so B is the first game again.
  open(games.b, { audience: 'parents', surface: 'library', position: 2 })
  assert.deepEqual(names(), ['card_clicked', 'card_clicked'])
  open(games.a, { audience: 'parents', surface: 'library', position: 1 })
  assert.deepEqual(names(), ['card_clicked', 'card_clicked', 'card_clicked', 'second_game_opened'])
})

test('clearPostHogStorage removes the remembered games with PostHog values, and leaves the site\'s other values', () => {
  win.localStorage.setItem(GAMES_OPENED_KEY, '{"first":"game-all-ten"}')
  win.localStorage.setItem('ph_phc_x_posthog', '{}')
  win.localStorage.setItem('tg_saved', '["game-all-ten"]')
  win.sessionStorage.setItem(GAMES_OPENED_KEY, '{"sent":true}')
  win.sessionStorage.setItem('tg_analytics_debug', 'debug')
  doc.cookie = 'ph_phc_x_posthog=%7B%7D; Path=/'
  doc.cookie = 'tg_consent=declined; Path=/'
  clearPostHogStorage()
  assert.deepEqual(win.localStorage.keys(), ['tg_saved'])
  assert.deepEqual(win.sessionStorage.keys(), ['tg_analytics_debug'])
  assert.equal(doc.cookie, 'tg_consent=declined')
})
