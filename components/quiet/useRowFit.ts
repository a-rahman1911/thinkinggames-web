'use client'

import { useLayoutEffect, type RefObject } from 'react'
import { PHONE_MAX } from '@/lib/breakpoints'
import { tabFit } from '@/lib/quiet'

/**
 * A `.q-tabs` row on phones, where it scrolls sideways: spaces its buttons so that the edge of the screen cuts one (`tabFit`
 * in lib/quiet.ts), and starts with the chosen tab in view. Used by the Teachers moments, and since round 28 by the ages.
 */
export function useRowFit(ref: RefObject<HTMLDivElement | null>): void {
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
}
