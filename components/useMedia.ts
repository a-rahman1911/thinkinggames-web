'use client'

import { useCallback, useSyncExternalStore } from 'react'

/**
 * Whether a media query matches, kept up to date as the window changes. On the server, and while the page hydrates,
 * it is `onServer`; the browser's own answer follows right after.
 */
export function useMedia(query: string, onServer: boolean): boolean {
  const subscribe = useCallback(
    (fn: () => void) => {
      const list = window.matchMedia(query)
      list.addEventListener('change', fn)
      return () => list.removeEventListener('change', fn)
    },
    [query],
  )
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => onServer,
  )
}
