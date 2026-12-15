import { orderRefFor } from '@/lib/order-ref'
import { safeTrackingUrl } from '@/lib/tracking-url'
import { DELIVERY_ESTIMATE } from '@/lib/site'
import { variantLabel } from '@/lib/types'
import type { OrderItem } from '@/lib/sanity/orders'

// The order page a customer reaches from their emails: /order/<Stripe session id>.
// The session id is long and random, so the link itself is the key — nobody can guess
// another customer's. The page still shows no name, email or address, so a forwarded
// link gives away nothing beyond what was bought and where the parcel is.

/** What a Stripe Checkout session id looks like. Anything else is not looked up at all. */
const SESSION_ID = /^cs_(test|live)_[A-Za-z0-9]{16,250}$/

export function isSessionId(value: string): boolean {
  return SESSION_ID.test(value)
}

export function orderStatusPath(sessionId: string): string {
  return `/order/${sessionId}`
}

/** The full link for emails, or undefined when the site's address is not configured. */
export function orderStatusUrl(sessionId: string): string | undefined {
  const site = process.env.NEXT_PUBLIC_SITE_URL
  if (!site || !/^https?:\/\//.test(site) || !isSessionId(sessionId)) return undefined
  return new URL(orderStatusPath(sessionId), site).toString()
}

/**
 * A page address with the order key taken out, for visitor statistics: the order page's
 * path and the thank-you page's ?session_id= both carry it.
 */
export function withoutOrderKey(url: string): string {
  try {
    const u = new URL(url)
    u.pathname = u.pathname.replace(/^\/order\/cs_[^/]+/, '/order/[id]')
    u.searchParams.delete('session_id')
    return u.toString()
  } catch {
    return url
  }
}

/** The part of an order record the page is allowed to see. No customer details. */
export interface StatusOrder {
  sessionId: string
  createdAt?: string
  status?: string
  items?: OrderItem[]
  shipments?: {
    _key: string
    carrier?: string
    service?: string
    trackingNumber?: string
    trackingUrl?: string
    dispatchedAt?: string
    contents?: string[]
  }[]
}

export type OrderStage = 'making' | 'part-shipped' | 'shipped' | 'cancelled'

export interface StatusParcel {
  key: string
  carrier?: string
  trackingNumber?: string
  trackingUrl?: string
  dispatchedAt?: string
  contents: string[]
}

export interface OrderStatusView {
  ref: string
  placedAt?: string
  /** Paid with a Stripe test card: nothing real is on its way. */
  test: boolean
  stage: OrderStage
  headline: string
  detail: string
  /** Received → Being made → On its way. Empty for a cancelled order. */
  steps: { label: string; state: 'done' | 'current' | 'todo' }[]
  items: { title: string; label: string; qty: number }[]
  parcels: StatusParcel[]
}

function stageOf(order: StatusOrder): OrderStage {
  if (order.status === 'cancelled') return 'cancelled'
  if (order.status === 'shipped') return 'shipped'
  return order.shipments?.length ? 'part-shipped' : 'making'
}

// 'submitted', 'manual' and 'failed' all read as "being made": the order is paid and will be
// printed either way; how it reaches the printer is ours to sort out, not the customer's.
const COPY: Record<OrderStage, { headline: string; detail: string }> = {
  making: {
    headline: 'Your order is being made',
    detail: `Each print is made to order. Orders usually arrive within ${DELIVERY_ESTIMATE} of being placed, and we email tracking details as soon as yours ships.`,
  },
  'part-shipped': {
    headline: 'Part of your order is on its way',
    detail: 'The rest is still being made and will follow separately. We email you again when it ships.',
  },
  shipped: {
    headline: 'Your order is on its way',
    detail: 'It has been made and handed to the courier. Tracking can take a day or so to show its first update.',
  },
  cancelled: {
    headline: 'This order was cancelled',
    detail: 'Nothing further will be sent. If you were not expecting this, get in touch and we will put it right.',
  },
}

const STEP_LABELS = ['Order received', 'Being made', 'On its way']

export function buildOrderStatus(order: StatusOrder): OrderStatusView {
  const stage = stageOf(order)
  // How many steps are finished: shipped completes all three; being made is the second in progress.
  const done = stage === 'shipped' ? 3 : 1
  return {
    ref: orderRefFor(order.sessionId),
    placedAt: order.createdAt,
    test: order.sessionId.startsWith('cs_test_'),
    stage,
    ...COPY[stage],
    steps:
      stage === 'cancelled'
        ? []
        : STEP_LABELS.map((label, i) => ({
            label,
            state: i < done ? 'done' : i === done ? 'current' : 'todo',
          })),
    items: (order.items ?? []).map(item => ({
      title: item.photoTitle,
      label: variantLabel(item),
      qty: item.qty,
    })),
    parcels: (order.shipments ?? []).map(s => ({
      key: s._key,
      carrier: [s.carrier, s.service].filter(Boolean).join(' · ') || undefined,
      trackingNumber: s.trackingNumber,
      trackingUrl: safeTrackingUrl(s.trackingUrl),
      dispatchedAt: s.dispatchedAt,
      contents: s.contents ?? [],
    })),
  }
}
