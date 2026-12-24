// The engaged events and the `layout` property (round 23), in the review mode, against a stand-in browser.
//
// `node --test` runs each test file in its own process, so the stand-in `window` and `document` set up here do not
// reach lib/analytics.test.mts. PostHog itself (the `live` mode) is not loaded here; its `before_send` is tested below
// as the function it is, and the whole was checked in a browser (docs/screenshots/round23/evidence.md).

import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'

/** localStorage / sessionStorage. `blocked` makes every call throw, as a browser that blocks storage does. */
class Store {
  private m = new Map<string, string>()
  blocked = false
  private check() {
    if (this.blocked) throw new Error('SecurityError')
  }
  get length() {
    this.check()
    return this.m.size
  }
  key(i: number) {
    this.check()
    return [...this.m.keys()][i] ?? null
  }
  getItem(k: string) {
    this.check()
    return this.m.get(k) ?? null
  }
  setItem(k: string, v: string) {
    this.check()
    this.m.set(k, String(v))
  }
  removeItem(k: string) {
    this.check()
    this.m.delete(k)
  }
  keys() {
    return [...this.m.keys()].sort()
  }
  clear() {
    this.m.clear()
  }
}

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
  location: { hostname: 'preview.example.test', pathname: '/parents', search: '', href: 'https://preview.example.test/parents' },
  localStorage: new Store(),
  sessionStorage: new Store(),
}
Object.assign(globalThis, { window: win, document: doc })

// Imported after the stand-ins are in place. A new tab is a fresh copy of the module (`newTab`).
type Analytics = typeof import('./analytics.ts')
const load = (tab: number): Promise<Analytics> => import(`./analytics.ts?tab=${tab}`)
let a: Analytics = await load(1)

/** Every console line, as written: `[analytics debug] name (beacon)`, `[google] …`, `[meta] …`. */
let lines: { head: string; props?: Record<string, unknown> }[] = []
const realLog = console.log
beforeEach(() => {
  lines = []
  console.log = (...args: unknown[]) => {
    const [first, ...rest] = args
    if (typeof first === 'string' && first.startsWith('[analytics debug] ')) {
      if (!/^\[analytics debug\] (started\.|\$pageview)/.test(first)) lines.push({ head: first, props: rest[0] as Record<string, unknown> })
    } else if (first === '[google]' || first === '[meta]') {
      // Only the calls that come from events: the start calls, consent calls, page views and notes are left out.
      const call = rest.map((x) => (typeof x === 'string' ? x : '')).filter(Boolean)
      const fromEvent = call[0] === 'event' || call[0] === 'track' || call[0] === 'trackCustom'
      if (fromEvent && call[1] !== 'page_view' && call[1] !== 'PageView')
        lines.push({ head: `${first} ${call.join(' ')}`, props: rest[rest.length - 1] as Record<string, unknown> })
    }
  }
})
afterEach(() => {
  console.log = realLog
  a.stopAnalytics()
  jar.clear()
  win.sessionStorage.blocked = false
  win.sessionStorage.clear()
  go('/parents')
})

function go(path: string) {
  win.location.pathname = path
  win.location.href = `https://preview.example.test${path}`
}

/** A new tab: a new page (module) and an empty sessionStorage. Cookies are shared, as in a browser. */
async function newTab(n: number) {
  a.stopAnalytics()
  win.sessionStorage.clear()
  a = await load(n)
}

/** What the four actions send, as their components call them. */
type Game = { _id: string; name: string; url: string; site: string | null }
const game: Game = { _id: 'game-all-ten', name: 'All Ten', url: 'https://beastacademy.com/all-ten', site: 'Beast Academy' }
const game2: Game = { _id: 'game-big-numbers', name: 'Big Numbers', url: 'https://playmath.org/games/mm-big-numbers', site: null }
const act = {
  open: (audience: 'parents' | 'teachers', g = game) => {
    // GameLink: card_clicked, then second_game_opened's check.
    const props = a.cardClicked(g, { audience, surface: audience === 'parents' ? 'library' : 'moment', position: 1 })
    a.track('card_clicked', props)
    a.trackGameOpened(props)
  },
  save: (audience: 'parents' | 'teachers', g = game) => a.track('game_saved', a.gameSaved(g, { audience, surface: audience === 'parents' ? 'library' : 'moment' })),
  brand: (page: 'parents' | 'teachers') => a.track('brand_clicked', { brand: 'PBS KIDS', external_url: 'https://pbskids.org', page }),
  challenge: (audience: 'parents' | 'teachers', surface: 'band' | 'list' | 'moments') =>
    a.track('challenge_clicked', {
      band: audience === 'parents' ? 'Ages 5-7' : 'Grades 3-5',
      persona: a.toPersona(audience),
      external_url: 'https://challenge.example/x',
      surface,
    }),
}

