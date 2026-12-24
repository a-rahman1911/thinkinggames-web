import { ChallengeCard, showChallenge } from '../ChallengeBanner'
import { ParentGameCard, TeacherGameRow } from '../GameBits'
import { SaveButton } from '../saved/SaveButton'
import { Nudge } from './Nudge'
import type { CardWhere } from '@/lib/analytics'
import { challengeSlot } from '@/lib/page-layout'
import { cardKey } from '@/lib/quiet'
import type { AudienceGame, Challenge } from '@/sanity/types'

/**
 * The grid of games in "Search in the middle", on both pages: the page's usual cards, with the Challenge in its place.
 * `place` is the start of the cards' keys for the nudge ("parents", or the moment's id); `meta` is the "Good for …" line
 * of a Teachers search result.
 */
export function SearchCards({
  games,
  where,
  place,
  searching,
  canSave,
  nudged,
  challenge,
  wide,
  meta,
}: {
  games: AudienceGame[]
  where: Omit<CardWhere, 'position'>
  place?: string
  searching: boolean
  canSave: boolean
  nudged?: { _id: string }
  challenge?: Challenge
  wide: boolean
  meta?: (g: AudienceGame) => string
}) {
  const cards = games.map((g, i) => {
    const props = {
      game: g,
      where: { ...where, position: i + 1 } as CardWhere,
      save: canSave ? <SaveButton game={g} where={where as CardWhere} nudge={g === nudged} /> : undefined,
      card: searching ? undefined : cardKey(place, g),
      nudge: g === nudged ? <Nudge /> : undefined,
    }
    return where.audience === 'parents' ? <ParentGameCard key={g._id} {...props} /> : <TeacherGameRow key={g._id} {...props} meta={meta?.(g)} />
  })
  const slot = showChallenge(challenge) ? challengeSlot(games.length, wide, searching) : null
  if (slot !== null && challenge) cards.splice(slot, 0, <ChallengeCard key="challenge" data={challenge} audience={where.audience} />)
  return <div className="cards">{cards}</div>
}
