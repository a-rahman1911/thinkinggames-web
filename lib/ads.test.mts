// Advertising tags (round 21): the IDs' shapes and what each site event sends to Google and Meta. Pure functions only;
// the tags in a stand-in browser are in lib/ads-browser.test.mts.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { AD_ID_FIELDS, AD_ID_SHAPES, TEST_AD_IDS, adIds, hasAdTags, isAdIdValue, type AdIds } from './ad-ids.ts'
import {
  ENGAGED,
  GOOGLE_DENIED,
  GOOGLE_GRANTED,
  META_SCRIPT,
  adCalls,
  engagedCalls,
  gameOpenedCalls,
  googleScript,
  googleStartCalls,
  isAdStorageName,
  isNewPage,
  metaStartCalls,
} from './ads.ts'
import { cardClicked, engagedEvent } from './analytics.ts'

const ALL: Required<AdIds> = {
  googleTagId: 'GTM-M3DNQW3T',
  googleParentConversion: 'AW-18368889206/ParentLabel',
  googleTeacherConversion: 'AW-18368889206/Teacher_Label-1',
  googleParentEngaged: 'AW-18368889206/EngagedParent1',
  googleTeacherEngaged: 'AW-18368889206/Engaged_Teacher-2',
  metaPixelId: '1599321374478691',
}
const pbs = { _id: 'game-down-the-tubes', name: 'Down the Tubes', url: 'https://pbskids.org/games/down-the-tubes', site: null }
const parentCard = cardClicked(pbs, { audience: 'parents', surface: 'library', position: 3 })
const teacherCard = cardClicked(pbs, { audience: 'teachers', surface: 'moment', moment: 'Early finishers', position: 1 })

// ---- IDs ----

test('ID shapes: the values the owner has, and the four kinds of Google tag ID', () => {
  for (const id of ['GTM-M3DNQW3T', 'GT-ABC123', 'AW-18368889206', 'G-9Z8Y7X6W5V']) assert.ok(isAdIdValue('googleTagId', id), id)
  assert.ok(isAdIdValue('googleParentConversion', 'AW-18368889206/AbC_d-9'))
  assert.ok(isAdIdValue('googleTeacherConversion', 'AW-1/x'))
  assert.ok(isAdIdValue('metaPixelId', '1599321374478691'))
})

test('ID shapes: typing mistakes are caught', () => {
  const wrong: [keyof AdIds, string][] = [
    ['googleTagId', 'gtm-m3dnqw3t'],
    ['googleTagId', 'GTM M3DNQW3T'],
    ['googleTagId', 'M3DNQW3T'],
    ['googleTagId', 'UA-12345-1'],
    ['googleTagId', '<script>'],
    ['googleParentConversion', 'AW-18368889206'],
    ['googleParentConversion', '18368889206/Label'],
    ['googleParentConversion', 'AW-18368889206/'],
    ['googleTeacherConversion', 'AW-18368889206/Label extra'],
    ['googleTeacherConversion', 'GTM-M3DNQW3T'],
    ['metaPixelId', '15993213744786a1'],
    ['metaPixelId', '1599 3213 7447 8691'],
    ['metaPixelId', 'fbq-1599321374478691'],
  ]
  for (const [field, v] of wrong) assert.equal(isAdIdValue(field, v), false, `${field}: ${v}`)
})

test('round 23: the two engaged conversions have the shape of the game-opened ones ("send to": AW-, digits, /, label)', () => {
  for (const field of ['googleParentEngaged', 'googleTeacherEngaged'] as const) {
    assert.ok(AD_ID_FIELDS.includes(field), field)
    assert.equal(String(AD_ID_SHAPES[field]), String(AD_ID_SHAPES.googleParentConversion))
    for (const ok of ['AW-18368889206/AbC_d-9', 'AW-1/x', ' AW-18368889206/Label ', '', '   ', null, undefined]) assert.ok(isAdIdValue(field, ok), `${field} ${ok}`)
    for (const bad of [
      'AW-18368889206',
      'AW-18368889206/',
      'aw-18368889206/Label',
      'AW-1836A/Label',
      'GTM-M3DNQW3T',
      '1599321374478691',
      'AW-18368889206/Label with space',
      'AW-18368889206/Label/more',
      'send_to: AW-18368889206/Label',
    ])
      assert.equal(isAdIdValue(field, bad), false, `${field} ${bad}`)
  }
  // The site reads them like the others: trimmed, and a wrong one is off.
  assert.deepEqual(adIds({ googleParentEngaged: ' AW-1/Parent ', googleTeacherEngaged: 'AW-1' }), { googleParentEngaged: 'AW-1/Parent' })
  assert.equal(TEST_AD_IDS.googleParentEngaged, 'AW-000000000/TestParentEngaged')
  assert.equal(TEST_AD_IDS.googleTeacherEngaged, 'AW-000000000/TestTeacherEngaged')
})

