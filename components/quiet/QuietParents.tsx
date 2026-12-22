'use client'

import { useRef, useState } from 'react'
import { BackToTop } from '../BackToTop'
import type { IdeasForPage } from '../ideas/load'
import { useKeepBar } from '../library-hooks'
import type { SavedListData } from '../saved/load'
import { useMedia } from '../useMedia'
import { CountLine } from './CountLine'
import { NoMatches } from './NoMatches'
import { QuietCards } from './QuietCards'
import { QuietPanel, QuietRow, ticked } from './QuietFilters'
import { QuietPage } from './QuietPage'
import { QuietTop } from './QuietTop'
import { useParentsGames } from './useParentsGames'
import { notePageLayout } from '@/lib/analytics'
import { ABOVE_PHONE } from '@/lib/breakpoints'
import type { ParentsData } from '@/sanity/types'

/** The Parents page in the quiet layout (round 26). The games, filters, counts and events are the library's (../ParentsView.tsx). */
export function QuietParents({ data, savedList, ideas }: { data: ParentsData; savedList?: SavedListData; ideas?: IdeasForPage }) {
  const { page } = data
  notePageLayout('parents', 'quiet')
  const wide = useMedia(ABOVE_PHONE, true)
  const [panelOpen, setPanelOpen] = useState(false)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const beforeChange = useKeepBar(() => barRef.current)
  const { canSave, visit, nudged, listed, games, results, q, query, onQuery, filters, clearAll } = useParentsGames(data, savedList, beforeChange)

  return (
    <QuietPage audience="parents" ideas={ideas} brands={data.brands} savedList={savedList} games={games} nudged={nudged}>
      <QuietTop audience="parents" page={page} steps={canSave} visit={visit} listed={listed} />

      <main className="wrap q-main">
        <QuietPanel
          {...filters}
          open={panelOpen}
          close={() => setPanelOpen(false)}
          toggleRef={toggleRef}
          clear={ticked(filters) || q ? clearAll : undefined}
          results={results.length}
        />
        <div className="results to-top-area">
          <div ref={barRef} className="q-bar">
            <QuietRow
              {...filters}
              query={query}
              onQuery={onQuery}
              placeholder={wide ? page?.searchPlaceholder || 'Search games by name' : 'Search games'}
              panelOpen={panelOpen}
              openPanel={() => setPanelOpen(true)}
              toggleRef={toggleRef}
            />
          </div>
          <CountLine {...filters} count={results.length} clear={clearAll} />

          <h2 className="sr-only">Games</h2>
          {results.length ? (
            <QuietCards
              games={results}
              where={{ audience: 'parents', surface: 'library' }}
              place="parents"
              searching={!!q}
              canSave={canSave}
              nudged={nudged}
              challenge={page?.challenge}
              audience="parents"
              wide={wide}
            />
          ) : (
            <NoMatches text={page?.emptyText} clear={clearAll} />
          )}
          <BackToTop />
        </div>
      </main>
    </QuietPage>
  )
}
