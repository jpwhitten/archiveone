import { getStripe } from '@/lib/stripe'
import { processPaidCheckout } from '@/lib/process-order'
import { notifyOwnerRecovered } from '@/lib/fulfillment/email'
import { claimDecision, findOrderBySession } from '@/lib/sanity/orders'
import { orderRefFor } from '@/lib/order-ref'
import { alertOwner, daily } from '@/lib/alerts'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

// Daily safety net for the Stripe webhook (see vercel.json). Looks at every completed, paid
// checkout of the last few days and processes any that have no finished order record, using
// the same once-only steps as the webhook. A missed or failed webhook delivery then costs a
// day's delay instead of a lost order, and the owner is emailed so the cause can be fixed.
// Vercel sends "Authorization: Bearer <CRON_SECRET>"; without that variable this stays off.

/** Long enough that one missed daily run still leaves the checkout in view. */
const LOOKBACK_DAYS = 3
/** Only checkouts made through this site's own checkout (its success page). */
const OUR_SUCCESS_PATH = '/order/success'

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret) return new Response('CRON_SECRET not set', { status: 503 })
  if (req.headers.get('authorization') !== `Bearer ${secret}`) {
    return new Response('Unauthorized', { status: 401 })
  }

  const stripe = getStripe()
  const since = Math.floor(Date.now() / 1000) - LOOKBACK_DAYS * 24 * 60 * 60
  let checked = 0
  const recovered: string[] = []
  const failed: string[] = []

  try {
    for await (const listed of stripe.checkout.sessions.list({ status: 'complete', created: { gte: since }, limit: 100 })) {
      if (listed.payment_status !== 'paid' || !listed.success_url?.includes(OUR_SUCCESS_PATH)) continue
      checked++
      try {
        // Most are finished already: a read, no write.
        if (claimDecision(await findOrderBySession(listed.id)) !== 'process') continue
        // Read it again in full, as the webhook would have had it.
        const session = await stripe.checkout.sessions.retrieve(listed.id)
        if ((await processPaidCheckout(stripe, session)) === 'processed') recovered.push(orderRefFor(listed.id))
      } catch (err) {
        console.error(`Order catch-up failed for ${listed.id}:`, err)
        failed.push(orderRefFor(listed.id))
      }
    }
  } catch (err) {
    // Could not even list the checkouts: usually STRIPE_SECRET_KEY. Nothing was checked.
    await alertOwner({
      subject: 'The daily order check could not run',
      lines: [
        `It could not read the last few days of checkouts from Stripe: ${String(err).slice(0, 500)}`,
        'Until this is fixed, an order the webhook misses would not be picked up. Check STRIPE_SECRET_KEY in Vercel.',
      ],
      once: daily('cron-orders-down'),
    })
    return Response.json({ checked, recovered, failed, error: String(err) }, { status: 500 })
  }

  await notifyOwnerRecovered(recovered)
  if (failed.length) {
    await alertOwner({
      subject: `The daily order check could not process ${failed.length === 1 ? 'an order' : `${failed.length} orders`}`,
      lines: [
        `These paid orders are not fully processed: ${failed.join(', ')}.`,
        'Tomorrow\'s check tries again, for up to three days after payment. If they keep failing, look at the Vercel logs for /api/cron/orders.',
      ],
      once: daily('cron-orders-failed'),
    })
  }
  if (recovered.length || failed.length) console.warn('Order catch-up:', { recovered, failed })
  return Response.json({ checked, recovered, failed }, { status: failed.length ? 500 : 200 })
}
