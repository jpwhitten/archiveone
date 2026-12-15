import { groq } from 'next-sanity'
import { sanityWriteClient } from './client'
import type { StatusOrder } from '@/lib/order-status'

export interface OrderItem {
  photoTitle: string
  size: string
  frame: string
  mount?: boolean
  qty: number
}

export interface OrderRecord {
  sessionId: string
  region: string
  customerName: string
  customerEmail: string
  shippingAddress: string
  items: OrderItem[]
  total: number
  fulfilment: 'artelo' | 'prodigi' | 'manual'
  arteloOrderId?: string
  prodigiOrderId?: string
  status: OrderStatus
}

export type OrderStatus = 'processing' | 'submitted' | 'manual' | 'failed' | 'shipped' | 'cancelled'

/** The steps of turning a paid session into an order. Each is done once, however often Stripe calls. */
export interface OrderProgress {
  _id: string
  _rev?: string
  status?: OrderStatus
  claimedAt?: string
  editionsCounted?: boolean
  customerEmailed?: boolean
  dispatched?: boolean
  arteloOrderId?: string
  prodigiOrderId?: string
}

export const orderIdFor = (sessionId: string) => `order.${sessionId}`

/** How long one delivery of the webhook may hold an order before a retry may take it over. */
export const CLAIM_TIMEOUT_MS = 2 * 60 * 1000

export type ClaimDecision = 'process' | 'busy' | 'done'

/**
 * What to do with a session that already has an order record. Anything but 'processing' is
 * finished (including records written before claims existed). A claim left behind by a
 * delivery that crashed is picked up again once it is old enough; a fresh one belongs to a
 * delivery still running, so this one should wait for Stripe's next retry.
 */
export function claimDecision(existing: Pick<OrderProgress, 'status' | 'claimedAt'> | null, now = Date.now()): ClaimDecision {
  if (!existing) return 'process'
  if (existing.status !== 'processing') return 'done'
  const claimed = existing.claimedAt ? Date.parse(existing.claimedAt) : 0
  return now - claimed >= CLAIM_TIMEOUT_MS ? 'process' : 'busy'
}

// Order ids contain a dot ("order.<session>"), which keeps them out of the public dataset —
// good, they hold customer details — but also means only a client with a token can read them.
export async function findOrderBySession(sessionId: string): Promise<OrderProgress | null> {
  return sanityWriteClient.fetch(
    groq`*[_type == "order" && _id == $id][0]{ _id, _rev, status, claimedAt, editionsCounted, customerEmailed, dispatched, arteloOrderId, prodigiOrderId }`,
    { id: orderIdFor(sessionId) }
  )
}

/**
 * Takes the order for this delivery of the webhook. Creating the record fails if it exists,
 * so two deliveries arriving together cannot both take it. Returns the progress so far, or
 * says why this delivery should leave it alone.
 */
export async function claimOrder(sessionId: string): Promise<OrderProgress | 'busy' | 'done'> {
  const _id = orderIdFor(sessionId)
  const now = new Date().toISOString()
  try {
    await sanityWriteClient.create({ _id, _type: 'order', sessionId, createdAt: now, claimedAt: now, status: 'processing' })
    return { _id, status: 'processing', claimedAt: now }
  } catch (err) {
    if ((err as { statusCode?: number }).statusCode !== 409) throw err
  }
  const existing = await findOrderBySession(sessionId)
  const decision = claimDecision(existing)
  if (decision !== 'process') return decision
  if (!existing?._rev) return 'busy'
  // Take over an abandoned claim, but only if nobody else took it first.
  try {
    await sanityWriteClient.patch(_id).ifRevisionId(existing._rev).set({ claimedAt: now }).commit()
  } catch {
    return 'busy'
  }
  return { ...existing, claimedAt: now }
}

/** Records how far the order has got. */
export async function markOrder(sessionId: string, fields: Partial<OrderRecord> & Partial<Omit<OrderProgress, '_id'>>): Promise<void> {
  await sanityWriteClient.patch(orderIdFor(sessionId)).set(fields).commit()
}

/**
 * Adds the copies sold to each limited edition and notes that it is done, in one transaction:
 * either both happen or neither does, so a retry can never count a sale twice.
 */
export async function countEditions(sessionId: string, sold: { photoId: string; qty: number }[]): Promise<void> {
  const tx = sanityWriteClient.transaction()
  for (const { photoId, qty } of sold) tx.patch(photoId, p => p.inc({ editionSold: qty }))
  tx.patch(orderIdFor(sessionId), p => p.set({ editionsCounted: true }))
  await tx.commit()
}

/**
 * What the customer's order page shows. The query leaves the name, email and address
 * behind, so they cannot reach the page however it is written.
 */
export async function getOrderForStatus(sessionId: string): Promise<StatusOrder | null> {
  return sanityWriteClient.fetch<StatusOrder | null>(
    groq`*[_type == "order" && _id == $id][0]{
      sessionId, createdAt, status,
      items[]{ photoTitle, size, frame, mount, qty },
      shipments[]{ _key, carrier, service, trackingNumber, trackingUrl, dispatchedAt, contents }
    }`,
    { id: orderIdFor(sessionId) }
  )
}
