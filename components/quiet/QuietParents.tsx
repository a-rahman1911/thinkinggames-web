'use client'

import { useMemo, useRef, useState } from 'react'
import { BackToTop } from '../BackToTop'
import { BrandsPanel } from '../BrandsPanel'
import { ChallengeCard, showChallenge } from '../ChallengeBanner'
import { Header } from '../Header'
import { IdeaStrip } from '../ideas/IdeaStrip'
import type { IdeasForPage } from '../ideas/load'
import { useKeepBar } from '../library-hooks'
import type { SavedListData } from '../saved/load'
import { SavedList } from '../saved/SavedList'
import { useSaved } from '../saved/store'
import { useMedia } from '../useMedia'
import { NudgeStatus, QuietCard } from './QuietCard'
import { QuietPanel, QuietRow } from './QuietFilters'
import { QuietTop } from './QuietTop'
import { useVisit } from './visit'
import { notePageLayout, track } from '@/lib/analytics'
import { ABOVE_PHONE } from '@/lib/breakpoints'
import { matchesSelection, optionCount, parentGroups, parentsLibrary, type FacetKey, type Selection } from '@/lib/derive'
import { challengeSlot } from '@/lib/page-layout'
import type { AudienceGame, ParentsData } from '@/sanity/types'

const cardKey = (g: AudienceGame) => `parents/${g._id}`
const NONE = new Map<string, AudienceGame>()

/** The Parents page in the quiet layout (round 26). The games, filters, counts and events are the library's (../ParentsView.tsx). */
export function QuietParents({ data, savedList, ideas }: { data: ParentsData; savedList?: SavedListData; ideas?: IdeasForPage }) {
  const { page } = data
  notePageLayout('parents', 'quiet')
  const wide = useMedia(ABOVE_PHONE, true)
  const games = useMemo(() => parentsLibrary(data.games), [data.games])
  const groups = useMemo(() => parentGroups(data.skills || [], games), [data.skills, games])
  const [sel, setSel] = useState<Selection>({})
  const [query, setQuery] = useState('')
  const [panelOpen, setPanelOpen] = useState(false)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const beforeChange = useKeepBar(() => barRef.current)

  const q = query.trim().toLowerCase()
  const named = useMemo(() => (q ? games.filter((g) => g.name.toLowerCase().includes(q)) : games), [games, q])
  const results = useMemo(() => named.filter((g) => matchesSelection(g, groups, sel)), [named, groups, sel])

  const saved = useSaved()
  const canSave = !!savedList && saved.available
  const nudgeable = useMemo(() => (canSave && !q ? new Map(results.map((g) => [cardKey(g), g])) : NONE), [canSave, q, results])
  const visit = useVisit('parents', nudgeable, saved.ids)
  const nudged = visit.showing && !saved.ids.includes(visit.showing.game) ? nudgeable.get(visit.showing.card) : undefined
  const listed = useMemo(() => {
    const known = new Set([...games, ...(savedList?.games || [])].map((g) => g._id))
    return saved.ids.filter((id) => known.has(id)).length
  }, [games, savedList, saved.ids])

  const toggle = (group: FacetKey, value: string) => {
    beforeChange()
    const cur = sel[group] || []
    const selected = !cur.includes(value)
    const next = { ...sel, [group]: selected ? [...cur, value] : cur.filter((x) => x !== value) }
    setSel(next)
    const gr = groups.find((g) => g.key === group)
    track('filter_applied', {
      page: 'parents',
      group: gr?.label,
      value: gr?.options.find((o) => o.value === value)?.label,
      selected,
      results_count: named.filter((g) => matchesSelection(g, groups, next)).length,
    })
  }
  const clearAll = () => {
    beforeChange()
    setSel({})
    setQuery('')
  }
  const active = groups.flatMap((gr) =>
    (sel[gr.key] || []).map((value) => ({ group: gr.key, value, label: gr.options.find((o) => o.value === value)?.label || '' })),
  )
  const filters = { groups, sel, toggle, count: (group: FacetKey, value: string) => optionCount(named, groups, sel, group, value) }

  const cards = results.map((g, i) => (
    <QuietCard
      key={g._id}
      game={g}
      where={{ audience: 'parents', surface: 'library', position: i + 1 }}
      canSave={canSave}
      card={q ? undefined : cardKey(g)}
      nudge={g === nudged}
    />
  ))
  const slot = showChallenge(page?.challenge) ? challengeSlot(results.length, wide, !!q) : null
  if (slot !== null && page?.challenge) cards.splice(slot, 0, <ChallengeCard key="challenge" data={page.challenge} audience="parents" />)

  return (
    <div className="quiet" style={{ '--accent': 'var(--parent)', '--accent-light': 'var(--parent-light)' } as React.CSSProperties}>
      <Header current="parents" ideasLabel={ideas?.navLabel} quiet />
      <QuietTop audience="parents" page={page} steps={canSave} opened={visit.opened} listed={listed} />

      <main className="wrap q-main">
        <QuietPanel
          {...filters}
          open={panelOpen}
          close={() => setPanelOpen(false)}
          toggleRef={toggleRef}
          clear={active.length || q ? clearAll : undefined}
          results={results.length}
        />
        <div className="results to-top-area">
          <div ref={barRef} className="q-bar">
            <QuietRow
              {...filters}
              query={query}
              onQuery={(v) => {
                beforeChange()
                setQuery(v)
              }}
              placeholder={wide ? page?.searchPlaceholder || 'Search games by name' : 'Search games'}
              panelOpen={panelOpen}
              openPanel={() => setPanelOpen(true)}
              toggleRef={toggleRef}
            />
          </div>
          <div className="chips" aria-live="polite">
            <strong>{results.length === 1 ? '1 game' : `${results.length} games`}</strong>
            {active.map((c) => (
              <button key={c.value} type="button" className="chip" onClick={() => toggle(c.group, c.value)} aria-label={`Remove ${c.label}`}>
                {c.label} <span aria-hidden="true">×</span>
              </button>
            ))}
            {active.length > 0 && (
              <button type="button" className="link-btn" onClick={clearAll}>
                Clear all
              </button>
            )}
          </div>

          <h2 className="sr-only">Games</h2>
          {results.length ? (
            <div className="cards">{cards}</div>
          ) : (
            <div className="empty panel">
              <img src="/brand/mascot-parent.svg" alt="" width={72} style={{ transform: 'rotate(-8deg)' }} />
              <p style={{ fontSize: 19, fontWeight: 800 }}>{page?.emptyText || 'Nothing matches all of those.'}</p>
              <button type="button" className="btn-clear" onClick={clearAll}>
                Clear filters
              </button>
            </div>
          )}
          <BackToTop />
        </div>
      </main>
      <NudgeStatus name={nudged?.name} />
      {ideas && <IdeaStrip heading={ideas.heading} cards={ideas.strip} allLink />}
      <BrandsPanel brands={data.brands} page="parents" />
      {savedList && <SavedList audience="parents" games={games} all={savedList.games} quiet />}
    </div>
  )
}
