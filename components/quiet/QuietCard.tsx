import { useRef } from 'react'
import { GameImage } from '../GameBits'
import { GameLink } from '../GameLink'
import { SaveButton } from '../saved/SaveButton'
import { closeNudge } from './visit'
import type { CardWhere } from '@/lib/analytics'
import { cardLine } from '@/lib/quiet'
import type { AudienceGame } from '@/sanity/types'

/**
 * A game in the quiet layout, on both pages: picture, name, subtitle and one small line. `card` is the card's key for the
 * nudge (lib/quiet.ts), left out in search results; `nudge` shows "Liked it? Add it to your list." on it.
 */
export function QuietCard({ game, where, canSave, card, nudge }: { game: AudienceGame; where: CardWhere; canSave: boolean; card?: string; nudge?: boolean }) {
  const ref = useRef<HTMLElement>(null)
  const parents = where.audience === 'parents'
  const line = cardLine(game, where.audience)
  return (
    <article ref={ref} className="q-card">
      <div className="q-card-top">
        <GameImage image={game.image} icon={game.icon} w={96} />
        <div className="q-card-text">
          <h3>{game.name}</h3>
          {game.subtitle && <p>{game.subtitle}</p>}
          {line && <p className="q-line">{line}</p>}
        </div>
      </div>
      {nudge && (
        <div className="q-nudge">
          <span>Liked it? Add it to your list.</span>
          <button
            type="button"
            aria-label="Close"
            onClick={() => {
              // The × goes away with the nudge: focus stays on the card, on "+ My list", instead of being lost.
              ref.current?.querySelector<HTMLElement>('.btn-save')?.focus({ preventScroll: true })
              closeNudge()
            }}
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
      )}
      <div className="card-actions">
        {canSave && <SaveButton game={game} where={where} nudge={nudge} />}
        <GameLink game={game} className={parents ? 'btn-play' : 'btn-open'} label={parents ? 'Play' : 'Open game'} where={where} card={card} />
      </div>
    </article>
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
