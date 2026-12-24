'use client'

// What the Parents and Teachers views do in every page layout. Taken out of components/ParentsView.tsx and
// TeachersView.tsx in round 26, unchanged, so that the quiet layout (components/quiet) uses the same code.

import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { searchQuery, track } from '@/lib/analytics'
import { ABOVE_PHONE } from '@/lib/breakpoints'

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Rounds 17 and 18, above 640px: a search typed or a filter changed leaves the bar that sticks at the top (`pick`)
 * where it is on the screen. While the bar is stuck at the top, that shows the new results from their start, right
 * under it. Without this the page would jump as the list changes (the browser keeps some card in place, or the page
 * runs out), or leave the new results out of sight above the bar. (The results column is at least a screen tall there,
 * so the page is always long enough for this.) Phones, and a change made while the bar is off the screen, are left
 * alone. Call the function it returns right before each change.
 */
export function useKeepBar(pick: () => HTMLElement | null): () => void {
  const keep = useRef<{ bar: HTMLElement; at: number } | null>(null)
  useLayoutEffect(() => {
    const k = keep.current
    if (!k) return
    keep.current = null
    // The bar's own place in the page, as if it did not stick (measured before the page is painted).
    k.bar.style.position = 'relative'
    const natural = window.scrollY + k.bar.getBoundingClientRect().top
    k.bar.style.position = ''
    window.scrollTo({ top: natural - k.at, behavior: 'instant' })
  })
  return () => {
    keep.current = null
    if (!window.matchMedia(ABOVE_PHONE).matches) return
    const bar = pick()
    const box = bar?.getBoundingClientRect()
    if (bar && box && box.bottom > 0 && box.top < window.innerHeight) keep.current = { bar, at: Math.max(0, box.top) }
  }
}

/**
 * The full-screen filters panel, while it is open: focus moves into it and is trapped there, Esc closes it, the page
 * behind does not scroll, and it closes if the window grows wide enough not to need it (`wideQuery`; null: never). Focus returns to
 * the toggle.
 */
export function useFilterPanel(
  open: boolean,
  close: () => void,
  panelRef: RefObject<HTMLElement | null>,
  toggleRef: RefObject<HTMLButtonElement | null>,
  wideQuery: string | null,
): void {
  useEffect(() => {
    if (!open) return
    const panel = panelRef.current
    if (!panel) return
    const focusables = () => [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.getClientRects().length > 0)
    focusables()[0]?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        close()
        return
      }
      if (e.key !== 'Tab') return
      const list = focusables()
      if (!list.length) return
      const i = list.indexOf(document.activeElement as HTMLElement)
      if (e.shiftKey && i <= 0) {
        e.preventDefault()
        list[list.length - 1].focus()
      } else if (!e.shiftKey && (i === -1 || i === list.length - 1)) {
        e.preventDefault()
        list[0].focus()
      }
    }
    const wide = wideQuery ? window.matchMedia(wideQuery) : null
    const onWide = () => wide?.matches && close()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', onKey)
    wide?.addEventListener('change', onWide)
    const toggle = toggleRef.current
    return () => {
      document.body.style.overflow = overflow
      document.removeEventListener('keydown', onKey)
      wide?.removeEventListener('change', onWide)
      toggle?.focus()
    }
  }, [open])
}

/** `search_performed` (Teachers): once per query, when typing has paused for a second and the query has 2 or more characters. */
export function useSearchPerformed(query: string, hits: number): void {
  const searched = useRef(new Set<string>())
  const hitCount = useRef(0)
  hitCount.current = hits
  useEffect(() => {
    const term = searchQuery(query)
    if (!term || searched.current.has(term)) return
    const t = setTimeout(() => {
      searched.current.add(term)
      track('search_performed', { query: term, results_count: hitCount.current })
    }, 1000)
    return () => clearTimeout(t)
  }, [query])
}