const heads = () => lines.map((l) => l.head)
/** The engaged event's lines: PostHog's, Meta's, Google's event and its conversion (send_to …Engaged). */
const engagedLines = () =>
  lines.filter(
    (l) =>
      /(parent|teacher)_engaged|Engaged(Parent|Teacher)|engaged_(parent|teacher)/.test(l.head) ||
      (l.head === '[google] event conversion' && String(l.props?.send_to).includes('Engaged')),
  )

test('review mode, Parents, games first: a game opened, then one engaged line with action, persona, layout, content_name', () => {
  a.notePageLayout('parents', 'gamesFirst')
  a.startAnalytics('debug')
  act.open('parents')
  assert.deepEqual(heads(), [
    '[analytics debug] card_clicked (beacon)',
    '[meta] track ViewContent',
    '[meta] trackCustom GameOpenedParent',
    '[google] event game_opened_parent',
    '[google] event conversion',
    '[analytics debug] parent_engaged (beacon)',
    '[meta] trackCustom EngagedParent',
    '[google] event engaged_parent',
    '[google] event conversion',
  ])
  const engaged = { action: 'game_opened', persona: 'parent', layout: 'games_first', content_name: 'All Ten' }
  assert.deepEqual(lines[5].props, { site_version: 'next', ...engaged })
  assert.deepEqual(lines[6].props, engaged)
  assert.deepEqual(lines[7].props, engaged)
  assert.deepEqual(lines[8].props, { send_to: 'AW-000000000/TestParentEngaged', ...engaged })
  // The action's own event carries the layout too.
  assert.equal(lines[0].props!.layout, 'games_first')
  assert.equal(win.sessionStorage.getItem('tg_engaged'), '["parent"]')
})

test('once per persona per visit: a second action (any of the four) sends no engaged line, a reload neither', async () => {
  a.notePageLayout('parents', 'classic')
  a.startAnalytics('debug')
  act.save('parents')
  assert.deepEqual(engagedLines().map((l) => [l.head, l.props!.action]), [
    ['[analytics debug] parent_engaged (beacon)', 'game_saved'],
    ['[meta] trackCustom EngagedParent', 'game_saved'],
    ['[google] event engaged_parent', 'game_saved'],
    ['[google] event conversion', 'game_saved'],
  ])
  lines = []
  act.open('parents')
  act.brand('parents')
  act.challenge('parents', 'band')
  act.save('parents', game2)
  assert.deepEqual(engagedLines(), [])
  assert.deepEqual(heads().filter((h) => h.startsWith('[analytics debug]')), [
    '[analytics debug] card_clicked (beacon)',
    '[analytics debug] brand_clicked (beacon)',
    '[analytics debug] challenge_clicked (beacon)',
    '[analytics debug] game_saved',
  ])
  // A reload of the same tab: a new page (a fresh module), the same sessionStorage.
  a = await load(100)
  a.notePageLayout('parents', 'classic')
  a.startAnalytics('debug')
  lines = []
  act.open('parents')
  assert.deepEqual(engagedLines(), [])
})

