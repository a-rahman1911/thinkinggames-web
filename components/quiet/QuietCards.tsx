import { ChallengeCard, showChallenge } from '../ChallengeBanner'
import { QuietCard } from './QuietCard'
import type { CardWhere } from '@/lib/analytics'
import type { Audience } from '@/lib/audience'
import { challengeSlot } from '@/lib/page-layout'
import { cardKey } from '@/lib/quiet'
import type { AudienceGame, Challenge } from '@/sanity/types'

/** Games whose picture is not lazy in "Search in the middle": two rows on phones, the first row on computers. */
const EAGER = 4

/**
 * The grid of games on both pages, with the Challenge in its place. `place` is the start of the cards' keys for the nudge
 * ("parents", or the moment's id); `large` is the big pictures of "Search in the middle".
 */
export function QuietCards({
  games,
  where,
  place,
  searching,
  canSave,
  nudged,
  challenge,
  audience,
  wide,
  large,
}: {
  games: AudienceGame[]
  where: Omit<CardWhere, 'position'>
  place?: string
  searching: boolean
  canSave: boolean
  nudged?: { _id: string }
  challenge?: Challenge
  audience: Audience
  wide: boolean
  large?: boolean
}) {
  const cards = games.map((g, i) => (
    <QuietCard
      key={g._id}
      game={g}
      where={{ ...where, position: i + 1 } as CardWhere}
      canSave={canSave}
      card={searching ? undefined : cardKey(place, g)}
      nudge={g === nudged}
      large={large ? (i < EAGER ? 'eager' : 'lazy') : undefined}
    />
  ))
  const slot = showChallenge(challenge) ? challengeSlot(games.length, wide, searching) : null
  if (slot !== null && challenge) cards.splice(slot, 0, <ChallengeCard key="challenge" data={challenge} audience={audience} />)
  return <div className="cards">{cards}</div>
}
