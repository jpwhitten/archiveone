import type Stripe from 'stripe'

// Stripe can send checkout.session.completed in two formats, depending on how the endpoint
// (event destination) was set up in its dashboard:
//  - a snapshot event, the classic format, with the whole session inside it;
//  - a thin event (object "v2.core.event", type "v1.checkout.session.completed") that names
//    the session but leaves it out, so it has to be read from Stripe.
// Both are signed the same way with the endpoint's secret. Either becomes the same session.

export type CheckoutDelivery =
  | { kind: 'invalid' } // missing or bad signature
  | { kind: 'ignored' } // a real event, but not a completed checkout
  | { kind: 'completed'; session: Stripe.Checkout.Session }

const COMPLETED = 'checkout.session.completed'

function isThinEvent(body: string): boolean {
  try {
    return (JSON.parse(body) as { object?: unknown }).object === 'v2.core.event'
  } catch {
    return false
  }
}

/** Verifies a webhook delivery and, if it is a completed checkout, returns its session. */
export async function checkoutFromWebhook(stripe: Stripe, body: string, signature: string, secret: string): Promise<CheckoutDelivery> {
  if (isThinEvent(body)) {
    let note: { type: string; related_object?: { id: string; type: string } | null }
    try {
      note = stripe.parseEventNotification(body, signature, secret)
    } catch {
      return { kind: 'invalid' }
    }
    if (note.type !== `v1.${COMPLETED}` || note.related_object?.type !== 'checkout.session') return { kind: 'ignored' }
    return { kind: 'completed', session: await stripe.checkout.sessions.retrieve(note.related_object.id) }
  }

  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(body, signature, secret)
  } catch {
    return { kind: 'invalid' }
  }
  if (event.type !== COMPLETED) return { kind: 'ignored' }
  return { kind: 'completed', session: event.data.object }
}
