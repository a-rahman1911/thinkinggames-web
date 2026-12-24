// Page layout (round 23): Studio's value, the `layout` events carry, which page an address is, and where the
// Thinking Challenge card goes in the Parents list.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CHALLENGE_AFTER, PAGE_LAYOUTS, challengeSlot, layoutProp, pageAudience, pageLayout, showsNudge, showsSteps, usesQuietTexts, usesStepTexts } from './page-layout.ts'
import { engagedEvent, engagedOnce, engagedValue, parseEngaged } from './analytics.ts'

test('pageLayout: empty, unset or anything Studio does not offer is classic', () => {
  assert.equal(pageLayout('gamesFirst'), 'gamesFirst')
  assert.equal(pageLayout('quiet'), 'quiet')
  assert.equal(pageLayout('searchFirst'), 'searchFirst')
  for (const v of [undefined, null, '', 'classic', 'games_first', 'GamesFirst', ' gamesFirst', 'Quiet', 'quiet ', 'quietLine', 'search_first', 'SearchFirst', 1, true]) assert.equal(pageLayout(v), 'classic', String(v))
})

test('the four options as Studio lists them, classic first', () => {
  assert.deepEqual(PAGE_LAYOUTS, [
    { value: 'classic', title: 'Challenge band above the games (as now)' },
    { value: 'gamesFirst', title: 'Games first: the challenge inside the list' },
    { value: 'quiet', title: 'Quiet line: one-line top, steps, games straight away' },
    { value: 'searchFirst', title: 'Search in the middle: big search box, then large game pictures' },
  ])
})

test('layoutProp: what events carry', () => {
  assert.equal(layoutProp('classic'), 'classic')
  assert.equal(layoutProp('gamesFirst'), 'games_first')
  assert.equal(layoutProp('quiet'), 'quiet')
  assert.equal(layoutProp('searchFirst'), 'search_first')
  assert.equal(layoutProp(pageLayout(undefined)), 'classic')
})

test('round 27, the steps and the nudge in games first: off when empty or off, on when on, each on its own', () => {
  for (const off of [undefined, null, false, 'true', 1]) {
    assert.equal(showsSteps({ layout: 'gamesFirst', showSteps: off }), false, String(off))
    assert.equal(showsNudge({ layout: 'gamesFirst', showNudge: off }), false, String(off))
  }
  for (const [showSteps, showNudge] of [[true, false], [false, true], [true, true], [true, undefined], [undefined, true]]) {
    const page = { layout: 'gamesFirst', showSteps, showNudge }
    assert.equal(showsSteps(page), showSteps === true)
    assert.equal(showsNudge(page), showNudge === true)
  }
})

test('round 27: the switches do nothing in the other layouts, or without a page', () => {
  for (const layout of ['classic', 'quiet', 'searchFirst', undefined, null, '']) {
    assert.equal(showsSteps({ layout, showSteps: true }), false, String(layout))
    assert.equal(showsNudge({ layout, showNudge: true }), false, String(layout))
  }
  for (const page of [null, undefined]) assert.deepEqual([showsSteps(page), showsNudge(page), usesStepTexts(page)], [false, false, false])
})

test('round 27: Studio shows the step texts in quiet, and in games first with the steps on', () => {
  assert.equal(usesStepTexts({ layout: 'quiet' }), true)
  assert.equal(usesStepTexts({ layout: 'gamesFirst', showSteps: true }), true)
  assert.equal(usesStepTexts({ layout: 'gamesFirst', showNudge: true }), false)
  assert.equal(usesStepTexts({ layout: 'classic', showSteps: true }), false)
})

test('round 28: Studio shows all five quiet texts in quiet and search first, whatever the switches of games first say', () => {
  for (const layout of ['quiet', 'searchFirst'])
    for (const showSteps of [undefined, false, true]) assert.deepEqual([usesQuietTexts({ layout, showSteps }), usesStepTexts({ layout, showSteps })], [true, true], layout)
  for (const layout of ['classic', 'gamesFirst', undefined, 'SearchFirst']) assert.equal(usesQuietTexts({ layout, showSteps: true, showNudge: true }), false, String(layout))
})

test('pageAudience: / and /parents are the Parents page, /teachers the Teachers page; nothing else is either', () => {
  assert.equal(pageAudience('/'), 'parents')
  assert.equal(pageAudience('/parents'), 'parents')
  assert.equal(pageAudience('/parents/'), 'parents')
  assert.equal(pageAudience('/teachers'), 'teachers')
  assert.equal(pageAudience('/teachers/'), 'teachers')
  for (const p of ['/ideas', '/ideas/some-article', '/privacy', '/studio', '/parentsx', '/parents/x', '/nope', '', null, undefined])
    assert.equal(pageAudience(p), null, String(p))
})

