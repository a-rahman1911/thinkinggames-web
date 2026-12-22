// The quiet layout (round 26): its texts, the steps' ticks, a card's small line, the Teachers tabs and the nudge's rules.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  NEW_VISIT,
  QUIET_DEFAULTS,
  TAB_FIT,
  cardKey,
  cardLine,
  firstTab,
  parseVisit,
  quietTexts,
  stepTicks,
  tabFit,
  tabForKey,
  visitBack,
  visitClosed,
  visitLeft,
  visitOpened,
  visitPicked,
  visitValue,
  type Visit,
} from './quiet.ts'

test('quietTexts: the defaults when Studio has nothing, spaces only, or no page', () => {
  assert.deepEqual(quietTexts('parents', null), {
    headline: 'Thinking games for your kid',
    highlight: 'kid',
    steps: ['Find a game', 'Add it to your list', 'Send the list to yourself'],
  })
  assert.deepEqual(quietTexts('teachers', { quietHeadline: '  ', quietStep1: null }), {
    headline: 'Thinking games for your class',
    highlight: 'class',
    steps: ['Pick a moment', 'Add to your list', 'Send the list to yourself'],
  })
  for (const d of Object.values(QUIET_DEFAULTS)) assert.ok(d.quietHeadline.includes(d.quietHighlight))
})

test('quietTexts: what Studio has wins, field by field', () => {
  const t = quietTexts('parents', { quietHeadline: ' Games that think ', quietStep2: 'Keep it' })
  assert.equal(t.headline, 'Games that think')
  assert.deepEqual(t.steps, ['Find a game', 'Keep it', 'Send the list to yourself'])
})

test('stepTicks: a game opened ticks 1, a game on the list ticks 1 and 2, nothing ticks 3', () => {
  const opened = visitOpened(NEW_VISIT, 'g1', null)
  for (const a of ['parents', 'teachers'] as const) {
    assert.deepEqual(stepTicks(a, NEW_VISIT, 0), [false, false, false])
    assert.deepEqual(stepTicks(a, opened, 0), [true, false, false])
    assert.deepEqual(stepTicks(a, NEW_VISIT, 1), [true, true, false])
    assert.deepEqual(stepTicks(a, opened, 5), [true, true, false])
  }
})

test('stepTicks: a moment picked ticks step 1 on Teachers only, also after a reload', () => {
  const picked = visitPicked(NEW_VISIT)
  assert.deepEqual(stepTicks('teachers', picked, 0), [true, false, false])
  assert.deepEqual(stepTicks('teachers', parseVisit(visitValue(picked)), 0), [true, false, false])
  assert.deepEqual(stepTicks('parents', picked, 0), [false, false, false])
})

test('cardLine: site, ages for parents, minutes for teachers, and always the cost', () => {
  const g = { site: 'PBS KIDS', ageFrom: 5, ageTo: 7, minutes: '5-10', cost: 'Paid' }
  assert.equal(cardLine(g, 'parents'), 'PBS KIDS · Ages 5-7 · Paid')
  assert.equal(cardLine(g, 'teachers'), 'PBS KIDS · 5-10 min · Paid')
  assert.equal(cardLine({ ...g, ageTo: 5 }, 'parents'), 'PBS KIDS · Age 5 · Paid')
  assert.equal(cardLine({ site: 'X', cost: 'Free' }, 'teachers'), 'X · Free')
  assert.equal(cardLine({ cost: 'Free trial' }, 'parents'), 'Free trial')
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