test('ID shapes: empty is allowed (it means off), and spaces around a value are ignored', () => {
  for (const field of AD_ID_FIELDS) for (const v of [undefined, null, '', '   ']) assert.ok(isAdIdValue(field, v))
  assert.ok(isAdIdValue('metaPixelId', ' 1599321374478691 '))
})

test('adIds: trimmed, and only values with their shape; empty or wrong means off', () => {
  assert.deepEqual(adIds(null), {})
  assert.deepEqual(adIds({}), {})
  assert.deepEqual(adIds({ googleTagId: ' GTM-M3DNQW3T ', metaPixelId: '1599321374478691' }), { googleTagId: 'GTM-M3DNQW3T', metaPixelId: '1599321374478691' })
  assert.deepEqual(adIds({ googleTagId: '', googleParentConversion: 'AW-1', metaPixelId: 'abc', googleTeacherConversion: null }), {})
  assert.deepEqual(adIds(ALL), ALL)
  assert.equal(hasAdTags({}), false)
  assert.equal(hasAdTags({ googleParentConversion: ALL.googleParentConversion }), false)
  assert.equal(hasAdTags({ metaPixelId: ALL.metaPixelId }), true)
})

test('the review mode test IDs have the right shapes and are not the real ones', () => {
  for (const field of AD_ID_FIELDS) {
    assert.ok(AD_ID_SHAPES[field].test(TEST_AD_IDS[field]), field)
    assert.notEqual(TEST_AD_IDS[field], ALL[field])
  }
})

// ---- What a game opened sends ----

test('a parent opens a game: ViewContent and GameOpenedParent to Meta; game_opened_parent and the conversion to Google', () => {
  const props = { content_name: 'Down the Tubes', content_category: 'PBS KIDS', persona: 'parent' }
  assert.deepEqual(gameOpenedCalls(parentCard, ALL), [
    { platform: 'meta', args: ['track', 'ViewContent', props] },
    { platform: 'meta', args: ['trackCustom', 'GameOpenedParent', props] },
    { platform: 'google', args: ['event', 'game_opened_parent', props] },
    { platform: 'google', args: ['event', 'conversion', { send_to: 'AW-18368889206/ParentLabel', ...props }] },
  ])
})

test('a teacher opens a game: the teacher names, and the teacher conversion', () => {
  const props = { content_name: 'Down the Tubes', content_category: 'PBS KIDS', persona: 'teacher' }
  assert.deepEqual(gameOpenedCalls(teacherCard, ALL), [
    { platform: 'meta', args: ['track', 'ViewContent', props] },
    { platform: 'meta', args: ['trackCustom', 'GameOpenedTeacher', props] },
    { platform: 'google', args: ['event', 'game_opened_teacher', props] },
    { platform: 'google', args: ['event', 'conversion', { send_to: 'AW-18368889206/Teacher_Label-1', ...props }] },
  ])
})

test('every surface sends the same calls: the persona is the page audience, not the surface', () => {
  for (const surface of ['library', 'moment', 'search', 'saved_list', 'article'] as const) {
    const names = gameOpenedCalls(cardClicked(pbs, { audience: 'parents', surface }), ALL).map((c) => c.args[1])
    assert.deepEqual(names, ['ViewContent', 'GameOpenedParent', 'game_opened_parent', 'conversion'], surface)
  }
})

test('no value or currency, and nothing but the three properties (and send_to on the conversion)', () => {
  for (const call of gameOpenedCalls(parentCard, ALL)) {
    const props = call.args[2] as Record<string, unknown>
    const allowed = call.args[1] === 'conversion' ? ['send_to', 'content_name', 'content_category', 'persona'] : ['content_name', 'content_category', 'persona']
    assert.deepEqual(Object.keys(props).sort(), allowed.sort())
    assert.equal('value' in props || 'currency' in props, false)
  }
})

test('an empty conversion value: the event is sent, the conversion is not', () => {
  const calls = gameOpenedCalls(parentCard, { ...ALL, googleParentConversion: undefined })
  assert.deepEqual(
    calls.map((c) => c.args[1]),
    ['ViewContent', 'GameOpenedParent', 'game_opened_parent'],
  )
  // The other persona's conversion is never used.
  assert.equal(JSON.stringify(gameOpenedCalls(teacherCard, { ...ALL, googleTeacherConversion: undefined })).includes('ParentLabel'), false)
})

