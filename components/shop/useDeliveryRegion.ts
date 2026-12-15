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

// Every preview, the product page's note and the footer switch read the same cookie, so a
// change in any of them redraws them all. Coming back to the tab (the region may have been
// changed in another one) or to a page restored by the back button reads it again too.
function subscribe(listener: () => void) {
  listeners.add(listener)
  window.addEventListener('focus', listener)
  window.addEventListener('pageshow', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('focus', listener)
    window.removeEventListener('pageshow', listener)
  }
}

export function setDeliveryRegion(region: DeliveryRegion) {
  document.cookie = `${REGION_COOKIE}=${region}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`
  listeners.forEach(l => l())
}

export function useDeliveryRegion(): DeliveryRegion {
  return useSyncExternalStore(subscribe, read, () => 'world')
}
