'use client'

import { useRef } from 'react'
import { useRowFit } from './useRowFit'
import { tabForKey } from '@/lib/quiet'

export const MOMENT_PANEL = 'moment-panel'
export const tabId = (id: string) => `tab-${id}`

/**
 * The Teachers moments as tabs. Arrow keys, Home and End move between them; Enter, Space or a click picks one, so moving
 * past a tab does not count as opening it (`moment_opened`). On phones the row scrolls sideways, and its spacing is set
 * so that the edge of the screen cuts a tab (./useRowFit.ts).
 */
export function MomentTabs({ moments, open, pick }: { moments: { _id: string; title: string }[]; open: number; pick: (i: number) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useRowFit(ref)

  return (
    <div
      ref={ref}
      className="q-tabs"
      role="tablist"
      aria-label="Class moments"
      onKeyDown={(e) => {
        const tabs = [...e.currentTarget.children] as HTMLElement[]
        const to = tabForKey(e.key, tabs.indexOf(document.activeElement as HTMLElement), tabs.length)
        if (to === null) return
        e.preventDefault()
        tabs[to].focus()
      }}
    >
      {moments.map((m, i) => (
        <button
          key={m._id}
          id={tabId(m._id)}
          type="button"
          role="tab"
          aria-selected={i === open}
          aria-controls={MOMENT_PANEL}
          tabIndex={i === open ? 0 : -1}
          onClick={(e) => {
            pick(i)
            // All of the picked tab in view. Only the row moves, never the page.
            const list = ref.current
            if (!list) return
            const t = e.currentTarget.getBoundingClientRect()
            const l = list.getBoundingClientRect()
            const by = t.left < l.left + 20 ? t.left - l.left - 20 : t.right > l.right - 20 ? t.right - l.right + 20 : 0
            if (by) list.scrollBy({ left: by, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
          }}
        >
          {m.title}
        </button>
      ))}
    </div>
  )
}
