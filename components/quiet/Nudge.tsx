'use client'

import { closeNudge } from './visit'

/** "Liked it? Add it to your list." on the card a game was opened from. Inside the card's `article`, before its buttons. */
export function Nudge() {
  return (
    <div className="q-nudge">
      <span>Liked it? Add it to your list.</span>
      <button
        type="button"
        aria-label="Close"
        onClick={(e) => {
          // The × goes away with the nudge: focus stays on the card, on "+ My list", instead of being lost.
          e.currentTarget.closest('article')?.querySelector<HTMLElement>('.btn-save')?.focus({ preventScroll: true })
          closeNudge()
        }}
      >
        <span aria-hidden="true">×</span>
      </button>
    </div>
  )
}

/** Says the nudge to screen readers when it comes up. On the page all the time, so that the change is announced. */
export function NudgeStatus({ name }: { name?: string }) {
  return (
    <div className="sr-only" role="status">
      {name ? `Liked ${name}? Add it to your list.` : ''}
    </div>
  )
}
