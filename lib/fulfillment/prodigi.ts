import { prodigiSpecFor } from './prodigi-catalog'
import { prodigiCallbackUrl } from './prodigi-tracking'
import { packingSlipUrl } from '@/lib/packing-slip'
import { variantLabel } from '@/lib/types'
import type { FulfilmentOrder, FulfilmentProvider, FulfilmentResult } from './types'

// Prodigi Print API v4.0 — https://www.prodigi.com/print-api/docs/reference/
// Auth is a single X-API-Key header. Sandbox and live use different hosts AND different keys;
// sandbox orders are neither charged nor printed.
const LIVE_BASE = 'https://api.prodigi.com/v4.0'
const SANDBOX_BASE = 'https://api.sandbox.prodigi.com/v4.0'

const SHIPPING_METHODS = ['Budget', 'Standard', 'StandardPlus', 'Express', 'Overnight'] as const
export type ProdigiShippingMethod = (typeof SHIPPING_METHODS)[number]

export function prodigiIsSandbox(): boolean {
  return process.env.PRODIGI_SANDBOX === 'true'
}

export function prodigiBaseUrl(): string {
  return prodigiIsSandbox() ? SANDBOX_BASE : LIVE_BASE
}

/** PRODIGI_SHIPPING_METHOD if it names a real method, else Standard (tracked in most regions). */
export function prodigiShippingMethod(): ProdigiShippingMethod {
  const wanted = process.env.PRODIGI_SHIPPING_METHOD
  return SHIPPING_METHODS.find(m => m === wanted) ?? 'Standard'
}

// Prodigi prints JPG and PNG only. It accepts an order with any other file (e.g. TIFF) and
// reports no issue, but the image then fails inside Prodigi and the order stalls — so
// anything else must be stopped here and go to the manual flow instead.
const PRINTABLE = new Set(['jpg', 'jpeg', 'png'])

/** Lower-case file extension of a URL's path, or '' if it has none. */
export function fileExtension(url: string): string {
  let path = url
  try { path = new URL(url).pathname } catch { /* not absolute — use as given */ }
  const m = path.match(/\.([a-z0-9]+)$/i)
  return m ? m[1].toLowerCase() : ''
}

/**
 * Returns a human-readable reason the order cannot be submitted to Prodigi,
 * or null if every line is mappable, has a print master, and there is an address to ship to.
 */
export function unfulfillableReason(order: FulfilmentOrder): string | null {
  if (!(order.street1 ?? order.addressLines[0]) || !order.city) {
    return 'Incomplete shipping address'
  }
  for (const line of order.lines) {
    if (!line.printFileUrl) {
      return `Missing print master for "${line.photoTitle}" (${variantLabel(line)})`
    }
    const ext = fileExtension(line.printFileUrl)
    if (!PRINTABLE.has(ext)) {
      return `Print master for "${line.photoTitle}" is ${ext ? `a .${ext} file` : 'not a recognised image file'} — Prodigi only prints JPG or PNG`
    }
    if (!prodigiSpecFor(line.size, line.frame, line.mount)) {
      return `No Prodigi mapping for ${variantLabel(line)}`
    }
  }
  return null
}

/** The POST /Orders request body. Call only after unfulfillableReason() returned null. */
export function buildProdigiOrder(order: FulfilmentOrder) {
  const currency = order.currency || 'GBP'
  // Where Prodigi reports progress; this is what triggers the customer's tracking email.
  const callbackUrl = prodigiCallbackUrl(order.sessionId)
  const packingSlip = packingSlipUrl(order.sessionId)
  return {
    merchantReference: order.sessionId,
    ...(callbackUrl ? { callbackUrl } : {}),
    // Stripe retries webhooks; Prodigi returns the original order for a repeated key
    // instead of printing twice.
    idempotencyKey: order.sessionId,
    shippingMethod: prodigiShippingMethod(),
    // Our own packing slip, printed in black and white and packed with the order.
    ...(packingSlip ? { branding: { packing_slip_bw: { url: packingSlip } } } : {}),
    recipient: {
      name: order.customerName,
      ...(order.customerEmail ? { email: order.customerEmail } : {}),
      address: {
        line1: order.street1 ?? order.addressLines[0] ?? '',
        ...(order.street2 ? { line2: order.street2 } : {}),
        postalOrZipCode: order.zipcode ?? '',
        countryCode: order.country,
        townOrCity: order.city,
        ...(order.state ? { stateOrCounty: order.state } : {}),
      },
    },
    items: order.lines.map((line, i) => {
      const spec = prodigiSpecFor(line.size, line.frame, line.mount)! // guarded by unfulfillableReason
      return {
        merchantReference: `${order.sessionId}-${i}`,
        sku: spec.sku,
        copies: line.qty,
        // Cover the whole sheet; a photo whose shape differs from the paper is cropped, not bordered.
        sizing: 'fillPrintArea',
        attributes: spec.attributes,
        // What the customer paid — Prodigi uses it for customs paperwork.
        ...(line.unitPrice != null
          ? { recipientCost: { amount: (line.unitPrice / 100).toFixed(2), currency } }
          : {}),
        assets: [{ printArea: 'default', url: line.printFileUrl }],
      }
    }),
  }
}

interface ProdigiOrderResponse {
  outcome?: string
  order?: { id?: string; status?: { issues?: { description?: string; errorCode?: string }[] } }
}

export const prodigiProvider: FulfilmentProvider = {
  name: 'prodigi',
  async submit(order: FulfilmentOrder): Promise<FulfilmentResult> {
    const reason = unfulfillableReason(order)
    if (reason) return { ok: false, provider: 'prodigi', error: reason }

    const apiKey = process.env.PRODIGI_API_KEY
    if (!apiKey) return { ok: false, provider: 'prodigi', error: 'PRODIGI_API_KEY not set' }

    try {
      const res = await fetch(`${prodigiBaseUrl()}/Orders`, {
        method: 'POST',
        headers: { 'X-API-Key': apiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify(buildProdigiOrder(order)),
      })
      if (!res.ok) {
        const text = await res.text().catch(() => '')
        return { ok: false, provider: 'prodigi', error: `Prodigi ${res.status}: ${text.slice(0, 300)}` }
      }
      // Any 2xx means Prodigi holds the order (Created, AlreadyExists, CreatedWithIssues, OnHold),
      // so it must never also go to the manual flow. Problems are passed on as a note instead.
      const data = (await res.json().catch(() => ({}))) as ProdigiOrderResponse
      const notes: string[] = []
      if (prodigiIsSandbox()) notes.push('SANDBOX order — nothing will be printed or shipped.')
      const issues = data.order?.status?.issues ?? []
      if (issues.length > 0 || (data.outcome && !['Created', 'AlreadyExists', 'Ok'].includes(data.outcome))) {
        const detail = issues.map(i => i.description || i.errorCode).filter(Boolean).join('; ')
        notes.push(`Prodigi needs attention (${data.outcome ?? 'issues'})${detail ? `: ${detail}` : ''}`)
      }
      return {
        ok: true,
        provider: 'prodigi',
        providerOrderId: data.order?.id,
        ...(notes.length > 0 ? { note: notes.join(' ') } : {}),
      }
    } catch (err) {
      return { ok: false, provider: 'prodigi', error: String(err) }
    }
  },
}
