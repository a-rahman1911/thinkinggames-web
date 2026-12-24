// Page layout (round 23): Studio's value, the `layout` events carry, which page an address is, and where the
// Thinking Challenge card goes in the Parents list.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CHALLENGE_AFTER, PAGE_LAYOUTS, challengeSlot, layoutProp, pageAudience, pageLayout, showsNudge, showsSteps, usesHeaderTexts, usesMomentsTop, usesSearchTexts, usesStepTexts } from './page-layout.ts'
import { engagedEvent, engagedOnce, engagedValue, parseEngaged } from './analytics.ts'

test('pageLayout: empty, unset or anything Studio does not offer is classic', () => {
  assert.equal(pageLayout('gamesFirst'), 'gamesFirst')
  for (const l of ['stepsLine', 'stepsHeader', 'searchFirst'] as const) assert.equal(pageLayout(l), l)
  for (const v of [undefined, null, '', 'classic', 'games_first', 'GamesFirst', ' gamesFirst', 'steps_line', 'StepsLine', 'Quiet', 'quiet ', 'quietLine', 'search_first', 'SearchFirst', 1, true]) assert.equal(pageLayout(v), 'classic', String(v))
})

test('round 29: a stored `quiet` (removed) falls back to classic everywhere', () => {
  const page = { layout: 'quiet', showSteps: true, showNudge: true }
  assert.equal(pageLayout('quiet'), 'classic')
  assert.equal(layoutProp(pageLayout('quiet')), 'classic')
  assert.deepEqual([showsSteps(page), showsNudge(page), usesSearchTexts(page), usesStepTexts(page), usesMomentsTop(page), usesHeaderTexts(page)], [false, false, false, false, false, false])
})

test('the five options as Studio lists them', () => {
  assert.deepEqual(PAGE_LAYOUTS, [
    { value: 'stepsLine', title: 'Steps as one line' },
    { value: 'stepsHeader', title: 'Steps are the header' },
    { value: 'searchFirst', title: 'Search in the middle' },
    { value: 'gamesFirst', title: 'Games first (old, to be removed)' },
    { value: 'classic', title: 'Challenge band above the games' },
  ])
})

test('layoutProp: what events carry', () => {
  assert.deepEqual(
    PAGE_LAYOUTS.map((l) => layoutProp(l.value)),
    ['steps_line', 'steps_header', 'search_first', 'games_first', 'classic'],
  )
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
  for (const layout of ['classic', 'stepsLine', 'stepsHeader', 'searchFirst', undefined, null, '']) {
    assert.equal(showsSteps({ layout, showSteps: true }), false, String(layout))
    assert.equal(showsNudge({ layout, showNudge: true }), false, String(layout))
  }
  for (const page of [null, undefined]) assert.deepEqual([showsSteps(page), showsNudge(page), usesStepTexts(page)], [false, false, false])
})

test('which text fields Studio shows, per layout', () => {
  const shown = (page: object) => [usesSearchTexts(page), usesStepTexts(page), usesMomentsTop(page), usesHeaderTexts(page)]
  // The switches of games first change nothing in the other layouts.
  for (const showSteps of [undefined, false, true]) {
    assert.deepEqual(shown({ layout: 'stepsLine', showSteps }), [false, true, true, false])
    assert.deepEqual(shown({ layout: 'stepsHeader', showSteps }), [false, false, false, true])
    assert.deepEqual(shown({ layout: 'searchFirst', showSteps }), [true, true, false, false])
    assert.deepEqual(shown({ layout: 'gamesFirst', showSteps }), [false, showSteps === true, false, false])
    for (const layout of ['classic', undefined, 'SearchFirst']) assert.deepEqual(shown({ layout, showSteps }), [false, false, false, false])
  }
  assert.equal(usesStepTexts({ layout: 'gamesFirst', showNudge: true }), false)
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
