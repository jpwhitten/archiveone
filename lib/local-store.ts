// A value kept in the browser's localStorage, read with React's useSyncExternalStore. The
// server, and the browser's first render, see the fallback; the saved value follows straight
// after hydration without an effect setting state. Other tabs' changes come through too.

export interface LocalStore<T> {
  subscribe: (onChange: () => void) => () => void
  getSnapshot: () => T
  getServerSnapshot: () => T
  set: (next: T | ((prev: T) => T)) => void
}

export function createLocalStore<T>(key: string, fallback: T, parse: (raw: unknown) => T): LocalStore<T> {
  const listeners = new Set<() => void>()
  // The snapshot must be the same object until the stored text changes.
  let cachedRaw: string | null | undefined
  let cached: T = fallback

  function read(): T {
    let raw: string | null = null
    try {
      raw = localStorage.getItem(key)
    } catch {
      return cached // storage blocked: keep what this tab has
    }
    if (raw === cachedRaw) return cached
    cachedRaw = raw
    try {
      cached = raw == null ? fallback : parse(JSON.parse(raw))
    } catch {
      cached = fallback
    }
    return cached
  }

  function emit() {
    listeners.forEach(l => l())
  }

  function onStorage(e: StorageEvent) {
    if (e.key === key || e.key === null) emit()
  }

  return {
    subscribe(onChange) {
      listeners.add(onChange)
      if (listeners.size === 1) window.addEventListener('storage', onStorage)
      return () => {
        listeners.delete(onChange)
        if (listeners.size === 0) window.removeEventListener('storage', onStorage)
      }
    },
    getSnapshot: read,
    getServerSnapshot: () => fallback,
    set(next) {
      const value = typeof next === 'function' ? (next as (prev: T) => T)(read()) : next
      const raw = JSON.stringify(value)
      try {
        localStorage.setItem(key, raw)
        cachedRaw = raw
      } catch {
        cachedRaw = undefined // not saved, but still shown in this tab
      }
      cached = value
      emit()
    },
  }
}
