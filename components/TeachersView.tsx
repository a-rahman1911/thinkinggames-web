'use client'

import { useMemo, useState } from 'react'
import { BackToTop } from './BackToTop'
import { BrandsPanel } from './BrandsPanel'
import { ChallengeBanner, ChallengeRow, showChallenge } from './ChallengeBanner'
import { TeacherGameRow } from './GameBits'
import { Header } from './Header'
import { Highlight } from './Highlight'
import { SaveButton } from './saved/SaveButton'
import { SavedList } from './saved/SavedList'
import { IdeaStrip } from './ideas/IdeaStrip'
import { useSearchPerformed } from './library-hooks'
import { Nudge, NudgeStatus } from './quiet/Nudge'
import { QuietTeachers } from './quiet/QuietTeachers'
import { SearchTeachers } from './quiet/SearchTeachers'
import { Steps } from './quiet/Steps'
import { NO_CARDS, notePicked, useListVisit } from './quiet/visit'
import { canKeepList } from './saved/store'
import type { IdeasForPage } from './ideas/load'
import type { SavedListData } from './saved/load'
import { notePageLayout, track } from '@/lib/analytics'
import { TEACHER_GROUPS, facetValues, sortGames, teacherMoments, type FacetKey, type FilterGroup } from '@/lib/derive'
import { pageLayout, showsNudge, showsSteps } from '@/lib/page-layout'
import { cardKey } from '@/lib/quiet'
import type { AudienceGame, TeachersData } from '@/sanity/types'

type Sel = Partial<Record<FacetKey, string | null>>

type Props = { data: TeachersData; savedList?: SavedListData; ideas?: IdeasForPage }

/** The Teachers page in the layout Studio asks for. "Quiet line" (round 26) and "Search in the middle" (round 28) are their own views; the other two are below. */
export function TeachersView(props: Props) {
  const layout = pageLayout(props.data.page?.layout)
  if (layout === 'quiet') return <QuietTeachers {...props} />
  if (layout === 'searchFirst') return <SearchTeachers {...props} />
  return <Moments {...props} />
}

