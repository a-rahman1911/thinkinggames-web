'use client'

// What the browser remembers during a visit (round 26): whether a game was opened or a moment picked (step 1's tick),
// and the nudge. The rules are in lib/quiet.ts. Kept in sessionStorage, so it ends with the tab; it is not tracking, and it is never sent anywhere.
//
// Only a page that shows the steps or the nudge stores it (`keepVisit`): the layouts of rounds 28 and 29, and since round 27 "Games
// first" with "Show the three steps" or the nudge switched on. On other pages a game opened is only noted in the page's
// memory, so step 1 is ticked when the visitor moves on to a page with the steps, and nothing is stored there.

import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { useSaved } from '../saved/store'
import { nudgeShown, track } from '@/lib/analytics'
import type { Audience } from '@/lib/audience'
import { NEW_VISIT, parseVisit, visitBack, visitClosed, visitFiltered, visitLeft, visitOpened, visitPicked, visitValue, type Visit } from '@/lib/quiet'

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

/** From now on the visit is stored. Called when such a page shows; picks up what an earlier page of the visit stored. */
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

/** A moment was picked: its tab (./useTeachersGames.ts), or it was opened in the accordion (../TeachersView.tsx). */
export const notePicked = () => update(visitPicked(visit))

/** Parents: a filter or the search was used, in a layout whose step 1 says so (round 29; not "Games first"). */
export const noteFiltered = () => update(visitFiltered(visit))

export const closeNudge = () => update(visitClosed(visit))

const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}

type CardGame = { _id: string; name: string }
/** The cards on the page now that can show the nudge, by key (`cardKey`). */
export type Cards = Map<string, CardGame>
export const NO_CARDS: Cards = new Map()

/**
 * The visit. `cards` is `NO_CARDS` when the saved list is off or the visitor is searching, and null on a page whose
 * nudge is off: then nothing about it is noted there. `saved` is their list. `keep` false: the page shows neither the
 * steps nor the nudge, so nothing is stored.
 */
function useVisit(audience: Audience, cards: Cards | null, saved: string[], keep: boolean): Visit {
  const v = useSyncExternalStore(
    subscribe,
    () => visit,
    () => NEW_VISIT,
  )
  useEffect(() => {
    if (!keep) return
    keepVisit()
    if (!cards) return
    const back = () => {
      const before = visit.showing
      update(visitBack(visit, (card) => cards.has(card), (game) => saved.includes(game)))
      const game = visit.showing && visit.showing !== before && cards.get(visit.showing.card)
      if (game) track('nudge_shown', nudgeShown(game, audience))
    }
    // Once, when the first cards are there: a phone may have dropped the page while the game was open, and loads it again
    // on the way back.
    if (!arrived && cards.size) {
      arrived = true
      if (document.visibilityState === 'visible') back()
    }
    const onChange = () => (document.visibilityState === 'hidden' ? update(visitLeft(visit)) : back())
    document.addEventListener('visibilitychange', onChange)
    return () => document.removeEventListener('visibilitychange', onChange)
  }, [audience, cards, saved, keep])

  // Added to the list, from the card or anywhere else.
  const done = !!v.showing && saved.includes(v.showing.game)
  useEffect(() => {
    if (done) closeNudge()
  }, [done])
  return v
}

/**
 * What the steps, the cards and the nudge of a page need, in every layout that has them.
 * - `canSave`: the saved list is on and this browser can keep one. Without it there are no steps and no nudge.
 * - `visit` and `listed` (how many games are on the list, as the bar counts them): for the steps' ticks.
 * - `nudged`: the game whose card shows the nudge now.
 */
export function useListVisit<G extends CardGame>(
  audience: Audience,
  games: G[],
  savedList: { games: { _id: string }[] } | null | undefined,
  cards: Cards | null,
  keep = true,
) {
  const saved = useSaved()
  const canSave = !!savedList && saved.available
  const shown = cards && !canSave ? NO_CARDS : cards
  const visit = useVisit(audience, shown, saved.ids, keep)
  const nudged = visit.showing && !saved.ids.includes(visit.showing.game) ? shown?.get(visit.showing.card) : undefined
  const listed = useMemo(() => {
    const known = new Set([...games, ...(savedList?.games || [])].map((g) => g._id))
    return saved.ids.filter((id) => known.has(id)).length
  }, [games, savedList, saved.ids])
  return { canSave, visit, nudged, listed }
}
