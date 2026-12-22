import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  CONSENT_COOKIE,
  NO_CONSENT,
  GAMES_OPENED_KEY,
  OUTBOUND_EVENTS,
  SECOND_GAME_EVENT,
  TRACKING_DEFAULTS,
  bannerSetup,
  cardClicked,
  clean,
  consentCookie,
  consentState,
  cookieValue,
  debugFlag,
  gameSaved,
  gamesOpenedValue,
  isProductionHost,
  isTracking,
  nudgeShown,
  parseGamesOpened,
  personaFromCookies,
  searchQuery,
  secondGame,
  secondGameOpened,
  superProps,
  toPersona,
  track,
  trackGameOpened,
  trackingTexts,
  whenTracking,
  type GamesOpened,
} from './analytics.ts'

const PROD = 'thinkinggames.com'

// ---- track() without consent ----

test('track: does nothing until tracking has been started', () => {
  // This runs in Node, where there is no document, window or PostHog: any attempt to touch them would throw.
  assert.equal(isTracking(), false)
  assert.doesNotThrow(() => track('card_clicked', { program: 'PBS KIDS' }))
  assert.doesNotThrow(() => track('welcome_popup_shown'))
  assert.doesNotThrow(() => trackGameOpened({ game_id: 'game-a' }))
  assert.equal(isTracking(), false)
})

test('whenTracking: the callback is not run while tracking is off', () => {
  let runs = 0
  const stop = whenTracking(() => runs++)
  assert.equal(runs, 0)
  stop()
})

// ---- consent state ----

test('consentState: switch off means off, whatever else is true', () => {
  for (const host of [PROD, 'www.thinkinggames.com', 'localhost'])
    assert.deepEqual(consentState({ enabled: false, host, cookies: 'tg_consent=accepted', debug: true }), NO_CONSENT)
})

test('consentState: on the production domain, no choice yet shows the banner and captures nothing', () => {
  for (const host of [PROD, 'www.thinkinggames.com', 'WWW.ThinkingGames.com'])
    assert.deepEqual(consentState({ enabled: true, host, cookies: '' }), { mode: 'live', askFirst: true, gpc: false, choice: null, banner: true, capture: false })
})

test('consentState: accepted captures, declined does not, and neither shows the banner', () => {
  assert.deepEqual(consentState({ enabled: true, host: PROD, cookies: 'tg_audience=teachers; tg_consent=accepted' }), {
    mode: 'live',
    askFirst: true,
    gpc: false,
    choice: 'accepted',
    banner: false,
    capture: true,
  })
  assert.deepEqual(consentState({ enabled: true, host: PROD, cookies: 'tg_consent=declined' }), {
    mode: 'live',
    askFirst: true,
    gpc: false,
    choice: 'declined',
    banner: false,
    capture: false,
  })
})

test('consentState: a cookie with any other value is no choice', () => {
  for (const cookies of ['tg_consent=yes', 'tg_consent=', 'tg_consent=ACCEPTED', 'xtg_consent=accepted', 'tg_consent_old=accepted'])
    assert.equal(consentState({ enabled: true, host: PROD, cookies }).choice, null, cookies)
})

test('consentState: Global Privacy Control counts as declined, with no banner, even after an earlier accept', () => {
  for (const cookies of ['', 'tg_consent=accepted', 'tg_consent=declined']) {
    const c = consentState({ enabled: true, host: PROD, gpc: true, cookies })
    assert.equal(c.gpc, true)
    assert.equal(c.banner, false)
    assert.equal(c.capture, false)
  }
  // Only the browser's own `true` counts.
  for (const gpc of [undefined, null, false, 'true', 1, '1'])
    assert.equal(consentState({ enabled: true, host: PROD, gpc, cookies: 'tg_consent=accepted' }).capture, true)
})

