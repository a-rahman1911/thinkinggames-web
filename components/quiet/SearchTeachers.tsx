'use client'

import { useRef, useState } from 'react'
import { BackToTop } from '../BackToTop'
import type { IdeasForPage } from '../ideas/load'
import type { SavedListData } from '../saved/load'
import { useMedia } from '../useMedia'
import { CountLine } from './CountLine'
import { MomentTabs } from './MomentTabs'
import { FiltersToggle, QuietPanel, ticked } from './QuietFilters'
import { QuietPage } from './QuietPage'
import { SearchTop } from './SearchTop'
import { TeachersResults } from './TeachersResults'
import { useTeachersGames } from './useTeachersGames'
import { notePageLayout } from '@/lib/analytics'
import { ABOVE_PHONE } from '@/lib/breakpoints'
import type { TeachersData } from '@/sanity/types'

/** The Teachers page in "Search in the middle" (round 28). The moments, filters and events are those of ./QuietTeachers.tsx. */
export function SearchTeachers({ data, savedList, ideas }: { data: TeachersData; savedList?: SavedListData; ideas?: IdeasForPage }) {
  const { page } = data
  notePageLayout('teachers', 'searchFirst')
  const wide = useMedia(ABOVE_PHONE, true)
  const [panelOpen, setPanelOpen] = useState(false)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const found = useTeachersGames(data, savedList)
  const { canSave, visit, nudged, listed, moments, open, pick, allGames, shown, q, query, setQuery, filters, clear } = found
  const on = ticked(filters)

  return (
    <QuietPage audience="teachers" searchFirst ideas={ideas} brands={data.brands} savedList={savedList} games={allGames} nudged={nudged}>
      <SearchTop audience="teachers" page={page} steps={canSave && !q} visit={visit} listed={listed} query={query} onQuery={setQuery}>
        {/* A search looks in every moment, so no tab is the chosen one then. */}
        {!q && <MomentTabs moments={moments} open={open} pick={pick} />}
      </SearchTop>

      <main className="wrap q-main">
        <QuietPanel
          {...filters}
          everyWidth
          open={panelOpen}
          close={() => setPanelOpen(false)}
          toggleRef={toggleRef}
          clear={on ? clear : undefined}
          results={shown.length}
        />
        <div className="results to-top-area">
          <div className="s-line">
            <CountLine {...filters} count={shown.length} clear={clear}>
              {q && (
                <button type="button" className="link-btn" onClick={() => setQuery('')}>
                  Back to moments
                </button>
              )}
            </CountLine>
            <FiltersToggle on={on} panelOpen={panelOpen} openPanel={() => setPanelOpen(true)} toggleRef={toggleRef} />
          </div>
          <TeachersResults found={found} challenge={page?.challenge} wide={wide} large />
          <BackToTop />
        </div>
      </main>
    </QuietPage>
  )
}
