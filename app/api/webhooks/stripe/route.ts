import { headers } from 'next/headers'
import { getStripe } from '@/lib/stripe'
import { checkoutFromWebhook } from '@/lib/stripe-webhook'
import { processPaidCheckout } from '@/lib/process-order'

export const dynamic = 'force-dynamic'

// Stripe can deliver the same event more than once, and retries any delivery that fails or
// times out. processPaidCheckout makes that safe: every step is done once, however many
// deliveries arrive. The daily catch-up (/api/cron/orders) covers deliveries that never arrive.
export async function POST(req: Request) {
  const stripe = getStripe()
  const body = await req.text()
  const sig = (await headers()).get('stripe-signature')

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET
  if (!webhookSecret || !sig) {
    return new Response('Webhook not configured', { status: 400 })
  }

  // Snapshot or thin event, whichever format the endpoint sends (see lib/stripe-webhook.ts).
  const delivery = await checkoutFromWebhook(stripe, body, sig, webhookSecret)
  if (delivery.kind === 'invalid') {
    return new Response('Webhook signature verification failed', { status: 400 })
  }
  if (delivery.kind === 'ignored') return new Response(null, { status: 200 })

  const session = delivery.session
  if (session.payment_status !== 'paid') {
    return new Response(null, { status: 200 }) // nothing to make until it is paid for
  }

  const outcome = await processPaidCheckout(stripe, session)
  // Another delivery is working on it right now. A non-2xx answer makes Stripe try again later.
  if (outcome === 'busy') return new Response('Order is already being processed', { status: 409 })
  return new Response(null, { status: 200 })
}