test('an empty tag ID: that platform gets nothing, even with a conversion value set', () => {
  assert.deepEqual(
    gameOpenedCalls(parentCard, { ...ALL, googleTagId: undefined }).map((c) => c.platform),
    ['meta', 'meta'],
  )
  assert.deepEqual(
    gameOpenedCalls(parentCard, { ...ALL, metaPixelId: undefined }).map((c) => c.platform),
    ['google', 'google'],
  )
  assert.deepEqual(gameOpenedCalls(parentCard, {}), [])
})

test('a game with no site name: content_category is left out, not sent empty', () => {
  const card = cardClicked({ _id: 'g', name: 'Mystery', url: 'notaurl', site: null }, { audience: 'parents', surface: 'library' })
  const [view] = gameOpenedCalls(card, ALL)
  assert.deepEqual(view.args[2], { content_name: 'Mystery', persona: 'parent' })
})

test('no persona, or another one: nothing is sent', () => {
  assert.deepEqual(gameOpenedCalls({ game: 'X', program: 'Y' }, ALL), [])
  assert.deepEqual(gameOpenedCalls({ game: 'X', persona: 'student' }, ALL), [])
})

test('adCalls: only card_clicked goes to Google and Meta; every other event stays in PostHog', () => {
  assert.equal(adCalls('card_clicked', parentCard, ALL).length, 4)
  const others = [
    'second_game_opened',
    'persona_selected',
    'challenge_clicked',
    'welcome_popup_shown',
    'welcome_popup_dismissed',
    'filter_applied',
    'search_performed',
    'moment_opened',
    'game_saved',
    'saved_list_opened',
    'saved_list_link_copied',
    'saved_list_shared_opened',
    'nudge_shown',
    'brand_clicked',
    'article_link_copied',
  ]
  for (const name of others) assert.deepEqual(adCalls(name, parentCard, ALL), [], name)
})

// ---- What an engaged event sends (round 23) ----

const parentEngaged = engagedEvent('card_clicked', parentCard, 'games_first')!.props
const teacherEngaged = engagedEvent('challenge_clicked', { band: 'Grades 3-5', persona: 'teacher', surface: 'moments' }, 'classic')!.props

test('a parent engaged: EngagedParent to Meta; engaged_parent and the parent engaged conversion to Google', () => {
  const p = { action: 'game_opened', persona: 'parent', layout: 'games_first', content_name: 'Down the Tubes' }
  assert.deepEqual(adCalls('parent_engaged', parentEngaged, ALL), [
    { platform: 'meta', args: ['trackCustom', 'EngagedParent', p] },
    { platform: 'google', args: ['event', 'engaged_parent', p] },
    { platform: 'google', args: ['event', 'conversion', { send_to: 'AW-18368889206/EngagedParent1', ...p }] },
  ])
})

test('a teacher engaged: EngagedTeacher to Meta; engaged_teacher and the teacher engaged conversion to Google', () => {
  const p = { action: 'challenge_clicked', persona: 'teacher', layout: 'classic', content_name: 'Grades 3-5' }
  assert.deepEqual(adCalls('teacher_engaged', teacherEngaged, ALL), [
    { platform: 'meta', args: ['trackCustom', 'EngagedTeacher', p] },
    { platform: 'google', args: ['event', 'engaged_teacher', p] },
    { platform: 'google', args: ['event', 'conversion', { send_to: 'AW-18368889206/Engaged_Teacher-2', ...p }] },
  ])
})

test('engaged without the Studio values: the Google tag event is sent with no conversion; the game-opened conversions are never used', () => {
  const ids = { ...ALL, googleParentEngaged: undefined, googleTeacherEngaged: undefined }
  for (const [name, props] of [
    ['parent_engaged', parentEngaged],
    ['teacher_engaged', teacherEngaged],
  ] as const) {
    const calls = adCalls(name, props, ids)
    assert.deepEqual(
      calls.map((c) => [c.platform, c.args[0], c.args[1]]),
      [
        ['meta', 'trackCustom', name === 'parent_engaged' ? 'EngagedParent' : 'EngagedTeacher'],
        ['google', 'event', name === 'parent_engaged' ? 'engaged_parent' : 'engaged_teacher'],
      ],
    )
    assert.ok(!JSON.stringify(calls).includes('send_to'), name)
  }
  // The other persona's conversion is not used either.
  const onlyTeacher = adCalls('parent_engaged', parentEngaged, { ...ALL, googleParentEngaged: undefined })
  assert.ok(!JSON.stringify(onlyTeacher).includes(ALL.googleTeacherEngaged))
})