test('consentState: off on every host but the production domain', () => {
  for (const host of ['thinkinggames-web.vercel.app', 'thinkinggames-web-git-x.vercel.app', 'localhost', '127.0.0.1', 'staging.thinkinggames.com', 'thinkinggames.com.evil.example', 'notthinkinggames.com', ''])
    assert.deepEqual(consentState({ enabled: true, host, cookies: 'tg_consent=accepted' }), NO_CONSENT, host)
})

test('consentState: the review switch works off production, and is ignored on production', () => {
  assert.deepEqual(consentState({ enabled: true, host: 'thinkinggames-web.vercel.app', cookies: '', debug: true }), {
    mode: 'debug',
    askFirst: true,
    gpc: false,
    choice: null,
    banner: true,
    capture: false,
  })
  assert.equal(consentState({ enabled: true, host: 'localhost', cookies: 'tg_consent=accepted', debug: true }).capture, true)
  assert.equal(consentState({ enabled: true, host: PROD, cookies: '', debug: true }).mode, 'live')
})

// ---- Round 22: "Ask with a cookie banner first" ----

// The four states a visitor can be in, as the browser shows them.
const STATES = {
  'no choice': { cookies: 'tg_audience=parents', gpc: false },
  accepted: { cookies: 'tg_consent=accepted', gpc: false },
  declined: { cookies: 'tg_consent=declined', gpc: false },
  'Global Privacy Control': { cookies: 'tg_consent=accepted', gpc: true },
} as const

test('consentState: all eight combinations of "Ask with a cookie banner first" and the visitor\'s state', () => {
  // [askFirst, state] → what the banner and tracking do
  const expected: [boolean, keyof typeof STATES, { choice: 'accepted' | 'declined' | null; banner: boolean; capture: boolean }][] = [
    // Asking on: exactly as before round 22.
    [true, 'no choice', { choice: null, banner: true, capture: false }],
    [true, 'accepted', { choice: 'accepted', banner: false, capture: true }],
    [true, 'declined', { choice: 'declined', banner: false, capture: false }],
    [true, 'Global Privacy Control', { choice: 'accepted', banner: false, capture: false }],
    // Asking off: tracking without the banner, unless declined or Global Privacy Control.
    [false, 'no choice', { choice: null, banner: false, capture: true }],
    [false, 'accepted', { choice: 'accepted', banner: false, capture: true }],
    [false, 'declined', { choice: 'declined', banner: false, capture: false }],
    [false, 'Global Privacy Control', { choice: 'accepted', banner: false, capture: false }],
  ]
  for (const [askFirst, state, want] of expected) {
    const { cookies, gpc } = STATES[state]
    for (const [host, debug, mode] of [
      [PROD, false, 'live'],
      ['thinkinggames-web.vercel.app', true, 'debug'],
    ] as const) {
      const c = consentState({ enabled: true, askFirst, host, gpc, cookies, debug })
      assert.deepEqual(c, { mode, askFirst, gpc, ...want }, `askFirst ${askFirst}, ${state}, ${mode}`)
    }
  }
})

test('consentState: "Ask with a cookie banner first" left out counts as on (every document before round 22)', () => {
  for (const { cookies, gpc } of Object.values(STATES))
    assert.deepEqual(consentState({ enabled: true, host: PROD, gpc, cookies }), consentState({ enabled: true, askFirst: true, host: PROD, gpc, cookies }))
})

test('consentState: with asking off, tracking stays off where the switch or the host says so', () => {
  assert.deepEqual(consentState({ enabled: false, askFirst: false, host: PROD, cookies: '' }), NO_CONSENT)
  assert.deepEqual(consentState({ enabled: true, askFirst: false, host: 'thinkinggames-web.vercel.app', cookies: '' }), NO_CONSENT)
  assert.deepEqual(consentState({ enabled: true, askFirst: false, host: 'localhost', cookies: '' }), NO_CONSENT)
})

