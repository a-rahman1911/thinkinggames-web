'use client'

import { useMemo, useRef, useState } from 'react'
import { BackToTop } from '../BackToTop'
import { BrandsPanel } from '../BrandsPanel'
import { ChallengeCard, showChallenge } from '../ChallengeBanner'
import { Header } from '../Header'
import { IdeaStrip } from '../ideas/IdeaStrip'
import type { IdeasForPage } from '../ideas/load'
import { useSearchPerformed } from '../library-hooks'
import type { SavedListData } from '../saved/load'
import { SavedList } from '../saved/SavedList'
import { useSaved } from '../saved/store'
import { useMedia } from '../useMedia'
import { MOMENT_PANEL, MomentTabs, tabId } from './MomentTabs'
import { NudgeStatus, QuietCard } from './QuietCard'
import { QuietPanel, QuietRow } from './QuietFilters'
import { QuietTop } from './QuietTop'
import { notePicked, useVisit } from './visit'
import { notePageLayout, track } from '@/lib/analytics'
import { ABOVE_PHONE } from '@/lib/breakpoints'
import { TEACHER_GROUPS, matchesSelection, sortGames, teacherMoments, type FacetKey, type Selection } from '@/lib/derive'
import { challengeSlot } from '@/lib/page-layout'
import { firstTab } from '@/lib/quiet'
import type { AudienceGame, TeachersData } from '@/sanity/types'

const NONE = new Map<string, AudienceGame>()

/** The Teachers page in the quiet layout (round 26). The moments, filters and events are those of ../TeachersView.tsx. */
export function QuietTeachers({ data, savedList, ideas }: { data: TeachersData; savedList?: SavedListData; ideas?: IdeasForPage }) {
  const { page } = data
  notePageLayout('teachers', 'quiet')
  const wide = useMedia(ABOVE_PHONE, true)
  const groups = TEACHER_GROUPS
  const moments = useMemo(() => teacherMoments(data.moments), [data.moments])
  const allGames = useMemo(() => sortGames([...new Map(moments.flatMap((m) => m.games.map((g) => [g._id, g] as const))).values()]), [moments])

  const [open, setOpen] = useState(() => firstTab(page?.defaultOpen, moments.length))
  const [query, setQuery] = useState('')
  const [sel, setSel] = useState<Selection>({})
  const [panelOpen, setPanelOpen] = useState(false)
  const toggleRef = useRef<HTMLButtonElement>(null)

  const q = query.trim().toLowerCase()
  const moment = moments[open]
  const named = useMemo(() => (q ? allGames.filter((g) => g.name.toLowerCase().includes(q)) : []), [allGames, q])
  // While searching: the games that match, from every moment. Otherwise the chosen moment's.
  const shown = useMemo(() => (q ? named : moment?.games || []).filter((g) => matchesSelection(g, groups, sel)), [q, named, moment, groups, sel])
  useSearchPerformed(query, q ? shown.length : 0)

  const saved = useSaved()
  const canSave = !!savedList && saved.available
  const cardKey = (g: AudienceGame) => `${moment?._id}/${g._id}`
  const nudgeable = useMemo(() => (canSave && !q ? new Map(shown.map((g) => [cardKey(g), g])) : NONE), [canSave, q, shown])
  const visit = useVisit('teachers', nudgeable, saved.ids)
  const nudged = visit.showing && !saved.ids.includes(visit.showing.game) ? nudgeable.get(visit.showing.card) : undefined
  const listed = useMemo(() => {
    const known = new Set([...allGames, ...(savedList?.games || [])].map((g) => g._id))
    return saved.ids.filter((id) => known.has(id)).length
  }, [allGames, savedList, saved.ids])

  // One choice per group. `results_count` is counted as in the other layouts: the search results while searching,
  // otherwise every game that is in a moment.
  const toggle = (group: FacetKey, value: string) => {
    const selected = !sel[group]?.includes(value)
    const next = { ...sel, [group]: selected ? [value] : [] }
    setSel(next)
    const gr = groups.find((g) => g.key === group)
    track('filter_applied', {
      page: 'teachers',
      group: gr?.label,
      value: gr?.options.find((o) => o.value === value)?.label,
      selected,
      results_count: (q ? named : allGames).filter((g) => matchesSelection(g, groups, next)).length,
    })
  }
  const hasFilters = Object.values(sel).some((v) => v?.length)
  const clear = () => setSel({})
  const filters = { groups, sel, toggle }

  const cards = shown.map((g, i) => (
    <QuietCard
      key={g._id}
      game={g}
      where={q ? { audience: 'teachers', surface: 'search', position: i + 1 } : { audience: 'teachers', surface: 'moment', moment: moment.title, position: i + 1 }}
      canSave={canSave}
      card={q ? undefined : cardKey(g)}
      nudge={g === nudged}
    />
  ))
  const slot = showChallenge(page?.challenge) ? challengeSlot(shown.length, wide, !!q) : null
  if (slot !== null && page?.challenge) cards.splice(slot, 0, <ChallengeCard key="challenge" data={page.challenge} audience="teachers" />)

  return (
    <div className="quiet" style={{ '--accent': 'var(--teacher)', '--accent-light': 'var(--teacher-light)' } as React.CSSProperties}>
      <Header current="teachers" ideasLabel={ideas?.navLabel} quiet />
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
            <MomentTabs
              moments={moments}
              open={open}
              pick={(i) => {
                if (i === open) return
                setOpen(i)
                notePicked()
                track('moment_opened', { moment: moments[i].title, position: i + 1 })
              }}
            />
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

          {q ? (
            shown.length ? (
              <div className="cards">{cards}</div>
            ) : (
              <p className="empty">{named.length ? 'No games with that name match those filters.' : 'No games with that name yet.'}</p>
            )
          ) : (
            moment && (
              <div id={MOMENT_PANEL} role="tabpanel" aria-labelledby={tabId(moment._id)}>
                <h2 className="sr-only">{moment.title}</h2>
                {shown.length ? <div className="cards">{cards}</div> : <p className="empty sm">No games in this moment match those filters.</p>}
              </div>
            )
          )}
          <BackToTop />
        </div>
      </main>
      <NudgeStatus name={nudged?.name} />
      {ideas && <IdeaStrip heading={ideas.heading} cards={ideas.strip} allLink />}
      <BrandsPanel brands={data.brands} page="teachers" />
      {savedList && <SavedList audience="teachers" games={allGames} all={savedList.games} quiet />}
    </div>
  )
}