test('the other page\'s persona sends its own: Parents, then Teachers in the same visit', () => {
  a.notePageLayout('parents', 'gamesFirst')
  a.notePageLayout('teachers', 'classic')
  a.startAnalytics('debug')
  act.challenge('parents', 'list')
  go('/teachers')
  act.brand('teachers')
  act.open('teachers')
  go('/parents')
  act.open('parents')
  const posthog = engagedLines().filter((l) => l.head.startsWith('[analytics debug]'))
  assert.deepEqual(
    posthog.map((l) => l.props),
    [
      { site_version: 'next', action: 'challenge_clicked', persona: 'parent', layout: 'games_first', content_name: 'Ages 5-7' },
      { site_version: 'next', action: 'brand_clicked', persona: 'teacher', layout: 'classic', content_name: 'PBS KIDS' },
    ],
  )
  assert.equal(win.sessionStorage.getItem('tg_engaged'), '["parent","teacher"]')
})

test('each of the four actions on each page: the right action, persona and content_name', async () => {
  const cases = [
    ['open', 'game_opened', 'All Ten'],
    ['save', 'game_saved', 'All Ten'],
    ['brand', 'brand_clicked', 'PBS KIDS'],
    ['challenge', 'challenge_clicked', null],
  ] as const
  let tab = 10
  for (const page of ['parents', 'teachers'] as const) {
    for (const [what, action, content] of cases) {
      await newTab(tab++)
      a.notePageLayout(page, 'gamesFirst')
      go(`/${page}`)
      a.startAnalytics('debug')
      lines = []
      if (what === 'challenge') act.challenge(page, page === 'parents' ? 'list' : 'moments')
      else if (what === 'brand') act.brand(page)
      else act[what](page)
      const persona = page === 'parents' ? 'parent' : 'teacher'
      const own = lines.findIndex((l) => l.head.startsWith('[analytics debug]'))
      const engaged = lines.findIndex((l) => l.head === `[analytics debug] ${persona}_engaged (beacon)`)
      assert.ok(own >= 0 && engaged > own, `${page} ${what}: the engaged line comes after the action's own`)
      assert.deepEqual(lines[engaged].props, {
        site_version: 'next',
        action,
        persona,
        layout: 'games_first',
        content_name: content ?? (page === 'parents' ? 'Ages 5-7' : 'Grades 3-5'),
      })
      assert.equal(engagedLines().filter((l) => l.head.startsWith('[analytics debug]')).length, 1, `${page} ${what}`)
    }
  }
})

test('/ is the Parents page; another page (an article) sends no engaged event and no layout', () => {
  a.notePageLayout('parents', 'classic')
  a.startAnalytics('debug')
  go('/ideas/a-good-article')
  const props = a.cardClicked(game, { audience: 'parents', surface: 'article', article: 'A good article', position: 1 })
  a.track('card_clicked', props)
  a.track('game_saved', a.gameSaved(game, { audience: 'parents', surface: 'article' }))
  assert.deepEqual(engagedLines(), [])
  assert.equal(lines[0].props!.layout, undefined)
  assert.equal(win.sessionStorage.getItem('tg_engaged'), null)
  go('/')
  act.open('parents')
  assert.equal(engagedLines()[0].props!.layout, 'classic')
  assert.equal(engagedLines()[0].props!.persona, 'parent')
})

test('a new tab sends again', async () => {
  a.notePageLayout('teachers', 'classic')
  go('/teachers')
  a.startAnalytics('debug')
  act.open('teachers')
  assert.equal(engagedLines().length, 4)
  await newTab(2)
  a.notePageLayout('teachers', 'classic')
  go('/teachers')
  a.startAnalytics('debug')
  lines = []
  act.open('teachers')
  assert.equal(engagedLines().filter((l) => l.head.startsWith('[analytics debug]')).length, 1)
})

test('before tracking is allowed: nothing is sent and nothing is written; Decline removes the key and sends nothing more', () => {
  a.notePageLayout('parents', 'gamesFirst')
  act.open('parents')
  act.brand('parents')
  assert.deepEqual(lines, [])
  assert.deepEqual(win.sessionStorage.keys(), [])
  a.startAnalytics('debug')
  act.open('parents')
  assert.equal(win.sessionStorage.getItem('tg_engaged'), '["parent"]')
  win.sessionStorage.setItem('tg_analytics_debug', 'debug')
  a.stopAnalytics()
  assert.deepEqual(win.sessionStorage.keys(), ['tg_analytics_debug'])
  lines = []
  act.open('parents')
  act.challenge('parents', 'list')
  go('/teachers')
  act.open('teachers')
  assert.deepEqual(lines, [])
  assert.deepEqual(win.sessionStorage.keys(), ['tg_analytics_debug'])
})

