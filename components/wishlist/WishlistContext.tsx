'use client'

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore } from 'react'
import { createLocalStore } from '@/lib/local-store'

interface WishlistContextValue {
  ids: string[]
  toggle: (photoId: string) => void
  has: (photoId: string) => boolean
}

const WishlistContext = createContext<WishlistContextValue | null>(null)

const EMPTY: string[] = []

const store = createLocalStore<string[]>('archiveone-wishlist', EMPTY, raw =>
  Array.isArray(raw) ? raw.filter((id): id is string => typeof id === 'string') : EMPTY
)

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const ids = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot)

  const toggle = useCallback((photoId: string) => {
    store.set(prev => (prev.includes(photoId) ? prev.filter(id => id !== photoId) : [...prev, photoId]))
  }, [])

  const value = useMemo(() => ({ ids, toggle, has: (id: string) => ids.includes(id) }), [ids, toggle])

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>
}

export function useWishlist() {
  const ctx = useContext(WishlistContext)
  if (!ctx) throw new Error('useWishlist must be used within WishlistProvider')
  return ctx
}
