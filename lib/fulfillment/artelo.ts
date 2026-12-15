import { arteloSpecFor } from './artelo-catalog'
import { variantLabel } from '@/lib/types'
import type { FulfilmentOrder, FulfilmentProvider, FulfilmentResult } from './types'

// Artelo's Open API (docs: www.artelo.com/artelo-api/documentation). It moved from artelo.io to
// artelo.com; the old address redirects, and a redirected POST arrives as a GET without the key.
// Checked against Artelo's price check (orders/price-check) on 2026-12-15.
const BASE = 'https://www.artelo.com/api/open'

// Artelo caps its order and item references at 40 characters; Stripe session ids are longer.
// Their tail is the random part, so it stays unique.
const REF_MAX = 40
const orderRef = (sessionId: string) => sessionId.slice(-REF_MAX)
const itemRef = (sessionId: string, i: number) => `${sessionId.slice(-(REF_MAX - 4))}-${i}`

/**
 * Returns a human-readable reason the order cannot be submitted to Artelo,
 * or null if every line is mappable and has a print master.
 */
export function unfulfillableReason(order: FulfilmentOrder): string | null {
  for (const line of order.lines) {
    if (!line.printFileUrl) {
      return `Missing print master for "${line.photoTitle}" (${variantLabel(line)})`
    }
    if (!arteloSpecFor(line.size, line.frame, line.mount)) {
      return `No Artelo mapping for ${variantLabel(line)}`
    }
  }
  return null
}

export const arteloProvider: FulfilmentProvider = {
  name: 'artelo',
  async submit(order: FulfilmentOrder): Promise<FulfilmentResult> {
    const reason = unfulfillableReason(order)
    if (reason) return { ok: false, provider: 'artelo', error: reason }

    const apiKey = process.env.ARTELO_API_KEY
    if (!apiKey) return { ok: false, provider: 'artelo', error: 'ARTELO_API_KEY not set' }

    const body = arteloOrderBody(order)

    try {
      const res = await fetch(`${BASE}/orders/create`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!res.ok) {
        const text = await res.text().catch(() => '')
        return { ok: false, provider: 'artelo', error: `Artelo ${res.status}: ${text.slice(0, 300)}` }
      }
      // `id` is Artelo's own order id; `orderId` echoes our reference back.
      const data = (await res.json().catch(() => ({}))) as { orderId?: string; id?: string }
      return { ok: true, provider: 'artelo', providerOrderId: data.id ?? data.orderId }
    } catch (err) {
      return { ok: false, provider: 'artelo', error: String(err) }
    }
  },
}

/** The body for POST /orders/create. Assumes every line is mappable (see unfulfillableReason). */
export function arteloOrderBody(order: FulfilmentOrder) {
  const items = order.lines.map((line, i) => {
    const spec = arteloSpecFor(line.size, line.frame, line.mount)!
    const framed = spec.frameColor !== 'Unframed'
    return {
      orderItemId: itemRef(order.sessionId, i),
      quantity: line.qty,
      unitPrice: (line.unitPrice ?? 0) / 100, // major units
      productInfo: {
        catalogProductId: spec.catalogProductId,
        size: spec.size,
        frameColor: spec.frameColor,
        paperType: spec.paperType,
        orientation: line.orientation ?? 'Vertical',
        includeMats: spec.includeMats,
        // A framed print arrives ready to hang, as it does from Prodigi, not with the print loose.
        includeFramingService: framed,
        // Fill the sheet (or the mat's opening) from the centre, as the print file is cut for.
        designs: [
          {
            sourceImage: { url: line.printFileUrl! },
            fitOptions: { canvas: spec.includeMats ? 'MatOpening' : 'Paper', style: 'Outside' },
          },
        ],
      },
    }
  })

  return {
    orderId: orderRef(order.sessionId),
    createdAt: new Date().toISOString(),
    currency: order.currency || 'GBP',
    total: order.total / 100, // major units
    customerAddress: {
      name: order.customerName,
      street1: order.street1 ?? order.addressLines[0] ?? '',
      street2: order.street2 ?? '',
      city: order.city,
      state: order.state ?? '',
      zipcode: order.zipcode ?? '',
      country: order.country,
    },
    items,
  }
}