test('challengeSlot: after the 6th game from 641px, after the 4th up to 640px', () => {
  assert.deepEqual(CHALLENGE_AFTER, { wide: 6, phone: 4 })
  assert.equal(challengeSlot(60, true, false), 6)
  assert.equal(challengeSlot(60, false, false), 4)
})

test('challengeSlot with filters: fewer games than its place puts it after the last; none hides it', () => {
  assert.equal(challengeSlot(6, true, false), 6)
  assert.equal(challengeSlot(5, true, false), 5)
  assert.equal(challengeSlot(1, true, false), 1)
  assert.equal(challengeSlot(3, false, false), 3)
  assert.equal(challengeSlot(4, false, false), 4)
  assert.equal(challengeSlot(0, true, false), null)
  assert.equal(challengeSlot(0, false, false), null)
})

test('challengeSlot: not shown while a search text is entered, whatever matches', () => {
  for (const n of [0, 1, 6, 60]) for (const wide of [true, false]) assert.equal(challengeSlot(n, wide, true), null)
})

// ---- The engaged rule (round 23). The browser side is in lib/analytics-engaged.test.mts. ----

test('engagedEvent: each of the four actions, with its persona and content_name', () => {
  assert.deepEqual(engagedEvent('card_clicked', { game: 'All Ten', game_id: 'g1', persona: 'parent', surface: 'library' }, 'games_first'), {
    persona: 'parent',
    name: 'parent_engaged',
    props: { action: 'game_opened', persona: 'parent', layout: 'games_first', content_name: 'All Ten' },
  })
  assert.deepEqual(engagedEvent('game_saved', { game: 'All Ten', persona: 'teacher', surface: 'moment' }, 'classic'), {
    persona: 'teacher',
    name: 'teacher_engaged',
    props: { action: 'game_saved', persona: 'teacher', layout: 'classic', content_name: 'All Ten' },
  })
  // brand_clicked carries the page, not a persona.
  assert.deepEqual(engagedEvent('brand_clicked', { brand: 'PBS KIDS', page: 'teachers', external_url: 'https://pbskids.org' }, 'classic'), {
    persona: 'teacher',
    name: 'teacher_engaged',
    props: { action: 'brand_clicked', persona: 'teacher', layout: 'classic', content_name: 'PBS KIDS' },
  })
  assert.deepEqual(engagedEvent('challenge_clicked', { band: 'Ages 5-7', persona: 'parent', surface: 'list' }, 'games_first'), {
    persona: 'parent',
    name: 'parent_engaged',
    props: { action: 'challenge_clicked', persona: 'parent', layout: 'games_first', content_name: 'Ages 5-7' },
  })
})

test('engagedEvent: any other event, or an action with no persona, makes none', () => {
  for (const name of ['nudge_shown', 'filter_applied', 'search_performed', 'moment_opened', 'second_game_opened', 'parent_engaged', '$pageview', 'constructor', 'toString'])
    assert.equal(engagedEvent(name, { persona: 'parent', page: 'parents', game: 'X' }, 'classic'), null, name)
  assert.equal(engagedEvent('card_clicked', { game: 'X' }, 'classic'), null)
  assert.equal(engagedEvent('card_clicked', { game: 'X', persona: 'student' }, 'classic'), null)
  assert.equal(engagedEvent('brand_clicked', { brand: 'X', page: 'home' }, 'classic'), null)
  // No layout known: it is left out, not sent empty.
  assert.deepEqual(engagedEvent('card_clicked', { game: 'X', persona: 'parent' })!.props, { action: 'game_opened', persona: 'parent', content_name: 'X' })
})

test('engagedOnce: once per persona; the other persona still sends its own', () => {
  let sent = parseEngaged(null)
  const steps: [string, boolean][] = []
  for (const p of ['parent', 'parent', 'teacher', 'parent', 'teacher'] as const) {
    const r = engagedOnce(sent, p)
    steps.push([p, r.send])
    sent = r.next
  }
  assert.deepEqual(steps, [
    ['parent', true],
    ['parent', false],
    ['teacher', true],
    ['parent', false],
    ['teacher', false],
  ])
  assert.deepEqual(sent, ['parent', 'teacher'])
})

test('parseEngaged / engagedValue: reads back what is stored, and anything else as nothing', () => {
  assert.deepEqual(parseEngaged(engagedValue(['teacher'])), ['teacher'])
  assert.deepEqual(parseEngaged(engagedValue(['teacher', 'parent'])), ['parent', 'teacher'])
  assert.equal(engagedValue(['parent']), '["parent"]')
  for (const raw of [null, undefined, '', 'parent', '{}', '{"parent":true}', '[1,2]', 'not json', '["student"]']) assert.deepEqual(parseEngaged(raw), [], String(raw))
})
