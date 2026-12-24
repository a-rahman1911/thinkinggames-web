import { MOMENT_PANEL, tabId } from './MomentTabs'
import { SearchCards } from './SearchCards'
import type { useTeachersGames } from './useTeachersGames'
import { goodFor } from '@/lib/derive'
import type { Challenge } from '@/sanity/types'

/** The games on Teachers: the search results, or the chosen moment's games as its tab's panel; or the message when there are none. */
export function TeachersResults({
  found: { q, named, shown, moments, moment, canSave, nudged },
  challenge,
  wide,
}: {
  found: ReturnType<typeof useTeachersGames>
  challenge?: Challenge
  wide: boolean
}) {
  const grid = (
    <SearchCards
      games={shown}
      where={q ? { audience: 'teachers', surface: 'search' } : { audience: 'teachers', surface: 'moment', moment: moment?.title }}
      place={moment?._id}
      searching={!!q}
      canSave={canSave}
      nudged={nudged}
      challenge={challenge}
      wide={wide}
      meta={q ? (g) => goodFor(moments, g) : undefined}
    />
  )
  if (q) return shown.length ? grid : <p className="empty">{named.length ? 'No games with that name match those filters.' : 'No games with that name yet.'}</p>
  return (
    moment && (
      <div id={MOMENT_PANEL} role="tabpanel" aria-labelledby={tabId(moment._id)}>
        <h2 className="sr-only">{moment.title}</h2>
        {shown.length ? grid : <p className="empty sm">No games in this moment match those filters.</p>}
      </div>
    )
  )
}