test('engaged: only action, persona, layout and content_name (and send_to on the conversion); empty ones left out', () => {
  const extra = { ...parentEngaged, game_id: 'game-x', external_url: 'https://example.com', surface: 'library', position: 3 }
  for (const c of adCalls('parent_engaged', extra, ALL)) {
    const props = c.args[c.args.length - 1] as Record<string, unknown>
    const keys = Object.keys(props).filter((k) => k !== 'send_to').sort()
    assert.deepEqual(keys, ['action', 'content_name', 'layout', 'persona'])
  }
  const bare = adCalls('teacher_engaged', { action: 'brand_clicked', persona: 'teacher', content_name: '' }, ALL)
  assert.deepEqual(bare[0].args, ['trackCustom', 'EngagedTeacher', { action: 'brand_clicked', persona: 'teacher' }])
})

test('engaged: the persona is the event\'s; an empty tag ID gets nothing on that platform', () => {
  // The name says the persona: a stray persona property does not change it.
  assert.equal((engagedCalls('teacher', { ...parentEngaged }, ALL)[0].args[2] as { persona: string }).persona, 'teacher')
  assert.deepEqual(
    adCalls('parent_engaged', parentEngaged, { ...ALL, metaPixelId: undefined }).map((c) => c.platform),
    ['google', 'google'],
  )
  assert.deepEqual(
    adCalls('teacher_engaged', teacherEngaged, { ...ALL, googleTagId: undefined }).map((c) => c.platform),
    ['meta'],
  )
  assert.deepEqual(adCalls('parent_engaged', parentEngaged, {}), [])
  assert.deepEqual(Object.values(ENGAGED).map((e) => e.posthog), ['parent_engaged', 'teacher_engaged'])
})

// ---- Loading ----

test('googleScript: a GTM- ID as Google Ads gave it (gtm.js), the others with gtag.js', () => {
  assert.equal(googleScript('GTM-M3DNQW3T'), 'https://www.googletagmanager.com/gtm.js?id=GTM-M3DNQW3T')
  assert.equal(googleScript('AW-18368889206'), 'https://www.googletagmanager.com/gtag/js?id=AW-18368889206')
  assert.equal(googleScript('G-ABC'), 'https://www.googletagmanager.com/gtag/js?id=G-ABC')
  assert.equal(META_SCRIPT, 'https://connect.facebook.net/en_US/fbevents.js')
})

test('googleStartCalls: consent granted for all four before the tag runs, then js; config only for non-GTM IDs', () => {
  const now = new Date(0)
  assert.deepEqual(GOOGLE_GRANTED, { ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted', analytics_storage: 'granted' })
  assert.deepEqual(GOOGLE_DENIED, { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' })
  assert.deepEqual(googleStartCalls('GTM-M3DNQW3T', now), [
    ['consent', 'default', GOOGLE_GRANTED],
    ['js', now],
  ])
  assert.deepEqual(googleStartCalls('AW-1', now), [
    ['consent', 'default', GOOGLE_GRANTED],
    ['js', now],
    ['config', 'AW-1'],
  ])
})

test('metaStartCalls: automatic setup off, init with the ID alone (no advanced matching), then the page', () => {
  assert.deepEqual(metaStartCalls('1599321374478691'), [
    ['set', 'autoConfig', false, '1599321374478691'],
    ['init', '1599321374478691'],
    ['track', 'PageView'],
  ])
})

// ---- Pages and storage ----

test('isNewPage: a change of path is a new page; the same path, or the pop-up\'s / → /parents, is not', () => {
  assert.equal(isNewPage('/teachers', '/parents'), true)
  assert.equal(isNewPage('/parents', '/teachers'), true)
  assert.equal(isNewPage('/parents', '/ideas'), true)
  assert.equal(isNewPage('/', '/teachers'), true)
  assert.equal(isNewPage('/parents', '/'), true)
  assert.equal(isNewPage('/parents', '/parents'), false)
  assert.equal(isNewPage('/', '/parents'), false)
  assert.equal(isNewPage(null, '/parents'), true)
})

test('isAdStorageName: the Google tag\'s and the Pixel\'s names, not the site\'s or PostHog\'s', () => {
  for (const n of ['_fbp', '_fbc', '_fbleid', 'lastExternalReferrer', 'lastExternalReferrerTime', 'multiFbc', '_gcl_au', '_gcl_aw', '_gcl_ls', '_ga', '_ga_ABC123', '_gac_x'])
    assert.ok(isAdStorageName(n), n)
  for (const n of ['tg_consent', 'tg_audience', 'tg_games_opened', 'tg_saved', 'ph_phc_x_posthog', '__ph_opt_in_out_x', 'gameslist', '_x'])
    assert.equal(isAdStorageName(n), false, n)
})