test('bannerSetup: empty means asking first, the card, and no tally', () => {
  const shipped = { askFirst: true, style: 'card', count: false }
  for (const doc of [null, undefined, {}, { askFirst: null, bannerStyle: null, countBanner: null }]) assert.deepEqual(bannerSetup(doc), shipped)
  assert.deepEqual(bannerSetup({ askFirst: false, bannerStyle: 'bar', countBanner: true }), { askFirst: false, style: 'bar', count: true })
  assert.deepEqual(bannerSetup({ askFirst: true, bannerStyle: 'card', countBanner: false }), shipped)
  // Anything but the exact values is the shipped behaviour.
  for (const bannerStyle of ['Bar', 'banner', ' bar', ''] as const) assert.equal(bannerSetup({ bannerStyle }).style, 'card', bannerStyle)
})

test('isProductionHost', () => {
  assert.equal(isProductionHost('thinkinggames.com'), true)
  assert.equal(isProductionHost('www.thinkinggames.com'), true)
  assert.equal(isProductionHost('www.thinkinggames.com.'), true)
  assert.equal(isProductionHost('thinkinggames-web.vercel.app'), false)
  assert.equal(isProductionHost(undefined), false)
})

test('cookieValue: one cookie out of a document.cookie string', () => {
  assert.equal(cookieValue('a=1; tg_consent=accepted; b=2', CONSENT_COOKIE), 'accepted')
  assert.equal(cookieValue('tg_consent=declined', CONSENT_COOKIE), 'declined')
  assert.equal(cookieValue('a=1', CONSENT_COOKIE), null)
  assert.equal(cookieValue('', CONSENT_COOKIE), null)
  assert.equal(cookieValue(null, CONSENT_COOKIE), null)
})

test('consentCookie: 12 months, whole site, SameSite=Lax', () => {
  assert.equal(consentCookie('accepted'), 'tg_consent=accepted; Max-Age=31536000; Path=/; SameSite=Lax')
  assert.equal(consentCookie('declined'), 'tg_consent=declined; Max-Age=31536000; Path=/; SameSite=Lax')
})

test('debugFlag: the review switch in the address', () => {
  assert.equal(debugFlag('?analytics=debug'), 'debug')
  assert.equal(debugFlag('?list=a,b&analytics=debug-gpc'), 'debug-gpc')
  assert.equal(debugFlag('?analytics=off'), 'off')
  for (const s of ['', '?analytics=', '?analytics=1', '?debug=1', null, undefined]) assert.equal(debugFlag(s), null)
})

test('trackingTexts: the default wherever Studio has nothing', () => {
  assert.deepEqual(trackingTexts(null), TRACKING_DEFAULTS)
  assert.deepEqual(trackingTexts({ text: '  ', acceptLabel: null }), TRACKING_DEFAULTS)
  assert.deepEqual(trackingTexts({ text: 'Cookies?', acceptLabel: ' Yes ', declineLabel: 'No', gpcText: 'Off.' }), {
    text: 'Cookies?',
    acceptLabel: 'Yes',
    declineLabel: 'No',
    gpcText: 'Off.',
  })
})

// ---- what events carry ----

test('clean: a property with no value is left out; false and 0 are values', () => {
  assert.deepEqual(clean({ a: 'x', b: undefined, c: null, d: '', e: '  ', f: false, g: 0, h: NaN }), { a: 'x', f: false, g: 0 })
})

test('persona: teacher or parent, from the page or from the tg_audience cookie', () => {
  assert.equal(toPersona('teachers'), 'teacher')
  assert.equal(toPersona('parents'), 'parent')
  assert.equal(personaFromCookies('tg_audience=teachers'), 'teacher')
  assert.equal(personaFromCookies('x=1; tg_audience=parents'), 'parent')
  assert.equal(personaFromCookies('tg_audience=kids'), null)
  assert.equal(personaFromCookies(''), null)
})

test('superProps: site_version on every event, persona once the visitor has chosen', () => {
  assert.deepEqual(superProps(''), { site_version: 'next' })
  assert.deepEqual(superProps('tg_audience=teachers; tg_consent=accepted'), { site_version: 'next', persona: 'teacher' })
})