test('with Global Privacy Control tracking never starts, so nothing is sent or written', () => {
  const consent = a.consentState({ enabled: true, host: 'preview.example.test', gpc: true, cookies: 'tg_consent=accepted', debug: true })
  assert.equal(consent.capture, false)
  a.notePageLayout('parents', 'gamesFirst')
  act.open('parents')
  act.save('parents')
  assert.deepEqual(lines, [])
  assert.deepEqual(win.sessionStorage.keys(), [])
  assert.equal(a.isTracking(), false)
})

test('sessionStorage blocked: the page remembers, so it is still once per persona', () => {
  win.sessionStorage.blocked = true
  a.notePageLayout('parents', 'classic')
  a.startAnalytics('debug')
  act.open('parents')
  act.open('parents', game2)
  act.brand('parents')
  assert.equal(engagedLines().filter((l) => l.head.startsWith('[analytics debug]')).length, 1)
})

test('layout on every event from the two pages (filters, moments, page views), and not elsewhere', () => {
  a.notePageLayout('parents', 'gamesFirst')
  a.notePageLayout('teachers', 'classic')
  a.startAnalytics('debug')
  a.track('filter_applied', { page: 'parents', group: 'Age', value: '5-7', selected: true, results_count: 12 })
  go('/teachers')
  a.track('moment_opened', { moment: 'Early finishers', position: 2 })
  go('/privacy')
  a.track('persona_selected', { persona: 'parent' })
  assert.deepEqual(
    lines.map((l) => [l.head, l.props!.layout]),
    [
      ['[analytics debug] filter_applied', 'games_first'],
      ['[analytics debug] moment_opened', 'classic'],
      ['[analytics debug] persona_selected', undefined],
    ],
  )
})

test('PostHog before_send: the layout of the event\'s own page; none elsewhere; the pop-up\'s page view still dropped', () => {
  a.notePageLayout('parents', 'gamesFirst')
  a.notePageLayout('teachers', 'classic')
  const ev = (event: string, properties: Record<string, unknown>) => ({ event, properties })
  assert.equal(a.beforeSend(ev('$pageview', { $pathname: '/teachers', navigation_type: 'pushState' }))!.properties.layout, 'classic')
  assert.equal(a.beforeSend(ev('$autocapture', { $pathname: '/' }))!.properties.layout, 'games_first')
  assert.equal(a.beforeSend(ev('survey shown', { $pathname: '/parents' }))!.properties.layout, 'games_first')
  assert.equal('layout' in a.beforeSend(ev('$pageview', { $pathname: '/ideas' }))!.properties, false)
  assert.equal('layout' in a.beforeSend(ev('$pageleave', { $pathname: '/privacy' }))!.properties, false)
  // An event that carries its own keeps it (the engaged events).
  assert.equal(a.beforeSend(ev('parent_engaged', { $pathname: '/parents', layout: 'classic' }))!.properties.layout, 'classic')
  // No $pathname: the address now.
  go('/teachers')
  assert.equal(a.beforeSend(ev('x', {}))!.properties.layout, 'classic')
  assert.equal(a.beforeSend(ev('$pageview', { $pathname: '/parents', navigation_type: 'replaceState' })), null)
  assert.equal(a.beforeSend(null), null)
})

test('layoutAt: only once the page has said its layout; notePageLayout does nothing on the server', async () => {
  a = await load(200)
  assert.equal(a.layoutAt('/parents'), undefined)
  a.notePageLayout('parents', 'classic')
  assert.equal(a.layoutAt('/parents'), 'classic')
  assert.equal(a.layoutAt('/'), 'classic')
  assert.equal(a.layoutAt('/teachers'), undefined)
  a.notePageLayout('parents', 'gamesFirst')
  assert.equal(a.layoutAt('/parents'), 'games_first')
  // On the server (no window), nothing is kept.
  const saved = (globalThis as { window?: unknown }).window
  delete (globalThis as { window?: unknown }).window
  a.notePageLayout('teachers', 'gamesFirst')
  ;(globalThis as { window?: unknown }).window = saved
  assert.equal(a.layoutAt('/teachers'), undefined)
})

