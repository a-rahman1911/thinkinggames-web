'use client'

// What the browser remembers during a visit (round 26): whether a game was opened or a
// moment picked (step 1's tick), and the nudge. The rules are in
// lib/quiet.ts. Kept in sessionStorage, so it ends with the tab; it is not tracking, and it is never sent anywhere.
//
// Only the quiet layout stores it (`keepVisit`). In the other layouts and in the articles a game opened is only noted in
// the page's memory, so step 1 is ticked when the visitor moves on to a quiet page, and nothing is stored there.

import { useEffect, useSyncExternalStore } from 'react'
import { nudgeShown, track } from '@/lib/analytics'
import type { Audience } from '@/lib/audience'
import { NEW_VISIT, parseVisit, visitBack, visitClosed, visitLeft, visitOpened, visitPicked, visitValue, type Visit } from '@/lib/quiet'

const VISIT_KEY = 'tg_visit'
const listeners = new Set<() => void>()
let visit: Visit = NEW_VISIT
let kept = false
let arrived = false

function update(next: Visit) {
  if (next === visit) return
  visit = next
  save()
  listeners.forEach((fn) => fn())
}

function save() {
  if (!kept) return
  try {
    window.sessionStorage.setItem(VISIT_KEY, visitValue(visit))
  } catch {
    // Storage is blocked or full: only this page remembers.
  }
}

/** From now on the visit is stored. Called when a quiet page shows; picks up what an earlier page of the visit stored. */
function keepVisit() {
  if (kept) return
  kept = true
  let stored = NEW_VISIT
  try {
    stored = parseVisit(window.sessionStorage.getItem(VISIT_KEY))
  } catch {
    // Storage is blocked.
  }
  update({ ...stored, opened: stored.opened || visit.opened })
}

/** A game was opened (components/GameLink.tsx). `card` is given by a card that can show the nudge. */
export const noteOpened = (game: string, card?: string | null) => update(visitOpened(visit, game, card || null))

/** A moment's tab was picked (./QuietTeachers.tsx). */
export const notePicked = () => update(visitPicked(visit))

export const closeNudge = () => update(visitClosed(visit))

const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}

/**
 * The visit, for a quiet page. `cards` are the cards on the page now that can show the nudge, by key; empty when the
 * saved list is off or the visitor is searching. `saved` is their list.
 */
export function useVisit(audience: Audience, cards: Map<string, { _id: string; name: string }>, saved: string[]): Visit {
  const v = useSyncExternalStore(
    subscribe,
    () => visit,
    () => NEW_VISIT,
  )
  useEffect(() => {
    const back = () => {
      const before = visit.showing
      update(visitBack(visit, (card) => cards.has(card), (game) => saved.includes(game)))
      const game = visit.showing && visit.showing !== before && cards.get(visit.showing.card)
      if (game) track('nudge_shown', nudgeShown(game, audience))
    }
    keepVisit()
    // Once, when the first cards are there: a phone may have dropped the page while the game was open, and loads it again
    // on the way back.
    if (!arrived && cards.size) {
      arrived = true
      if (document.visibilityState === 'visible') back()
    }
    const onChange = () => (document.visibilityState === 'hidden' ? update(visitLeft(visit)) : back())
    document.addEventListener('visibilitychange', onChange)
    return () => document.removeEventListener('visibilitychange', onChange)
  }, [audience, cards, saved])

  // Added to the list, from the card or anywhere else.
  const done = !!v.showing && saved.includes(v.showing.game)
  useEffect(() => {
    if (done) closeNudge()
  }, [done])
  return v
}
