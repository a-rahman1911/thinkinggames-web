'use client'

import { useRef, useState } from 'react'
import { BackToTop } from '../BackToTop'
import type { IdeasForPage } from '../ideas/load'
import type { SavedListData } from '../saved/load'
import { useMedia } from '../useMedia'
import { MomentTabs } from './MomentTabs'
import { QuietPanel, QuietRow, ticked } from './QuietFilters'
import { QuietPage } from './QuietPage'
import { QuietTop } from './QuietTop'
import { TeachersResults } from './TeachersResults'
import { useTeachersGames } from './useTeachersGames'
import { notePageLayout } from '@/lib/analytics'
import { ABOVE_PHONE } from '@/lib/breakpoints'
import type { TeachersData } from '@/sanity/types'

/** The Teachers page in the quiet layout (round 26). The moments, filters and events are those of ../TeachersView.tsx. */
export function QuietTeachers({ data, savedList, ideas }: { data: TeachersData; savedList?: SavedListData; ideas?: IdeasForPage }) {
  const { page } = data
  notePageLayout('teachers', 'quiet')
  const wide = useMedia(ABOVE_PHONE, true)
  const [panelOpen, setPanelOpen] = useState(false)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const found = useTeachersGames(data, savedList)
  const { canSave, visit, nudged, listed, moments, open, pick, allGames, shown, q, query, setQuery, filters, clear } = found
  const hasFilters = ticked(filters) > 0

  return (
    <QuietPage audience="teachers" ideas={ideas} brands={data.brands} savedList={savedList} games={allGames} nudged={nudged}>
      <QuietTop audience="teachers" page={page} steps={canSave} visit={visit} listed={listed} />

      <main className="wrap q-main">
        <QuietPanel
          {...filters}
          open={panelOpen}
          close={() => setPanelOpen(false)}
          toggleRef={toggleRef}
          clear={hasFilters ? clear : undefined}
          results={shown.length}
        />
        <div className="q-moments to-top-area">
          {q ? (
            <div className="q-found" aria-live="polite">
              <h2>{shown.length === 1 ? '1 game matches' : `${shown.length} games match`}</h2>
              <button type="button" className="link-btn" onClick={() => setQuery('')}>
                Back to moments
              </button>
            </div>
          ) : (
            <MomentTabs moments={moments} open={open} pick={pick} />
          )}

          {/* It stays in place while searching, so the box keeps focus. */}
          <QuietRow
            {...filters}
            single
            query={query}
            onQuery={setQuery}
            placeholder={wide ? page?.searchPlaceholder || 'Search games by name' : 'Search games'}
            panelOpen={panelOpen}
            openPanel={() => setPanelOpen(true)}
            toggleRef={toggleRef}
          >
            {hasFilters && (
              <button type="button" className="link-btn" onClick={clear}>
                Clear
              </button>
            )}
          </QuietRow>

          <TeachersResults found={found} challenge={page?.challenge} wide={wide} />
          <BackToTop />
        </div>
      </main>
    </QuietPage>
  )
}
