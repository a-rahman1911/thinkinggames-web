'use client'

import { readSaved, useSaved, writeSaved } from './store'
import { gameSaved, track, type CardWhere } from '@/lib/analytics'
import { SAVE_LABEL, toggleId } from '@/lib/saved'

/**
 * Saved list (test, round 8): the toggle in a game card's footer, right before the game button.
 * "+ My list", and "✓ On my list" once the game is in the visitor's list (round 24; before, "+ Save" and
 * "✓ Saved"). Its minimum width in CSS fits the wider label, so switching labels moves nothing. Renders nothing when the browser has no localStorage.
 * `nudge` (round 26): the card is showing "Liked it? Add it to your list.", so the button is orange.
 */
export function SaveButton({
  game,
  where,
  nudge,
}: {
  game: { _id: string; name: string; url?: string | null; site?: string | null }
  where: CardWhere
  nudge?: boolean
}) {
  const { ids, available } = useSaved()
  if (!available) return null
  const saved = ids.includes(game._id)
  return (
    <button
      type="button"
      className={nudge ? 'btn-save nudged' : 'btn-save'}
      aria-pressed={saved}
      aria-label={`Add ${game.name} to my list`}
      onClick={() => {
        // `game_saved` (round 14): only when adding, not when taking a game off the list. The name stays (PostHog reports).
        if (!saved) track('game_saved', gameSaved(game, where, nudge ? 'nudge' : undefined))
        writeSaved(toggleId(readSaved(), game._id))
      }}
    >
      {saved ? '✓ On my list' : SAVE_LABEL}
    </button>
  )
}
