'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { BackToTop } from './BackToTop'
import { BrandsPanel } from './BrandsPanel'
import { ChallengeBanner, ChallengeCard, showChallenge } from './ChallengeBanner'
import { ParentGameCard } from './GameBits'
import { Header } from './Header'
import { Highlight } from './Highlight'
import { SaveButton } from './saved/SaveButton'
import { SavedList } from './saved/SavedList'
import { IdeaStrip } from './ideas/IdeaStrip'
import { useFilterPanel, useKeepBar } from './library-hooks'
import { Nudge, NudgeStatus } from './quiet/Nudge'
import { SearchParents } from './quiet/SearchParents'
import { Steps } from './quiet/Steps'
import { StepsTop } from './quiet/StepsTop'
import { NO_CARDS, noteFiltered, useListVisit } from './quiet/visit'
import { canKeepList } from './saved/store'
import { useMedia } from './useMedia'
import type { IdeasForPage } from './ideas/load'
import type { SavedListData } from './saved/load'
import { notePageLayout, track } from '@/lib/analytics'
import { ABOVE_PHONE, SIDEBAR } from '@/lib/breakpoints'
import {
  COLLAPSED_COUNT,
  collapsedOptions,
  collapsible,
  matchesSelection,
  optionCount,
  optionsNoun,
  parentGroups,
  parentsLibrary,
  type FacetKey,
  type Selection,
} from '@/lib/derive'
import { challengeSlot, isStepsPage, pageLayout, showsNudge, showsSteps } from '@/lib/page-layout'
import { cardKey } from '@/lib/quiet'
import type { AudienceGame, ParentsData } from '@/sanity/types'

type Props = { data: ParentsData; savedList?: SavedListData; ideas?: IdeasForPage }

/** The Parents page in the layout Studio asks for. "Search in the middle" (round 28) is its own view; the others are below. */
export function ParentsView(props: Props) {
  const layout = pageLayout(props.data.page?.layout)
  if (layout === 'searchFirst') return <SearchParents {...props} />
  return <Library {...props} />
}