const game = { _id: 'game-down-the-tubes', name: 'Down the Tubes', url: 'https://pbskids.org/games/down-the-tubes', site: null }

test('cardClicked: in a Teachers moment', () => {
  assert.deepEqual(cardClicked(game, { audience: 'teachers', surface: 'moment', moment: 'Morning warm-up', position: 3 }), {
    program: 'PBS KIDS',
    game: 'Down the Tubes',
    game_id: 'game-down-the-tubes',
    persona: 'teacher',
    external_url: 'https://pbskids.org/games/down-the-tubes',
    surface: 'moment',
    moment: 'Morning warm-up',
    position: 3,
  })
})

test('cardClicked: in the Parents library and in an article; what does not apply is left out', () => {
  assert.deepEqual(cardClicked(game, { audience: 'parents', surface: 'library', position: 1 }), {
    program: 'PBS KIDS',
    game: 'Down the Tubes',
    game_id: 'game-down-the-tubes',
    persona: 'parent',
    external_url: 'https://pbskids.org/games/down-the-tubes',
    surface: 'library',
    position: 1,
  })
  const inArticle = cardClicked(game, { audience: 'parents', surface: 'article', article: 'rainy-day-games', position: 2 })
  assert.equal(inArticle.article, 'rainy-day-games')
  assert.equal('moment' in inArticle, false)
})

test('cardClicked: program is the game\'s own site name when it has one, and is left out when none is known', () => {
  assert.equal(cardClicked({ ...game, site: 'PBS KIDS Games' }, { audience: 'parents', surface: 'library' }).program, 'PBS KIDS Games')
  const unknown = cardClicked({ _id: 'g', name: 'G', url: 'https://example.org/g' }, { audience: 'parents', surface: 'saved_list', position: 1 })
  assert.equal('program' in unknown, false)
  assert.equal(unknown.surface, 'saved_list')
})

test('gameSaved', () => {
  assert.deepEqual(gameSaved(game, { audience: 'teachers', surface: 'search', position: 4 }), {
    game: 'Down the Tubes',
    game_id: 'game-down-the-tubes',
    program: 'PBS KIDS',
    persona: 'teacher',
    surface: 'search',
  })
})

test('gameSaved from the nudge (round 26): `from` is there only then, and nothing else changes', () => {
  const where = { audience: 'parents', surface: 'library', position: 1 } as const
  assert.deepEqual(gameSaved(game, where, 'nudge'), { ...gameSaved(game, where), from: 'nudge' })
  assert.equal('from' in gameSaved(game, where), false)
})

test('nudgeShown (round 26): the persona and the game, nothing else', () => {
  assert.deepEqual(nudgeShown(game, 'parents'), { persona: 'parent', game: 'Down the Tubes' })
  assert.deepEqual(nudgeShown(game, 'teachers'), { persona: 'teacher', game: 'Down the Tubes' })
})

test('searchQuery: trimmed, lower case, 60 characters at most, and nothing under 2 characters', () => {
  assert.equal(searchQuery('  Sum Blocks '), 'sum blocks')
  assert.equal(searchQuery('ab'), 'ab')
  for (const q of ['', ' ', 'a', ' a ', null, undefined]) assert.equal(searchQuery(q), null)
  assert.equal(searchQuery('x'.repeat(80))!.length, 60)
  // A cut that lands after a space leaves no trailing space.
  assert.equal(searchQuery('a'.repeat(59) + ' b'), 'a'.repeat(59))
})

test('outbound events use the beacon transport (second_game_opened and the engaged events are sent by the same click)', () => {
  assert.deepEqual([...OUTBOUND_EVENTS].sort(), [
    'brand_clicked',
    'card_clicked',
    'challenge_clicked',
    'parent_engaged',
    'second_game_opened',
    'teacher_engaged',
  ])
})

// ---- second_game_opened (round 20) ----

