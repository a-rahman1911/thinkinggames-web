import { Fragment } from 'react'
import { GameImage, LargeGameImage } from '../GameBits'
import { GameLink } from '../GameLink'
import { SaveButton } from '../saved/SaveButton'
import { Nudge } from './Nudge'
import type { CardWhere } from '@/lib/analytics'
import { cardLine } from '@/lib/quiet'
import type { AudienceGame } from '@/sanity/types'

/**
 * A game in the quiet layout, on both pages: picture, name, subtitle and one small line. `card` is the card's key for the
 * nudge (lib/quiet.ts), left out in search results; `nudge` shows "Liked it? Add it to your list." on it. `large` ("Search
 * in the middle", round 28): a big picture above the text, and how it loads.
 */
export function QuietCard({ game, where, canSave, card, nudge, large }: { game: AudienceGame; where: CardWhere; canSave: boolean; card?: string; nudge?: boolean; large?: 'eager' | 'lazy' }) {
  const parents = where.audience === 'parents'
  const line = cardLine(game, where.audience)
  return (
    <article className="q-card">
      <div className="q-card-top">
        {large ? <LargeGameImage image={game.image} icon={game.icon} loading={large} /> : <GameImage image={game.image} icon={game.icon} w={96} />}
        <div className="q-card-text">
          <h3>{game.name}</h3>
          {game.subtitle && <p>{game.subtitle}</p>}
          {line && <p className="q-line">{large ? <Unbroken line={line} /> : line}</p>}
        </div>
      </div>
      {nudge && <Nudge />}
      <div className="card-actions">
        {canSave && <SaveButton game={game} where={where} nudge={nudge} />}
        <GameLink game={game} className={parents ? 'btn-play' : 'btn-open'} label={parents ? 'Play' : large ? 'Open' : 'Open game'} where={where} card={card} />
      </div>
    </article>
  )
}

/** The small line on a narrow tile: it wraps between its parts, never inside "Ages 9-10", and no row starts with a dot. */
const Unbroken = ({ line }: { line: string }) => {
  const parts = line.split(' · ')
  return parts.map((part, i) => (
    <Fragment key={part}>
      <span>{i < parts.length - 1 ? `${part} ·` : part}</span>{' '}
    </Fragment>
  ))
}
