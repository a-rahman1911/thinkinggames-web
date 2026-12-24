'use client'

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { useFilterPanel } from '../library-hooks'
import { ABOVE_PHONE } from '@/lib/breakpoints'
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

/** The button that opens `QuietPanel`, with the number of filters on: "Filters · 2". */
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
 * The row above the games: the search box, then a button per filter group, each opening a small panel with the group's
 * options (from 641px); on phones one "Filters" button, which opens the full-screen panel (`QuietPanel`).
 * `single`: one choice per group (Teachers), so a button shows the choice itself; otherwise how many are ticked.
 */
export function QuietRow({
  query,
  onQuery,
  placeholder,
  panelOpen,
  openPanel,
  toggleRef,
  single,
  children,
  ...filters
}: Filters & {
  query: string
  onQuery: (q: string) => void
  placeholder: string
  panelOpen: boolean
  openPanel: () => void
  toggleRef: RefObject<HTMLButtonElement | null>
  single?: boolean
  children?: React.ReactNode
}) {
  const { groups, sel } = filters
  const [open, setOpen] = useState<FacetKey | null>(null)
  return (
    <div className="q-row">
      <SearchBox query={query} onQuery={onQuery} placeholder={placeholder} />
      <FiltersToggle on={ticked(filters)} panelOpen={panelOpen} openPanel={openPanel} toggleRef={toggleRef} />
      <div className="q-menus">
        {groups.map((g) => {
          const chosen = sel[g.key] || []
          const shows = single ? g.options.find((o) => o.value === chosen[0])?.label : chosen.length || undefined
          return (
            <Menu
              key={g.key}
              id={`filter-${g.key}`}
              label={g.label}
              shows={shows}
              long={g.options.length > 5}
              open={open === g.key}
              setOpen={(on) => setOpen((now) => (on ? g.key : now === g.key ? null : now))}
            >
              <Options {...filters} group={g} />
            </Menu>
          )
        })}
        {children}
      </div>
    </div>
  )
}

/** A filter group's button and its small panel. Esc or a click outside closes it, and focus returns to the button. */
function Menu({
  id,
  label,
  shows,
  long,
  open,
  setOpen,
  children,
}: {
  id: string
  label: string
  shows?: string | number
  long: boolean
  open: boolean
  setOpen: (on: boolean) => void
  children: React.ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      setOpen(false)
      button.current?.focus({ preventScroll: true })
    }
    const onClick = (e: MouseEvent) => {
      if (ref.current?.contains(e.target as Node)) return
      setOpen(false)
      // Focus goes back to the button, unless the click put it somewhere (the search box, another button).
      const now = document.activeElement
      if (!now || now === document.body || panel.current?.contains(now)) button.current?.focus({ preventScroll: true })
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('click', onClick)
    // The panel closes if the window gets as narrow as a phone, where the buttons are not shown.
    const wide = window.matchMedia(ABOVE_PHONE)
    const onNarrow = () => !wide.matches && setOpen(false)
    wide.addEventListener('change', onNarrow)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('click', onClick)
      wide.removeEventListener('change', onNarrow)
    }
  }, [open])

  // Under its button, moved left when it would reach past the row's right edge.
  useLayoutEffect(() => {
    const el = panel.current
    const row = ref.current?.closest('.q-row')
    if (!open || !el || !row) return
    el.style.left = '0px'
    el.style.left = `${Math.min(0, row.getBoundingClientRect().right - el.getBoundingClientRect().right)}px`
  }, [open])

  return (
    <div
      ref={ref}
      className="q-menu"
      // Tab out of the panel closes it.
      onBlur={(e) => open && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
    >
      <button ref={button} type="button" className={`q-menu-btn${shows ? ' on' : ''}`} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        {label}
        {shows ? ` · ${shows}` : ''} <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div ref={panel} id={id} className={`q-pop${long ? ' long' : ''}`} role="group" aria-label={label}>
          {children}
        </div>
      )}
    </div>
  )
}

/**
 * The full-screen filters panel on phones: the one the Parents page has in every layout, here on both pages.
 * `everyWidth` ("Search in the middle", round 28): it also opens on larger screens, on the right with the page dimmed
 * behind it, where a click outside closes it.
 */
export function QuietPanel({
  open,
  close,
  toggleRef,
  clear,
  results,
  everyWidth,
  ...filters
}: Filters & { everyWidth?: boolean; open: boolean; close: () => void; toggleRef: RefObject<HTMLButtonElement | null>; clear?: () => void; results: number }) {
  const panelRef = useRef<HTMLElement>(null)
  useFilterPanel(open, close, panelRef, toggleRef, everyWidth ? null : ABOVE_PHONE)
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
  if (!everyWidth) return panel
  return (
    <>
      {open && <div className="s-dim" onClick={close} />}
      {panel}
    </>
  )
}
