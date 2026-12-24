// The texts of the layouts, the steps' ticks, the Teachers tabs and the nudge's rules.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  NEW_VISIT,
  HEADER_DEFAULTS,
  MOMENTS_DEFAULTS,
  SEARCH_DEFAULTS,
  STEP_DEFAULTS,
  TAB_FIT,
  cardKey,
  firstTab,
  headerTexts,
  momentsTexts,
  parseVisit,
  searchTexts,
  stepTexts,
  stepTicks,
  tabFit,
  tabForKey,
  visitBack,
  visitClosed,
  visitFiltered,
  visitLeft,
  visitOpened,
  visitPicked,
  visitValue,
  type Visit,
} from './quiet.ts'
import { SAVE_LABEL } from './saved.ts'

test('stepTexts: each layout has its own defaults; games first keeps round 27\'s', () => {
  const tap = 'Tap + My list on games you like'
  const send = 'Send the list to yourself'
  assert.deepEqual(STEP_DEFAULTS, {
    stepsLine: { parents: ['Filter by age or skill', tap, send], teachers: ['Open a moment', tap, send] },
    searchFirst: { parents: ['Find a game', tap, send], teachers: ['Pick a moment', tap, send] },
    gamesFirst: { parents: ['Find a game', 'Add it to your list', send], teachers: ['Pick a moment', 'Add to your list', send] },
  })
  assert.ok(tap.includes(SAVE_LABEL))
  for (const page of [null, undefined, {}, { quietStep1: ' ', quietStep2: null, quietStep3: '' }]) assert.deepEqual(stepTexts('stepsLine', 'parents', page), STEP_DEFAULTS.stepsLine.parents)
})

test('stepTexts: a step typed in Studio is used in all of the layouts, the others keep their defaults', () => {
  for (const layout of ['stepsLine', 'searchFirst', 'gamesFirst'] as const) {
    const d = STEP_DEFAULTS[layout].teachers
    assert.deepEqual(stepTexts(layout, 'teachers', { quietStep2: ' Keep it ' }), [d[0], 'Keep it', d[2]])
  }
})

test('the headlines: the defaults when Studio has nothing or only spaces', () => {
  assert.deepEqual(searchTexts('parents', null), { headline: 'Thinking games for your kid', highlight: 'kid' })
  assert.deepEqual(searchTexts('teachers', { quietHeadline: '  ' }), { headline: 'Thinking games for your class', highlight: 'class' })
  // The live document has a single space here (read 2026-12-24).
  assert.deepEqual(momentsTexts({ momentsHeading: ' ' }), { headline: "What's the moment?", highlight: 'moment?', subline: 'Free games for every part of the school day.' })
  assert.equal(headerTexts('parents', null).label, 'Every game is free')
  assert.equal(headerTexts('teachers', { stepsHeader: {} }).steps[0].title, 'Open a moment')
  for (const d of [...Object.values(HEADER_DEFAULTS)]) assert.ok(d.headline.includes(d.highlight))
  for (const d of Object.values(SEARCH_DEFAULTS)) assert.ok(d.quietHeadline.includes(d.quietHighlight))
  assert.ok(MOMENTS_DEFAULTS.momentsHeading.includes(MOMENTS_DEFAULTS.momentsHighlight))
})

test('a default highlight is only used with its default headline; a typed one always is', () => {
  assert.equal(searchTexts('parents', { quietHeadline: 'Games for kids' }).highlight, undefined)
  assert.equal(searchTexts('parents', { quietHeadline: 'Games your kid will like' }).highlight, undefined)
  assert.equal(searchTexts('parents', { quietHeadline: 'Games that think', quietHighlight: 'think' }).highlight, 'think')
  assert.equal(searchTexts('parents', { quietHighlight: 'games' }).highlight, 'games')
  assert.equal(searchTexts('parents', { quietHeadline: ' Thinking games for your kid ' }).highlight, 'kid')
  assert.equal(momentsTexts({ momentsHeading: 'Pick your moment?' }).highlight, undefined)
  assert.equal(headerTexts('parents', { stepsHeader: { headline: 'Three steps.' } }).highlight, undefined)
})

test('headerTexts: what Studio has wins, field by field', () => {
  const t = headerTexts('teachers', { stepsHeader: { label: 'Free', step2Text: ' Tap it. ' } })
  assert.equal(t.label, 'Free')
  assert.deepEqual(t.steps[1], { title: 'Keep what fits', text: 'Tap it.' })
  assert.equal(t.headline, HEADER_DEFAULTS.teachers.headline)
})

