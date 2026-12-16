import { createHmac, timingSafeEqual } from 'crypto'
import { prodigiApiKey, prodigiApiKeyName, prodigiBaseUrl } from './prodigi-env'

// Prodigi posts to an order's callbackUrl whenever the order changes (stage, shipment).
// The callback is treated only as a nudge: we never trust its body, we re-read the order
// from Prodigi with our API key. The URL carries the Stripe session id and an HMAC of it,
// so strangers cannot make the site look orders up.

export const PRODIGI_CALLBACK_PATH = '/api/webhooks/prodigi'

/** HMAC-SHA256 of the session id, keyed by the Prodigi API key in use — no extra secret to configure. */
export function callbackSignature(sessionId: string, apiKey: string): string {
  return createHmac('sha256', apiKey).update(sessionId).digest('hex')
}

/**
 * The per-order callback URL, or undefined when the site has no public https address
 * (local development) or no API key — the order is then simply created without one.
 */
export function prodigiCallbackUrl(sessionId: string): string | undefined {
  const site = process.env.NEXT_PUBLIC_SITE_URL
  const apiKey = prodigiApiKey()
  if (!site || !apiKey || !site.startsWith('https://')) return undefined
  const url = new URL(PRODIGI_CALLBACK_PATH, site)
  url.searchParams.set('ref', sessionId)
  url.searchParams.set('sig', callbackSignature(sessionId, apiKey))
  return url.toString()
}

export function verifyCallback(ref: string | null, sig: string | null): boolean {
  const apiKey = prodigiApiKey()
  if (!apiKey || !ref || !sig) return false
  const expected = Buffer.from(callbackSignature(ref, apiKey))
  const given = Buffer.from(sig)
  return expected.length === given.length && timingSafeEqual(expected, given)
}

// The parts of GET /Orders/{id} this site uses. Shape confirmed against sandbox orders.
export interface ProdigiShipment {
  id: string
  status?: string
  dispatchDate?: string
  carrier?: { name?: string; service?: string }
  tracking?: { number?: string; url?: string } | null
  items?: { itemId?: string }[]
}

export interface ProdigiOrder {
  id: string
  status?: { stage?: string }
  shipments?: ProdigiShipment[]
  items?: { id?: string; merchantReference?: string }[]
}

/** Reads one order from Prodigi. Returns null if Prodigi does not know the id. */
export async function fetchProdigiOrder(orderId: string): Promise<ProdigiOrder | null> {
  const apiKey = prodigiApiKey()
  if (!apiKey) throw new Error(`${prodigiApiKeyName()} not set`)
  const res = await fetch(`${prodigiBaseUrl()}/Orders/${encodeURIComponent(orderId)}`, {
    headers: { 'X-API-Key': apiKey },
    cache: 'no-store',
  })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Prodigi ${res.status} reading ${orderId}`)
  const data = (await res.json()) as { order?: ProdigiOrder }
  return data.order ?? null
}

/**
 * Which of our order lines a shipment contains. Lines were submitted with
 * merchantReference "<sessionId>-<index>", so the index comes back from that.
 */
export function shipmentLineIndexes(order: ProdigiOrder, shipment: ProdigiShipment): number[] {
  const indexes: number[] = []
  for (const { itemId } of shipment.items ?? []) {
    const ref = order.items?.find(i => i.id === itemId)?.merchantReference
    const m = ref?.match(/-(\d+)$/)
    if (m) indexes.push(Number(m[1]))
  }
  return indexes
}