test('steps as one line (round 29): nudge_shown is PostHog only and not engaging; events carry layout steps_line, never `steps`; a save from the nudge engages', () => {
  a.notePageLayout('parents', 'stepsLine')
  a.startAnalytics('debug')
  a.track('nudge_shown', a.nudgeShown(game, 'parents'))
  a.track('saved_list_link_copied', { count: 2, method: 'share', from: 'bar' })
  assert.deepEqual(heads(), ['[analytics debug] nudge_shown', '[analytics debug] saved_list_link_copied'])
  assert.deepEqual(lines[0].props, { persona: 'parent', game: 'All Ten', layout: 'steps_line', site_version: 'next' })
  assert.deepEqual(lines[1].props, { count: 2, method: 'share', from: 'bar', layout: 'steps_line', site_version: 'next' })
  a.track('game_saved', a.gameSaved(game, { audience: 'parents', surface: 'library' }, 'nudge'))
  assert.equal(lines[2].props?.from, 'nudge')
  const engaged = lines.find((l) => l.head.includes('parent_engaged'))
  assert.deepEqual(engaged?.props, { action: 'game_saved', persona: 'parent', layout: 'steps_line', content_name: 'All Ten', site_version: 'next' })
})

test('search in the middle (round 28): events carry layout search_first, never `steps`', () => {
  a.notePageLayout('parents', 'searchFirst')
  a.startAnalytics('debug')
  a.track('filter_applied', { page: 'parents', group: 'Age', value: 'Ages 4-5', selected: true, results_count: 3 })
  a.track('game_saved', a.gameSaved(game, { audience: 'parents', surface: 'library' }, 'nudge'))
  assert.deepEqual(lines[0].props, { page: 'parents', group: 'Age', value: 'Ages 4-5', selected: true, results_count: 3, layout: 'search_first', site_version: 'next' })
  const engaged = lines.find((l) => l.head.includes('parent_engaged'))
  assert.deepEqual(engaged?.props, { action: 'game_saved', persona: 'parent', layout: 'search_first', content_name: 'All Ten', site_version: 'next' })
})

test('steps on in games first (round 27): `steps: true` beside `layout` on every event of that page, and nowhere else', () => {
  a.notePageLayout('parents', 'gamesFirst', true)
  a.notePageLayout('teachers', 'gamesFirst')
  a.startAnalytics('debug')
  act.open('parents')
  go('/teachers')
  a.track('moment_opened', { moment: 'Early finishers', position: 2 })
  go('/privacy')
  a.track('persona_selected', { persona: 'parent' })
  const ph = lines.filter((l) => l.head.startsWith('[analytics debug]')).map((l) => [l.head.split(' ')[2], l.props!.layout, l.props!.steps, 'steps' in l.props!])
  assert.deepEqual(ph, [
    ['card_clicked', 'games_first', true, true],
    ['parent_engaged', 'games_first', true, true],
    ['moment_opened', 'games_first', undefined, false],
    ['persona_selected', undefined, undefined, false],
  ])
  // Not in what Google and Meta get.
  assert.ok(lines.filter((l) => !l.head.startsWith('[analytics debug]')).every((l) => !('steps' in (l.props || {}))))
  const ev = (event: string, properties: Record<string, unknown>) => a.beforeSend({ event, properties })!.properties
  assert.equal(ev('$pageview', { $pathname: '/' }).steps, true)
  assert.equal(ev('parent_engaged', { $pathname: '/parents', layout: 'games_first' }).steps, true)
  assert.equal('steps' in ev('$pageview', { $pathname: '/teachers' }), false)
  assert.equal('steps' in ev('$pageview', { $pathname: '/ideas' }), false)
  // The page says it again without the steps.
  a.notePageLayout('parents', 'gamesFirst')
  assert.equal('steps' in ev('$pageview', { $pathname: '/parents' }), false)
})
