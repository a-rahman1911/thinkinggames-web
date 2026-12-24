'use client'

import { useRef, type RefObject } from 'react'
import { useFilterPanel } from '../library-hooks'
import { SIDEBAR } from '@/lib/breakpoints'
import type { FacetKey, FilterGroup, Selection } from '@/lib/derive'

type Filters = {
  groups: FilterGroup[]
  sel: Selection
  toggle: (group: FacetKey, value: string) => void
  /** The number beside an option (Parents). Without it there are no numbers and every option can be pressed (Teachers). */
  count?: (group: FacetKey, value: string) => number
}

/** How many options are ticked, in all groups. */
export const ticked = ({ groups, sel }: Pick<Filters, 'groups' | 'sel'>) => groups.reduce((n, g) => n + (sel[g.key]?.length || 0), 0)

/** One group's options, as the Parents filters show them: a tick box, the name and the number of games. */
function Options({ group, sel, toggle, count }: Omit<Filters, 'groups'> & { group: FilterGroup }) {
  return (
    <>
      {group.options.map((o) => {
        const on = !!sel[group.key]?.includes(o.value)
        const n = count?.(group.key, o.value)
        return (
          <button key={o.value} type="button" className="fopt" aria-pressed={on} disabled={!on && n === 0} onClick={() => toggle(group.key, o.value)}>
            <span className="fbox" aria-hidden="true">
              <span />
            </span>
            <span className="fname">{o.label}</span>
            {n !== undefined && <span className="fcount">{n}</span>}
          </button>
        )
      })}
    </>
  )
}

export function SearchBox({ query, onQuery, placeholder }: { query: string; onQuery: (q: string) => void; placeholder: string }) {
  return (
    <label className="search">
      <span className="search-icon" aria-hidden="true">
        <span />
      </span>
      <span className="sr-only">Search games by name</span>
      <input type="search" value={query} onChange={(e) => onQuery(e.target.value)} placeholder={placeholder} />
    </label>
  )
}

/** The button that opens `FilterPanel`, with the number of filters on: "Filters · 2". */
export function FiltersToggle({
  label = 'Filters',
  on,
  panelOpen,
  openPanel,
  toggleRef,
}: {
  label?: string
  on: number
  panelOpen: boolean
  openPanel: () => void
  toggleRef: RefObject<HTMLButtonElement | null>
}) {
  return (
    <button ref={toggleRef} type="button" className={`q-toggle${on ? ' on' : ''}`} aria-haspopup="dialog" aria-expanded={panelOpen} aria-controls="filters-panel" onClick={openPanel}>
      {label}
      {on ? ` · ${on}` : ''}
    </button>
  )
}

/**
 * The filters panel: full screen, as the Parents page has it up to 860px in every layout. Used by the Teachers page of
 * "Steps as one line" and "Steps are the header" (it closes if the window grows wide enough for the gray bar), and by
 * "Search in the middle". `side` (that one): from 641px it opens on the right instead, with the page dimmed behind it,
 * where a click outside closes it.
 */
export function FilterPanel({
  open,
  close,
  toggleRef,
  clear,
  results,
  side,
  ...filters
}: Filters & { side?: boolean; open: boolean; close: () => void; toggleRef: RefObject<HTMLButtonElement | null>; clear?: () => void; results: number }) {
  const panelRef = useRef<HTMLElement>(null)
  useFilterPanel(open, close, panelRef, toggleRef, side ? null : SIDEBAR)
  const panel = (
    <aside
      id="filters-panel"
      ref={panelRef}
      className={`filters${open ? ' open' : ''}`}
      aria-label="Filters"
      role={open ? 'dialog' : undefined}
      aria-modal={open ? true : undefined}
    >
      <div className="filters-head">
        <h2>Filters</h2>
        {clear && (
          <button type="button" className="link-btn" onClick={clear}>
            Clear all
          </button>
        )}
      </div>
      {filters.groups.map((g) => (
        <fieldset key={g.key} className="fgroup">
          <legend>{g.label}</legend>
          <Options {...filters} group={g} />
        </fieldset>
      ))}
      <div className="filters-foot">
        <button type="button" className="filters-show" onClick={close}>
          Show {results === 1 ? '1 game' : `${results} games`}
        </button>
      </div>
    </aside>
  )
  if (!side) return panel
  return (
    <>
      {open && <div className="s-dim" onClick={close} />}
      {panel}
    </>
  )
}
