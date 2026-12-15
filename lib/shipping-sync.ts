import { shipmentLineIndexes, type ProdigiOrder } from '@/lib/fulfillment/prodigi-tracking'
import { buildShippingEmail, type Parcel } from '@/lib/shipping-email'
import { orderRefFor } from '@/lib/order-ref'
import { orderStatusUrl } from '@/lib/order-status'
import { variantLabel } from '@/lib/types'
import type { OrderItem } from '@/lib/sanity/orders'

// Keeps a stored order in step with Prodigi and emails the customer their tracking details.
// Called from the Prodigi callback (as soon as something ships) and from the daily catch-up.
//
// Each shipment is emailed about once. A shipment is first *claimed* by writing it to the
// order record with a revision check, so two callbacks arriving together cannot both send;
// if the email then fails the claim is released and the next run tries again.
//
// This file is the decision logic only; shipping-sync-live.ts connects it to Sanity,
// Prodigi and Resend.

export interface StoredShipment {
  _key: string
  carrier?: string
  service?: string
  trackingNumber?: string
  trackingUrl?: string
  dispatchedAt?: string
  /** What is in the parcel, e.g. "Inca Terns — A3 · Black". Shown on the customer's order page. */
  contents?: string[]
  customerNotified: boolean
}

export interface StoredOrder {
  _id: string
  _rev: string
  sessionId: string
  customerName?: string
  customerEmail?: string
  prodigiOrderId?: string
  status?: string
  items?: OrderItem[]
  shipments?: StoredShipment[]
}

export interface SyncDeps {
  loadOrder(sessionId: string): Promise<StoredOrder | null>
  fetchProdigiOrder(orderId: string): Promise<ProdigiOrder | null>
  /** Appends shipments and sets status, only if the record is still at `rev`. False = someone else got there first. */
  claim(order: StoredOrder, shipments: StoredShipment[], status: string): Promise<boolean>
  release(order: StoredOrder, shipmentKeys: string[], status: string): Promise<void>
  /** False when this deployment has no email sender set up. */
  emailConfigured(): boolean
  /** Throws when sending fails. */
  sendEmail(to: string, subject: string, html: string): Promise<void>
  sandbox(): boolean
}

export type SyncOutcome =
  | 'no-order' // nothing stored for this session, or it is not a Prodigi order
  | 'not-at-prodigi' // Prodigi does not know the order id (e.g. sandbox id, live key)
  | 'nothing-new'
  | 'busy' // another run claimed the same change
  | 'recorded' // status or shipments stored without an email (none due, or none possible)
  | 'emailed'

function nextStatus(current: string | undefined, prodigi: ProdigiOrder, allShipped: boolean): string {
  if (prodigi.status?.stage === 'Cancelled') return 'cancelled'
  if (allShipped) return 'shipped'
  return current ?? 'submitted'
}

export async function syncShipping(sessionId: string, deps: SyncDeps): Promise<SyncOutcome> {
  const order = await deps.loadOrder(sessionId)
  if (!order?.prodigiOrderId) return 'no-order'

  const prodigi = await deps.fetchProdigiOrder(order.prodigiOrderId)
  if (!prodigi) return 'not-at-prodigi'

  const all = prodigi.shipments ?? []
  const shipped = all.filter(s => s.status === 'Shipped')
  const known = new Set((order.shipments ?? []).map(s => s._key))
  const fresh = shipped.filter(s => !known.has(s.id))
  // Everything has gone when every shipment is marked shipped and no ordered item is left out
  // of them (Prodigi may only list a parcel once it exists).
  const shippedItems = new Set(shipped.flatMap(s => (s.items ?? []).map(i => i.itemId)))
  const allShipped =
    shipped.length > 0 &&
    shipped.length === all.length &&
    (prodigi.items ?? []).every(i => shippedItems.has(i.id))
  const status = nextStatus(order.status, prodigi, allShipped)

  if (fresh.length === 0 && status === (order.status ?? 'submitted')) return 'nothing-new'

  // Without an address or a sender the tracking is still recorded, marked as not sent.
  const willEmail = fresh.length > 0 && Boolean(order.customerEmail) && deps.emailConfigured()
  const contentsOf = (s: (typeof fresh)[number]) =>
    shipmentLineIndexes(prodigi, s)
      .map(i => order.items?.[i])
      .filter((item): item is OrderItem => Boolean(item))
      .map(item => `${item.photoTitle} — ${variantLabel(item)}${item.qty > 1 ? ` × ${item.qty}` : ''}`)
  const entries: StoredShipment[] = fresh.map(s => ({
    _key: s.id,
    carrier: s.carrier?.name,
    service: s.carrier?.service,
    trackingNumber: s.tracking?.number,
    trackingUrl: s.tracking?.url,
    dispatchedAt: s.dispatchDate,
    contents: contentsOf(s),
    customerNotified: willEmail,
  }))

  if (!(await deps.claim(order, entries, status))) return 'busy'
  if (!willEmail) return 'recorded'

  const parcels: Parcel[] = fresh.map(s => ({
    carrier: s.carrier?.name,
    service: s.carrier?.service,
    trackingNumber: s.tracking?.number,
    trackingUrl: s.tracking?.url,
    contents: contentsOf(s),
  }))
  const { subject, html } = buildShippingEmail({
    customerName: order.customerName ?? '',
    orderRef: orderRefFor(order.sessionId),
    parcels,
    moreToCome: !allShipped && prodigi.status?.stage !== 'Complete',
    test: deps.sandbox(),
    statusUrl: orderStatusUrl(order.sessionId),
  })

  try {
    await deps.sendEmail(order.customerEmail!, subject, html)
  } catch (err) {
    // Give the shipments back so the next callback or the daily catch-up retries the email.
    await deps.release(order, entries.map(e => e._key), order.status ?? 'submitted')
    throw err
  }
  return 'emailed'
}