test('stepTicks: a game opened ticks 1, a game on the list ticks 1 and 2, nothing ticks 3', () => {
  const opened = visitOpened(NEW_VISIT, 'g1', null)
  for (const a of ['parents', 'teachers'] as const) {
    assert.deepEqual(stepTicks('gamesFirst', a, NEW_VISIT, 0), [false, false, false])
    assert.deepEqual(stepTicks('gamesFirst', a, opened, 0), [true, false, false])
    assert.deepEqual(stepTicks('gamesFirst', a, NEW_VISIT, 1), [true, true, false])
    assert.deepEqual(stepTicks('gamesFirst', a, opened, 5), [true, true, false])
  }
})

test('stepTicks: a moment picked ticks step 1 on Teachers only, also after a reload', () => {
  const picked = visitPicked(NEW_VISIT)
  assert.deepEqual(stepTicks('stepsLine', 'teachers', picked, 0), [true, false, false])
  assert.deepEqual(stepTicks('stepsLine', 'teachers', parseVisit(visitValue(picked)), 0), [true, false, false])
  assert.deepEqual(stepTicks('stepsLine', 'parents', picked, 0), [false, false, false])
})

test('stepTicks, round 29: a filter or a search used ticks step 1 on Parents, in the three new layouts only', () => {
  const used = visitFiltered(NEW_VISIT)
  for (const layout of ['stepsLine', 'stepsHeader', 'searchFirst'] as const) {
    assert.deepEqual(stepTicks(layout, 'parents', used, 0), [true, false, false], layout)
    assert.deepEqual(stepTicks(layout, 'parents', parseVisit(visitValue(used)), 0), [true, false, false], layout)
    assert.deepEqual(stepTicks(layout, 'teachers', used, 0), [false, false, false], layout)
  }
  assert.deepEqual(stepTicks('gamesFirst', 'parents', used, 0), [false, false, false])
  // Nothing about it is stored until it is used, so what "Games first" stores is unchanged. It does not touch the nudge.
  assert.equal(visitValue(NEW_VISIT), '{"opened":false,"picked":false}')
  assert.equal(visitBack(visitLeft(used), () => true, () => false).showing, null)
  assert.equal(visitFiltered(used), used)
})

test('firstTab: the moment Studio opens on load; one is always open', () => {
  assert.equal(firstTab(2, 6), 1)
  assert.equal(firstTab(1, 6), 0)
  for (const v of [undefined, null, 0, -1, 7, NaN]) assert.equal(firstTab(v, 6), 0, String(v))
})

test('tabForKey: arrows go round, Home and End go to the ends, other keys do nothing', () => {
  assert.equal(tabForKey('ArrowRight', 0, 3), 1)
  assert.equal(tabForKey('ArrowRight', 2, 3), 0)
  assert.equal(tabForKey('ArrowLeft', 0, 3), 2)
  assert.equal(tabForKey('Home', 2, 3), 0)
  assert.equal(tabForKey('End', 0, 3), 2)
  for (const k of ['Enter', ' ', 'Tab', 'ArrowDown', 'a']) assert.equal(tabForKey(k, 1, 3), null, k)
})

test('tabFit: on any phone width the edge of the screen cuts a tab', () => {
  const labels = [104, 131, 88, 120, 97, 142]
  for (let room = 300; room <= 624; room++) {
    const { gap, pad } = tabFit(labels, room)
    let x = 0
    const cut = labels.some((w) => {
      const [from, to] = [x, x + w + 2 * pad]
      x = to + gap
      return room - from >= 24 && to - room >= 16
    })
    assert.ok(cut, `${room}px`)
  }
})

test('tabFit: the usual spacing when every tab fits', () => {
  assert.deepEqual(tabFit([50, 60], 400), { ...TAB_FIT })
  assert.deepEqual(tabFit([], 400), { ...TAB_FIT })
})

// ---- The nudge ----

const CARD = 'parents/g1'
const everywhere = () => true
const nothing = () => false
const away = (v: Visit) => visitLeft(visitOpened(v, 'g1', CARD))

test('nudge: opening a game from a card, leaving and coming back shows it on that card', () => {
  const v = visitBack(away(NEW_VISIT), everywhere, nothing)
  assert.deepEqual(v.showing, { card: CARD, game: 'g1' })
  assert.ok(v.opened && v.nudged)
  assert.equal(v.pending, null)
})

