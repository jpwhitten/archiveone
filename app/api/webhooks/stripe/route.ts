import { headers } from 'next/headers'
import { getStripe } from '@/lib/stripe'
import { checkoutFromWebhook } from '@/lib/stripe-webhook'
import { processPaidCheckout } from '@/lib/process-order'
import { alertOwner, hourly } from '@/lib/alerts'
import { orderRefFor } from '@/lib/order-ref'

export const dynamic = 'force-dynamic'

// Stripe can deliver the same event more than once, and retries any delivery that fails or
// times out. processPaidCheckout makes that safe: every step is done once, however many
// deliveries arrive. The daily catch-up (/api/cron/orders) covers deliveries that never arrive.
export async function POST(req: Request) {
  const stripe = getStripe()
  const body = await req.text()
  const sig = (await headers()).get('stripe-signature')

  // Not from Stripe at all (Stripe always signs): no alert, or anyone could fill the inbox.
  if (!sig) return new Response('Missing signature', { status: 400 })

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET
  if (!webhookSecret) {
    await alertOwner({
      subject: 'Stripe webhook is not set up',
      lines: [
        'Stripe sent a payment notification, but STRIPE_WEBHOOK_SECRET is not set in Vercel, so the order was not recorded.',
        "Set it to the live webhook's signing secret (Stripe → Developers → Webhooks) and redeploy. Stripe retries, and the daily check picks up anything older.",
      ],
      once: hourly('stripe-webhook-unset'),
    })
    return new Response('Webhook not configured', { status: 500 })
  }

  // Snapshot or thin event, whichever format the endpoint sends (see lib/stripe-webhook.ts).
  const delivery = await checkoutFromWebhook(stripe, body, sig, webhookSecret)
  if (delivery.kind === 'invalid') {
    // Signed, but not with our secret: almost always a STRIPE_WEBHOOK_SECRET that does not match
    // the endpoint (say, after recreating it in Stripe). Every order would be missed until fixed.
    await alertOwner({
      subject: 'Stripe webhook signatures are failing',
      lines: [
        "A notification signed by Stripe did not match STRIPE_WEBHOOK_SECRET, so it was rejected. If this is a real order, it was not recorded.",
        "Check that the secret in Vercel is the signing secret of the live webhook endpoint in Stripe (Developers → Webhooks), and redeploy. Stripe retries, and the daily check picks up anything older.",
      ],
      once: hourly('stripe-webhook-signature'),
    })
    return new Response('Webhook signature verification failed', { status: 400 })
  }
  if (delivery.kind === 'ignored') return new Response(null, { status: 200 })

  const session = delivery.session
  if (session.payment_status !== 'paid') {
    return new Response(null, { status: 200 }) // nothing to make until it is paid for
  }

  let outcome: Awaited<ReturnType<typeof processPaidCheckout>>
  try {
    outcome = await processPaidCheckout(stripe, session)
  } catch (err) {
    await alertOwner({
      subject: `Order ${orderRefFor(session.id)} hit an error`,
      lines: [
        `A paid order (${orderRefFor(session.id)}, ${session.id}) failed partway through: ${String(err).slice(0, 500)}`,
        'Stripe will retry it, and the daily check picks it up if those fail too; finished steps are never repeated. If this keeps coming, look at the Vercel logs.',
      ],
      once: `order-error/${session.id}`,
    })
    return new Response('Order processing failed', { status: 500 }) // Stripe retries
  }
  // Another delivery is working on it right now. A non-2xx answer makes Stripe try again later.
  if (outcome === 'busy') return new Response('Order is already being processed', { status: 409 })
  return new Response(null, { status: 200 })
}
