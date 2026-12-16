import { timingSafeEqual } from 'crypto'
import { callbackSignature } from '@/lib/fulfillment/prodigi-tracking'
import { prodigiApiKey } from '@/lib/fulfillment/prodigi-env'
import { orderRefFor } from '@/lib/order-ref'
import { variantLabel } from '@/lib/types'
import type { StatusOrder } from '@/lib/order-status'

// The black-and-white packing slip Prodigi prints and packs with each order (its
// branding.packing_slip_bw insert, free in black and white). It is a thank-you note more than a
// delivery note: care and hanging notes for what is in the parcel, how to reach us, and the
// order in one line at the foot. Prodigi fetches it from the site when it makes the order,
// so the link is public: it carries the Stripe session id and an HMAC of it, as the order's
// tracking callback does, so nobody can fetch another order's slip. Like the order page, it
// shows what was bought and nothing about the customer: no name, address or prices, so it
// suits a gift too.
//
// Off unless PRODIGI_PACKING_SLIP=true, as Prodigi may need branding switched on for the
// account (Settings → Branding in its dashboard).

export const PACKING_SLIP_PATH = '/api/packing-slip'

// Signed apart from the tracking callback, so neither link's signature opens the other.
const signed = (sessionId: string, apiKey: string) => callbackSignature(`packing-slip:${sessionId}`, apiKey)

/** The slip's link for a Prodigi order, or undefined when slips are off or the site has no public https address. */
export function packingSlipUrl(sessionId: string): string | undefined {
  const site = process.env.NEXT_PUBLIC_SITE_URL
  const apiKey = prodigiApiKey()
  if (process.env.PRODIGI_PACKING_SLIP !== 'true' || !site || !apiKey || !site.startsWith('https://')) return undefined
  const url = new URL(PACKING_SLIP_PATH, site)
  url.searchParams.set('ref', sessionId)
  url.searchParams.set('sig', signed(sessionId, apiKey))
  return url.toString()
}

export function verifyPackingSlip(ref: string | null, sig: string | null): boolean {
  const apiKey = prodigiApiKey()
  if (!apiKey || !ref || !sig) return false
  const expected = Buffer.from(signed(ref, apiKey))
  const given = Buffer.from(sig)
  return expected.length === given.length && timingSafeEqual(expected, given)
}

export interface PackingSlip {
  ref: string
  date?: string
  /** Paid with a Stripe test card: printed on the slip, so a test parcel is never mistaken for a sale. */
  test: boolean
  lines: { qty: number; title: string; option: string }[]
  /** Which care notes apply: something framed (hanging, the acrylic front), something unframed (handling). */
  framed: boolean
  unframed: boolean
}

/** What goes on the slip, from the order record. */
export function packingSlipFor(order: Pick<StatusOrder, 'sessionId' | 'createdAt' | 'items'>): PackingSlip {
  const placed = order.createdAt ? new Date(order.createdAt) : undefined
  return {
    ref: orderRefFor(order.sessionId),
    date: placed && !Number.isNaN(placed.getTime())
      ? placed.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/London' })
      : undefined,
    test: order.sessionId.startsWith('cs_test_'),
    lines: (order.items ?? []).map(item => ({ qty: item.qty, title: item.photoTitle, option: variantLabel(item) })),
    framed: (order.items ?? []).some(item => item.frame !== 'Unframed'),
    unframed: (order.items ?? []).some(item => item.frame === 'Unframed'),
  }
}