function Moments({ data, savedList, ideas }: Props) {
  const { page } = data
  // Round 23: "Page layout" in Studio. Classic (empty) is the page as before; games first moves the Challenge to a row
  // after the moments. Events sent from this page carry it as `layout` (lib/analytics.ts), so it is noted before any.
  const layout = pageLayout(page?.layout)
  const gamesFirst = layout === 'gamesFirst'
  // Round 27: the steps and the nudge in "Games first", each with its own switch. Without a saved list there is neither.
  // A browser that cannot keep a list gets the subline back once the page hydrates; its events never say `steps`.
  const stepsOn = !!savedList && showsSteps(page)
  const nudgeOn = !!savedList && showsNudge(page)
  notePageLayout('teachers', layout, stepsOn && canKeepList())
  const space = 'clamp(24px,3vw,32px)'
  // Games inside a moment keep the order of the moment's games list (set by hand in Studio). lib/derive.ts; the
  // page's structured data lists the games in this same order.
  const moments = useMemo(() => teacherMoments(data.moments), [data.moments])
  // Search results: featured (for teachers) first, then A to Z.
  const allGames = useMemo(() => {
    const map = new Map<string, AudienceGame>()
    moments.forEach((m) => m.games.forEach((g) => map.set(g._id, g)))
    return sortGames([...map.values()])
  }, [moments])

  const [open, setOpen] = useState<number>((page?.defaultOpen ?? 1) - 1)
  const [query, setQuery] = useState('')
  const [sel, setSel] = useState<Sel>({})

  const groups = TEACHER_GROUPS
  const hasFilters = Object.values(sel).some(Boolean)
  // One choice per group; a game passes when it matches every chosen option.
  const passes = (s: Sel) => (g: AudienceGame) =>
    (Object.entries(s) as [FacetKey, string | null][]).every(([key, v]) => !v || facetValues(g, key).includes(v))
  const pass = passes(sel)

  const q = query.trim().toLowerCase()
  const named = q ? allGames.filter((g) => g.name.toLowerCase().includes(q)) : []
  const hits = named.filter(pass)

  // The rows that can show the nudge: the open moment's. A game in several moments has a row, and a key, in each.
  const nudgeable = useMemo(() => {
    if (!nudgeOn) return null
    const m = q ? undefined : moments[open]
    return m ? new Map(m.games.filter(passes(sel)).map((g) => [cardKey(m._id, g), g])) : NO_CARDS
  }, [nudgeOn, q, moments, open, sel])
  const { canSave, visit, nudged, listed } = useListVisit('teachers', allGames, savedList, nudgeable, stepsOn || nudgeOn)
  const steps = stepsOn && canSave

  // `filter_applied` (round 14). `results_count` is the games shown after the change: the search results while
  // searching, otherwise every game that is in a moment.
  const choose = (group: FilterGroup, option: { value: string; label: string }) => {
    const selected = sel[group.key] !== option.value
    const next = { ...sel, [group.key]: selected ? option.value : null }
    setSel(next)
    track('filter_applied', {
      page: 'teachers',
      group: group.label,
      value: option.label,
      selected,
      results_count: (q ? named : allGames).filter(passes(next)).length,
    })
  }

  useSearchPerformed(query, hits.length)

  return (
    <div style={{ '--accent': 'var(--teacher)', '--accent-light': 'var(--teacher-light)' } as React.CSSProperties}>
      <Header current="teachers" ideasLabel={ideas?.navLabel} />

      <section className="wrap hero">
        <h1>
          <Highlight text={page?.headline} highlight={page?.highlight} />
        </h1>
        {steps ? <Steps audience="teachers" page={page} visit={visit} listed={listed} /> : page?.subline && <p>{page.subline}</p>}
      </section>

      <main
        className="wrap"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 32,
          paddingBlock: `${space} clamp(64px,8vw,112px)`,
        }}
      >
        {!gamesFirst && <ChallengeBanner data={page?.challenge} audience="teachers" />}

        <section className="to-top-area" style={{ display: 'flex', flexDirection: 'column', gap: q ? 20 : 32 }}>
          {q ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }} aria-live="polite">
              <h2 style={{ fontSize: 'clamp(26px,3vw,36px)', fontWeight: 800, letterSpacing: '-.02em' }}>
                {hits.length === 1 ? '1 game matches' : `${hits.length} games match`}
              </h2>
              <button className="link-btn" style={{ fontSize: 15 }} onClick={() => setQuery('')}>
                Back to moments
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <h2 style={{ fontSize: 'clamp(30px,3.6vw,44px)', lineHeight: 1.08, fontWeight: 800, letterSpacing: '-.02em' }}>
                {page?.momentsHeading || "What's the moment?"}
              </h2>
              <p style={{ fontSize: 17, lineHeight: 1.5 }}>
                {page?.momentsSub || 'Open one to see its games. Narrow them all at once with the filters.'}
              </p>
            </div>
          )}

          {/* Search and filters for the whole page. It stays in place while searching, so the box keeps focus. */}
          <div className="toolbar">
            <label className="search">
              <span className="search-icon" aria-hidden="true">
                <span />
              </span>
              <span className="sr-only">Search games by name</span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={page?.searchPlaceholder || 'Search games by name'}
              />
            </label>
            {groups.map((g) => (
              <div key={g.key} className="seg" role="group" aria-label={g.label}>
                <span className="seg-label">{g.label}</span>
                <div className="seg-opts">
                  {g.options.map((o) => {
                    const on = sel[g.key] === o.value
                    return (
                      <button key={o.value} aria-pressed={on} onClick={() => choose(g, o)}>
                        {o.label}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
            {hasFilters && (
              <button className="link-btn" onClick={() => setSel({})}>
                Clear
              </button>
            )}
          </div>

          {q ? (
            hits.length ? (
              <div className="rows">
                {hits.map((g, i) => (
                  <TeacherGameRow
                    key={g._id}
                    game={g}
                    where={{ audience: 'teachers', surface: 'search', position: i + 1 }}
                    save={savedList ? <SaveButton game={g} where={{ audience: 'teachers', surface: 'search' }} /> : undefined}
                    meta={
                      'Good for ' +
                      moments
                        .filter((m) => m.games.some((x) => x._id === g._id))
                        .map((m) => m.title.toLowerCase())
                        .join(' · ')
                    }
                  />
                ))}
              </div>
            ) : (
              <p className="empty">{named.length ? 'No games with that name match those filters.' : 'No games with that name yet.'}</p>
            )
          ) : (
            <div className="moments">
              {moments.map((m, i) => {
                const isOpen = open === i
                const shown = m.games.filter(pass)
                const panelId = `moment-${m._id}`
                return (
                  <div key={m._id} className={`moment${isOpen ? ' open' : ''}${shown.length ? '' : ' none'}`}>
                    <h3 style={{ margin: 0 }}>
                      <button
                        className="moment-head"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => {
                          setOpen(isOpen ? -1 : i)
                          // `moment_opened`: only when a visitor opens one, so not for the one open on arrival.
                          if (!isOpen) track('moment_opened', { moment: m.title, position: i + 1 })
                          // Round 27: it ticks step 1 ("Pick a moment").
                          if (!isOpen && steps) notePicked()
                        }}
                      >
                        <span style={{ minWidth: 0 }}>
                          <span className="moment-title">{m.title}</span>
                          {m.blurb && <span className="moment-blurb">{m.blurb}</span>}
                        </span>
                        <span className="moment-count">
                          {shown.length} {shown.length === 1 ? 'game' : 'games'}
                        </span>
                        <span className="moment-icon" aria-hidden="true">
                          {isOpen ? '−' : '+'}
                        </span>
                      </button>
                    </h3>
                    {isOpen && (
                      <div id={panelId} className="moment-body">
                        {shown.length ? (
                          <div className="rows">
                            {shown.map((g, j) => (
                              <TeacherGameRow
                                key={g._id}
                                game={g}
                                where={{ audience: 'teachers', surface: 'moment', moment: m.title, position: j + 1 }}
                                save={savedList ? <SaveButton game={g} where={{ audience: 'teachers', surface: 'moment' }} nudge={g === nudged} /> : undefined}
                                card={nudgeOn ? cardKey(m._id, g) : undefined}
                                nudge={g === nudged ? <Nudge /> : undefined}
                              />
                            ))}
                          </div>
                        ) : (
                          <p className="empty sm">No games in this moment match those filters.</p>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
              {/* Games first (round 23): the Challenge, after the moments; only here, not with the search results. */}
              {gamesFirst && showChallenge(page?.challenge) && <ChallengeRow data={page.challenge} audience="teachers" />}
            </div>
          )}
          <BackToTop />
        </section>
      </main>
      {nudgeOn && <NudgeStatus name={nudged?.name} />}
      {ideas && <IdeaStrip heading={ideas.heading} cards={ideas.strip} allLink />}
      <BrandsPanel brands={data.brands} page="teachers" />
      {savedList && <SavedList audience="teachers" games={allGames} all={savedList.games} send={steps} />}
    </div>
  )
}
