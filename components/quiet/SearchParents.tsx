'use client'

import { useRef, useState } from 'react'
import { BackToTop } from '../BackToTop'
import type { IdeasForPage } from '../ideas/load'
import type { SavedListData } from '../saved/load'
import { useMedia } from '../useMedia'
import { CountLine } from './CountLine'
import { NoMatches } from './NoMatches'
import { QuietCards } from './QuietCards'
import { FiltersToggle, QuietPanel, ticked } from './QuietFilters'
import { QuietPage } from './QuietPage'
import { SearchTop } from './SearchTop'
import { useParentsGames } from './useParentsGames'
import { useRowFit } from './useRowFit'
import { notePageLayout } from '@/lib/analytics'
import { ABOVE_PHONE } from '@/lib/breakpoints'
import type { ParentsData } from '@/sanity/types'

/** The Parents page in "Search in the middle" (round 28). The games, filters and events are those of ./QuietParents.tsx. */
export function SearchParents({ data, savedList, ideas }: { data: ParentsData; savedList?: SavedListData; ideas?: IdeasForPage }) {
  const { page } = data
  notePageLayout('parents', 'searchFirst')
  const wide = useMedia(ABOVE_PHONE, true)
  const [panelOpen, setPanelOpen] = useState(false)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const rowRef = useRef<HTMLDivElement>(null)
  useRowFit(rowRef)
  const { canSave, visit, nudged, listed, games, results, q, query, onQuery, filters, clearAll } = useParentsGames(data, savedList)
  const ages = filters.groups.find((g) => g.key === 'age')

  return (
    <QuietPage audience="parents" searchFirst ideas={ideas} brands={data.brands} savedList={savedList} games={games} nudged={nudged}>
      <SearchTop audience="parents" page={page} steps={canSave && !q} visit={visit} listed={listed} query={query} onQuery={onQuery}>
        <div ref={rowRef} className="q-tabs" role="group" aria-label="Filter the games">
          {ages?.options.map((o) => {
            const on = !!filters.sel.age?.includes(o.value)
            return (
              <button key={o.value} type="button" aria-pressed={on} disabled={!on && !filters.count('age', o.value)} onClick={() => filters.toggle('age', o.value)}>
                {o.label}
              </button>
            )
          })}
          <FiltersToggle label="All filters" on={ticked(filters)} panelOpen={panelOpen} openPanel={() => setPanelOpen(true)} toggleRef={toggleRef} />
        </div>
      </SearchTop>

      <main className="wrap q-main">
        <QuietPanel
          {...filters}
          everyWidth
          open={panelOpen}
          close={() => setPanelOpen(false)}
          toggleRef={toggleRef}
          clear={ticked(filters) || q ? clearAll : undefined}
          results={results.length}
        />
        <div className="results to-top-area">
          <div className="s-line">
            <CountLine {...filters} count={results.length} clear={clearAll} />
          </div>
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
              large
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