/** Opens each game in turn, as the rule and the browser's memory would: which ones send the event, and what is remembered at the end. */
function openInTurn(ids: string[], start: GamesOpened | null = null) {
  let remembered = start
  const sentOn: string[] = []
  for (const id of ids) {
    const { send, next } = secondGame(remembered, id)
    if (send) sentOn.push(id)
    if (next) remembered = next
  }
  return { sentOn, remembered }
}

test('secondGame: the first game is remembered and sends nothing', () => {
  assert.deepEqual(secondGame(null, 'game-a'), { send: false, next: { first: 'game-a' } })
})

test('secondGame: the same game again is still one game', () => {
  assert.deepEqual(secondGame({ first: 'game-a' }, 'game-a'), { send: false, next: null })
})

test('secondGame: a different game sends the event, and then only that it was sent is remembered', () => {
  assert.deepEqual(secondGame({ first: 'game-a' }, 'game-b'), { send: true, next: { sent: true } })
})

test('secondGame: after it was sent, no game sends it again', () => {
  for (const id of ['game-a', 'game-b', 'game-c']) assert.deepEqual(secondGame({ sent: true }, id), { send: false, next: null })
})

test('secondGame: a game with no id counts for nothing', () => {
  assert.deepEqual(secondGame(null, ''), { send: false, next: null })
  assert.deepEqual(secondGame({ first: 'game-a' }, ''), { send: false, next: null })
})

test('secondGame: A, A, B, C, A sends once, on B', () => {
  assert.deepEqual(openInTurn(['game-a', 'game-a', 'game-b', 'game-c', 'game-a']), { sentOn: ['game-b'], remembered: { sent: true } })
  assert.deepEqual(openInTurn(['game-a', 'game-a', 'game-a']), { sentOn: [], remembered: { first: 'game-a' } })
  // Across visits: what was remembered on an earlier visit is where the next one starts.
  assert.deepEqual(openInTurn(['game-b'], { first: 'game-a' }).sentOn, ['game-b'])
  assert.deepEqual(openInTurn(['game-c', 'game-d'], { sent: true }).sentOn, [])
})

test('parseGamesOpened: reads back what is stored, and anything else as nothing', () => {
  for (const v of [{ first: 'game-a' }, { sent: true }] as GamesOpened[]) assert.deepEqual(parseGamesOpened(gamesOpenedValue(v)), v)
  assert.equal(gamesOpenedValue({ first: 'game-a' }), '{"first":"game-a"}')
  assert.equal(gamesOpenedValue({ sent: true }), '{"sent":true}')
  for (const raw of [null, undefined, '', 'game-a', '{', 'null', '[]', '1', '{"first":""}', '{"first":3}', '{"sent":"true"}', '{"sent":false}', '{}'])
    assert.equal(parseGamesOpened(raw), null, String(raw))
  // Only what the rule needs is kept.
  assert.deepEqual(parseGamesOpened('{"first":"game-a","extra":1}'), { first: 'game-a' })
})

test('secondGameOpened: game, game_id, program, persona and surface of the second game, as card_clicked built them', () => {
  const card = cardClicked(game, { audience: 'teachers', surface: 'moment', moment: 'Morning warm-up', position: 3 })
  assert.deepEqual(secondGameOpened(card), {
    game: 'Down the Tubes',
    game_id: 'game-down-the-tubes',
    program: 'PBS KIDS',
    persona: 'teacher',
    surface: 'moment',
  })
  // A program that card_clicked left out (no site name known) is left out here too.
  const unknown = cardClicked({ _id: 'g', name: 'G', url: 'https://example.org/g' }, { audience: 'parents', surface: 'saved_list', position: 1 })
  assert.deepEqual(secondGameOpened(unknown), { game: 'G', game_id: 'g', persona: 'parent', surface: 'saved_list' })
})

test('second_game_opened: the name the PostHog survey triggers on, and where its memory is kept', () => {
  assert.equal(SECOND_GAME_EVENT, 'second_game_opened')
  assert.equal(GAMES_OPENED_KEY, 'tg_games_opened')
})
