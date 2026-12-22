'use client'

import { useLayoutEffect, useRef } from 'react'
import { PHONE_MAX } from '@/lib/breakpoints'
import { tabFit, tabForKey } from '@/lib/quiet'

export const MOMENT_PANEL = 'moment-panel'
export const tabId = (id: string) => `tab-${id}`

/**
 * The Teachers moments as tabs. Arrow keys, Home and End move between them; Enter, Space or a click picks one, so moving
 * past a tab does not count as opening it (`moment_opened`). On phones the row scrolls sideways, and its spacing is set
 * so that the edge of the screen cuts a tab (`tabFit` in lib/quiet.ts).
 */
export function MomentTabs({ moments, open, pick }: { moments: { _id: string; title: string }[]; open: number; pick: (i: number) => void }) {
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const list = ref.current
    if (!list) return
    let width = 0
    let begun = 0
    const fit = () => {
      width = window.innerWidth
      begun = 0
      list.style.removeProperty('--tab-gap')
      list.style.removeProperty('--tab-pad')
      if (width > PHONE_MAX) return
      const tabs = [...list.children] as HTMLElement[]
      const inset = parseFloat(getComputedStyle(list).paddingLeft)
      const space = (from: number) => {
        const labels = tabs.slice(from).map((t) => {
          const s = getComputedStyle(t)
          return t.getBoundingClientRect().width - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight)
        })
        const { gap, pad } = tabFit(labels, list.clientWidth - inset)
        list.style.setProperty('--tab-gap', `${gap}px`)
        list.style.setProperty('--tab-pad', `${pad}px`)
      }
      list.scrollLeft = 0
      space(0)
      // The chosen tab is in view: if it is not all there from the start, the row begins with it.
      const chosen = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true')
      const edge = list.getBoundingClientRect()
      if (chosen > 0 && tabs[chosen].getBoundingClientRect().right > edge.right - 8) {
        space(chosen)
        list.scrollLeft = tabs[chosen].getBoundingClientRect().left - edge.left - inset
      }
      begun = list.scrollLeft
    }
    fit()
    // Again when the width changes (a phone turned; not when only the browser's bars hide), and when the site's font
    // has loaded, unless the visitor has moved the row by then.
    const onResize = () => window.innerWidth !== width && fit()
    window.addEventListener('resize', onResize)
    let on = true
    document.fonts?.ready.then(() => on && list.scrollLeft === begun && fit())
    return () => {
      on = false
      window.removeEventListener('resize', onResize)
    }
  }, [])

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