test('nudge: not without leaving the tab, and not without opening a game', () => {
  assert.equal(visitBack(visitOpened(NEW_VISIT, 'g1', CARD), everywhere, nothing).showing, null)
  assert.equal(visitBack(visitLeft(NEW_VISIT), everywhere, nothing).showing, null)
})

test('nudge: picking a moment changes nothing about it, at any point', () => {
  assert.equal(visitBack(visitLeft(visitPicked(NEW_VISIT)), everywhere, nothing).showing, null)
  for (const v of [NEW_VISIT, visitOpened(NEW_VISIT, 'g1', CARD), away(NEW_VISIT), visitBack(away(NEW_VISIT), everywhere, nothing)])
    assert.deepEqual({ ...visitPicked(v), picked: false }, v)
})

test('nudge: not from the drawer, a search or an article (no card), but the game still counts as opened', () => {
  const v = visitBack(visitLeft(visitOpened(NEW_VISIT, 'g1', null)), everywhere, nothing)
  assert.equal(v.showing, null)
  assert.equal(v.opened, true)
  // The last game opened is the one that counts.
  assert.equal(visitBack(visitLeft(visitOpened(away(NEW_VISIT), 'g2', null)), everywhere, nothing).showing, null)
})

test('nudge: not when the game is on the list, and that does not use up the one of the visit', () => {
  const v = visitBack(away(NEW_VISIT), everywhere, (g) => g === 'g1')
  assert.equal(v.showing, null)
  assert.equal(v.nudged, false)
  assert.deepEqual(visitBack(visitLeft(visitOpened(v, 'g2', 'parents/g2')), everywhere, (g) => g === 'g1').showing, { card: 'parents/g2', game: 'g2' })
})

test('nudge: a card that is not on the page waits for the next return', () => {
  const v = visitBack(away(NEW_VISIT), nothing, nothing)
  assert.equal(v.showing, null)
  assert.ok(visitBack(v, everywhere, nothing).showing)
})

test('nudge: a game in several moments shows it only on the card it was opened from', () => {
  const g = { _id: 'g1' }
  const v = visitBack(visitLeft(visitOpened(NEW_VISIT, g._id, cardKey('m2', g))), everywhere, nothing)
  assert.equal(v.showing?.card, cardKey('m2', g))
  assert.notEqual(v.showing?.card, cardKey('m1', g))
  // Only the other moment is open: it waits.
  const m1 = new Set([cardKey('m1', g)])
  assert.equal(visitBack(visitLeft(visitOpened(NEW_VISIT, g._id, cardKey('m2', g))), (c) => m1.has(c), nothing).showing, null)
})

test('visit storage: the steps without the nudge (round 27) store nothing about the nudge', () => {
  const v = visitLeft(visitPicked(visitOpened(NEW_VISIT, 'g1', null)))
  assert.deepEqual(JSON.parse(visitValue(v)), { opened: true, picked: true })
  assert.deepEqual(parseVisit(visitValue(v)), v)
})

test('nudge: once per visit', () => {
  const v = visitClosed(visitBack(away(NEW_VISIT), everywhere, nothing))
  assert.equal(v.showing, null)
  assert.equal(visitBack(visitLeft(visitOpened(v, 'g2', 'parents/g2')), everywhere, nothing).showing, null)
})

test('nudge: another game opened takes it away; the same game does not', () => {
  const v = visitBack(away(NEW_VISIT), everywhere, nothing)
  assert.equal(visitOpened(v, 'g2', 'parents/g2').showing, null)
  assert.deepEqual(visitOpened(v, 'g1', CARD).showing, { card: CARD, game: 'g1' })
})

test('visit storage: reads back what it wrote, without the nudge on show; anything else is a new visit', () => {
  const v = away(NEW_VISIT)
  assert.deepEqual(parseVisit(visitValue(v)), v)
  assert.equal(parseVisit(visitValue(visitBack(v, everywhere, nothing))).showing, null)
  assert.equal(parseVisit(visitValue(visitBack(v, everywhere, nothing))).nudged, true)
  for (const raw of [null, undefined, '', 'x', '1', '[]', '{"pending":{"card":1}}', '{"opened":"yes","left":true}'])
    assert.deepEqual(parseVisit(raw), NEW_VISIT, String(raw))
})
