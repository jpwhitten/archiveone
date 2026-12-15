'use client'

import { useSyncExternalStore } from 'react'
import { REGION_COOKIE, parseRegion, type DeliveryRegion } from '@/lib/delivery-region'

// The preview's region, read from the cookie the proxy sets. Pages render the rest-of-world
// frame on the server, then switch after hydration if the visitor is in North America.
const listeners = new Set<() => void>()

function read(): DeliveryRegion {
  const match = document.cookie.match(new RegExp(`(?:^|; )${REGION_COOKIE}=([^;]*)`))
  return parseRegion(match?.[1]) ?? 'world'
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function setDeliveryRegion(region: DeliveryRegion) {
  document.cookie = `${REGION_COOKIE}=${region}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`
  listeners.forEach(l => l())
}

export function useDeliveryRegion(): DeliveryRegion {
  return useSyncExternalStore(subscribe, read, () => 'world')
}