function Library({ data, savedList, ideas }: Props) {
  const { page } = data
  // Round 23: "Page layout" in Studio. Classic (empty) is the page as before; games first moves the Challenge into the
  // list. Events sent from this page carry it as `layout` (lib/analytics.ts), so it is noted before any of them.
  const layout = pageLayout(page?.layout)
  const stepsPage = isStepsPage(layout) ? layout : null
  const classic = layout === 'classic'
  // Round 27: the steps and the nudge in "Games first", each with its own switch. Without a saved list there is neither.
  // A browser that cannot keep a list gets the subline back once the page hydrates; its events never say `steps`.
  // Round 29: "Steps as one line" and "Steps are the header" always have both, and never say `steps`.
  const stepsOn = !!savedList && (!!stepsPage || showsSteps(page))
  const nudgeOn = !!savedList && (!!stepsPage || showsNudge(page))
  notePageLayout('parents', layout, stepsOn && !stepsPage && canKeepList())
  const space = 'clamp(24px,3vw,32px)'
  // Every layout here but classic: the Challenge card comes after the 6th game from 641px, after the 4th up to 640px (lib/page-layout.ts).
  // The server renders it after the 6th; on a phone it moves up as the page hydrates, far below the first screen.
  const wide = useMedia(ABOVE_PHONE, true)
  // Featured (for parents) first, then A to Z, with the parents overrides folded in (lib/derive.ts; the page's
  // structured data lists the games in this same order).
  const games = useMemo(() => parentsLibrary(data.games), [data.games])
  const groups = useMemo(() => parentGroups(data.skills || [], games), [data.skills, games])
  const [sel, setSel] = useState<Selection>({})
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  // Up to 860px (lib/breakpoints.ts) the filters open as a full-screen panel from the "Filters" button. From 861px
  // they are the sidebar and the panel state is never set.
  const [panelOpen, setPanelOpen] = useState(false)
  // Round 18: which long groups ("Thinking skill") show all their options in the sidebar. Collapsed on every load.
  const [expanded, setExpanded] = useState<Partial<Record<FacetKey, boolean>>>({})
  const toggleRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const filtersBarRef = useRef<HTMLDivElement>(null)
  const moreRefs = useRef<Partial<Record<FacetKey, HTMLButtonElement | null>>>({})

  // The bar that sticks keeps its place on the screen when the list changes. From 861px that is the search bar (the
  // search box, the count and the chips); from 641 to 860px, where the filters are in the panel, the "Filters" bar.
  const beforeChange = useKeepBar(() => (window.matchMedia(SIDEBAR).matches ? barRef.current : filtersBarRef.current))

  // Round 18, from 861px: the sidebar is never taller than the screen and scrolls inside itself (app/globals.css).
  // While there are options below what it shows, `data-more` puts a white fade over its foot. A classic (not overlay)
  // scroll bar gets its own room to the right of the sidebar (--filters-sb, its width), so the text does not move when
  // one appears. Measured after a scroll, and after any change in the sidebar's size or its content's (a group
  // expanded, the screen resized, the font loaded); in the next frame, so that the width it sets is not measured in
  // the same pass.
  useEffect(() => {
    const aside = panelRef.current
    if (!aside) return
    const update = () => {
      aside.toggleAttribute('data-more', aside.scrollHeight - aside.scrollTop - aside.clientHeight > 1)
      aside.style.setProperty('--filters-sb', `${aside.offsetWidth - aside.clientWidth}px`)
    }
    let frame = 0
    const later = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(update)
    }
    const sizes = new ResizeObserver(later)
    sizes.observe(aside)
    for (const child of aside.children) sizes.observe(child)
    aside.addEventListener('scroll', update, { passive: true })
    update()
    return () => {
      cancelAnimationFrame(frame)
      sizes.disconnect()
      aside.removeEventListener('scroll', update)
    }
  }, [])

  useFilterPanel(panelOpen, () => setPanelOpen(false), panelRef, toggleRef, SIDEBAR)

  // The search box narrows everything, counts included. Within the filters: OR within a group, AND across groups.
  const named = useMemo(() => (q ? games.filter((g: AudienceGame) => g.name.toLowerCase().includes(q)) : games), [games, q])

  // Ticking or unticking an option (in the panel, or the × of its chip) is the `filter_applied` event (round 14).
  // `results_count` is the games shown after the change.
  const toggle = (group: FacetKey, value: string) => {
    beforeChange()
    const cur = sel[group] || []
    const selected = !cur.includes(value)
    const next = { ...sel, [group]: selected ? [...cur, value] : cur.filter((x) => x !== value) }
    setSel(next)
    noteUse()
    const gr = groups.find((g) => g.key === group)
    track('filter_applied', {
      page: 'parents',
      group: gr?.label,
      value: gr?.options.find((o) => o.value === value)?.label,
      selected,
      results_count: named.filter((g) => matchesSelection(g, groups, next)).length,
    })
  }

  const results = useMemo(() => named.filter((g) => matchesSelection(g, groups, sel)), [named, groups, sel])
  const nudgeable = useMemo(() => (!nudgeOn ? null : q ? NO_CARDS : new Map(results.map((g) => [cardKey('parents', g), g]))), [nudgeOn, q, results])
  const { canSave, visit, nudged, listed } = useListVisit('parents', games, savedList, nudgeable, stepsOn || nudgeOn)
  const steps = stepsOn && canSave
  // Round 29: a filter or the search used ticks step 1 ("Filter by age or skill"), but not in "Games first".
  const noteUse = () => {
    if (stepsPage && steps) noteFiltered()
  }
  const active = groups.flatMap((gr) =>
    (sel[gr.key] || []).map((value) => ({
      group: gr.key,
      value,
      label: gr.options.find((o) => o.value === value)?.label || '',
    })),
  )
  const hasFilters = active.length > 0 || !!q

  // The game cards, with the Challenge card (not in classic) at its place among the games shown: one copy, placed in the
  // markup, so the Tab order and screen readers follow what is on screen. Not shown while a search text is entered.
  const cards = results.map((g, i) => (
    <ParentGameCard
      key={g._id}
      game={g}
      where={{ audience: 'parents', surface: 'library', position: i + 1 }}
      save={savedList ? <SaveButton game={g} where={{ audience: 'parents', surface: 'library' }} nudge={g === nudged} /> : undefined}
      card={nudgeOn && !q ? cardKey('parents', g) : undefined}
      nudge={g === nudged ? <Nudge /> : undefined}
    />
  ))
  const slot = !classic && showChallenge(page?.challenge) ? challengeSlot(results.length, wide, !!q) : null
  if (slot !== null && page?.challenge) cards.splice(slot, 0, <ChallengeCard key="challenge" data={page.challenge} audience="parents" />)
  const clearAll = () => {
    beforeChange()
    setSel({})
    setQuery('')
  }

  return (
    <div className={stepsPage ? 'steps-page parents' : undefined} style={{ '--accent': 'var(--parent)', '--accent-light': 'var(--parent-light)' } as React.CSSProperties}>
      <Header current="parents" ideasLabel={ideas?.navLabel} />

      {stepsPage ? (
        <StepsTop layout={stepsPage} audience="parents" page={page} steps={steps} visit={visit} listed={listed} />
      ) : (
        <section className="wrap hero">
          <h1>
            <Highlight text={page?.headline} highlight={page?.highlight} />
          </h1>
          {steps ? <Steps layout="gamesFirst" audience="parents" page={page} visit={visit} listed={listed} /> : page?.subline && <p>{page.subline}</p>}
        </section>
      )}

      {classic && (
        <div className="wrap" style={{ paddingTop: space }}>
          <ChallengeBanner data={page?.challenge} audience="parents" />
        </div>
      )}

      <main className="wrap lib" style={{ paddingBlock: `${space} clamp(64px,8vw,112px)` }}>
        <aside
          id="filters-panel"
          ref={panelRef}
          className={`filters${panelOpen ? ' open' : ''}`}
          aria-label="Filters"
          role={panelOpen ? 'dialog' : undefined}
          aria-modal={panelOpen ? true : undefined}
        >
          <div className="filters-head">
            <h2>Filters</h2>
            {hasFilters && (
              <button className="link-btn" onClick={clearAll}>
                Clear all
              </button>
            )}
          </div>
          {groups.map((gr) => {
            // Round 18: in the sidebar a long group shows its first four options, then "Show all N"; the rest follow
            // the button and show when it is pressed. While collapsed, a ticked option beyond the four still shows
            // (lib/derive.ts). Which ones are hidden is CSS (`.fgroup.collapsed .fopt-more`), only from 861px: the
            // panel lists every option and has no button.
            const long = collapsible(gr.options)
            const open = !!expanded[gr.key]
            const shown = new Set(collapsedOptions(gr.options, sel[gr.key]).map((o) => o.value))
            const option = (o: (typeof gr.options)[number], i: number) => {
              const on = !!sel[gr.key]?.includes(o.value)
              const count = optionCount(named, groups, sel, gr.key, o.value)
              return (
                <button
                  key={o.value}
                  className={`fopt${shown.has(o.value) ? '' : ' fopt-more'}`}
                  aria-pressed={on}
                  disabled={!on && count === 0}
                  onClick={() => {
                    // Unticking an option that only shows because it is ticked hides it: focus goes to the button
                    // just above it instead of being lost. (In the panel the button is not shown and this does nothing.)
                    const hides = long && !open && on && i >= COLLAPSED_COUNT
                    toggle(gr.key, o.value)
                    if (hides) moreRefs.current[gr.key]?.focus()
                  }}
                >
                  <span className="fbox" aria-hidden="true">
                    <span />
                  </span>
                  <span className="fname">{o.label}</span>
                  <span className="fcount">{count}</span>
                </button>
              )
            }
            return (
              <fieldset key={gr.key} className={`fgroup${long && !open ? ' collapsed' : ''}`}>
                <legend>{gr.label}</legend>
                {long ? (
                  <>
                    {gr.options.slice(0, COLLAPSED_COUNT).map((o, i) => option(o, i))}
                    <button
                      ref={(el) => {
                        moreRefs.current[gr.key] = el
                      }}
                      type="button"
                      className="link-btn fmore"
                      aria-expanded={open}
                      onClick={() => setExpanded((x) => ({ ...x, [gr.key]: !open }))}
                    >
                      {open ? 'Show fewer' : `Show all ${gr.options.length}`}
                      <span className="sr-only"> {optionsNoun(gr)}</span>
                    </button>
                    {gr.options.slice(COLLAPSED_COUNT).map((o, i) => option(o, i + COLLAPSED_COUNT))}
                  </>
                ) : (
                  gr.options.map((o, i) => option(o, i))
                )}
              </fieldset>
            )
          })}
          <div className="filters-foot">
            <button type="button" className="filters-show" onClick={() => setPanelOpen(false)}>
              Show {results.length === 1 ? '1 game' : `${results.length} games`}
            </button>
          </div>
        </aside>

        <div className="results to-top-area">
          {/* From 861px the search box and the count with its chips stay at the top of the screen, as one bar
              (rounds 17 and 18). Up to 860px the bar is `display: contents`, so only "Filters" sticks, as on phones. */}
          <div ref={barRef} className="results-bar">
            <label className="search lg">
              <span className="search-icon" aria-hidden="true">
                <span />
              </span>
              <span className="sr-only">Search games by name</span>
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  beforeChange()
                  setQuery(e.target.value)
                  if (e.target.value.trim()) noteUse()
                }}
                placeholder={page?.searchPlaceholder || 'Search games by name'}
              />
            </label>

            <div ref={filtersBarRef} className="filters-bar">
              <button
                ref={toggleRef}
                type="button"
                className={`filters-toggle${active.length ? ' on' : ''}`}
                aria-haspopup="dialog"
                aria-expanded={panelOpen}
                aria-controls="filters-panel"
                onClick={() => setPanelOpen(true)}
              >
                Filters{active.length ? ` · ${active.length}` : ''}
              </button>
            </div>

            <div className="chips" aria-live="polite">
              <strong>{results.length === 1 ? '1 game' : `${results.length} games`}</strong>
              {active.map((c) => (
                <button key={c.value} className="chip" onClick={() => toggle(c.group, c.value)} aria-label={`Remove ${c.label}`}>
                  {c.label} <span aria-hidden="true">×</span>
                </button>
              ))}
            </div>
          </div>

          {results.length ? (
            <div className="cards">{cards}</div>
          ) : (
            <div className="empty panel">
              <img src="/brand/mascot-parent.svg" alt="" width={72} style={{ transform: 'rotate(-8deg)' }} />
              <p style={{ fontSize: 19, fontWeight: 800 }}>{page?.emptyText || 'Nothing matches all of those.'}</p>
              <button className="btn-clear" onClick={clearAll}>
                Clear filters
              </button>
            </div>
          )}
          <BackToTop />
        </div>
      </main>
      {nudgeOn && <NudgeStatus name={nudged?.name} />}
      {ideas && <IdeaStrip heading={ideas.heading} cards={ideas.strip} allLink />}
      <BrandsPanel brands={data.brands} page="parents" />
      {savedList && <SavedList audience="parents" games={games} all={savedList.games} send={steps} />}
    </div>
  )
}
