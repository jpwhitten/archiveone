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
  status: 'submitted' | 'manual' | 'failed' | 'shipped' | 'cancelled'
}

// Order ids contain a dot ("order.<session>"), which keeps them out of the public dataset —
// good, they hold customer details — but also means only a client with a token can read them.
export async function findOrderBySession(sessionId: string): Promise<{ _id: string; arteloOrderId?: string; prodigiOrderId?: string } | null> {
  return sanityWriteClient.fetch(
    groq`*[_type == "order" && sessionId == $sessionId][0]{ _id, arteloOrderId, prodigiOrderId }`,
    { sessionId }
  )
}

export async function upsertOrder(record: OrderRecord): Promise<void> {
  const _id = `order.${record.sessionId}`
  await sanityWriteClient.createOrReplace({
    _id,
    _type: 'order',
    createdAt: new Date().toISOString(),
    ...record,
  })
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
    { id: `order.${sessionId}` }
  )
}
