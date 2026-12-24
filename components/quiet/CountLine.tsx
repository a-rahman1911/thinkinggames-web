import type { FacetKey, FilterGroup, Selection } from '@/lib/derive'

/** The line above the games: how many there are, the filters that are on as chips with ×, and "Clear all" when there are any. */
export function CountLine({
  count,
  groups,
  sel,
  toggle,
  clear,
  children,
}: {
  count: number
  groups: FilterGroup[]
  sel: Selection
  toggle: (group: FacetKey, value: string) => void
  clear: () => void
  children?: React.ReactNode
}) {
  const active = groups.flatMap((gr) => (sel[gr.key] || []).map((value) => ({ group: gr.key, value, label: gr.options.find((o) => o.value === value)?.label || '' })))
  return (
    <div className="chips" aria-live="polite">
      <strong>{count === 1 ? '1 game' : `${count} games`}</strong>
      {active.map((c) => (
        <button key={c.value} type="button" className="chip" onClick={() => toggle(c.group, c.value)} aria-label={`Remove ${c.label}`}>
          {c.label} <span aria-hidden="true">×</span>
        </button>
      ))}
      {active.length > 0 && (
        <button type="button" className="link-btn" onClick={clear}>
          Clear all
        </button>
      )}
      {children}
    </div>
  )
}
