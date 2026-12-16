import { openProdigiSessions, syncOrderShipping } from '@/lib/shipping-sync-live'
import type { SyncOutcome } from '@/lib/shipping-sync'
import { alertOwner, daily } from '@/lib/alerts'
import { orderRefFor } from '@/lib/order-ref'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

// Daily catch-up (see vercel.json): re-checks every Prodigi order that has not fully shipped,
// so a missed callback or a failed email is picked up within a day.
// Vercel sends "Authorization: Bearer <CRON_SECRET>" when that variable is set; without it
// this route stays switched off rather than open to anyone.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret) return new Response('CRON_SECRET not set', { status: 503 })
  if (req.headers.get('authorization') !== `Bearer ${secret}`) {
    return new Response('Unauthorized', { status: 401 })
  }

  let sessions: string[]
  try {
    sessions = await openProdigiSessions()
  } catch (err) {
    await alertOwner({
      subject: 'The daily shipping check could not run',
      lines: [`It could not read open orders from Sanity: ${String(err).slice(0, 500)}`, 'Dispatch emails may be late until this is fixed. Check SANITY_API_TOKEN in Vercel.'],
      once: daily('cron-shipping-down'),
    })
    return Response.json({ error: String(err) }, { status: 500 })
  }

  const outcomes: Record<string, number> = {}
  const failed: string[] = []
  for (const sessionId of sessions) {
    let outcome: SyncOutcome | 'error'
    try {
      outcome = await syncOrderShipping(sessionId)
    } catch (err) {
      console.error(`Shipping catch-up failed for ${sessionId}:`, err)
      outcome = 'error'
      failed.push(orderRefFor(sessionId))
    }
    outcomes[outcome] = (outcomes[outcome] ?? 0) + 1
  }

  if (failed.length) {
    await alertOwner({
      subject: `The daily shipping check failed for ${failed.length === 1 ? 'an order' : `${failed.length} orders`}`,
      lines: [
        `Could not check shipping for: ${failed.join(', ')}. Their customers may not get a dispatch email.`,
        'It tries again tomorrow. If it keeps failing, check the Prodigi key in Vercel and the logs for /api/cron/shipping.',
      ],
      once: daily('cron-shipping-failed'),
    })
  }
  return Response.json({ checked: sessions.length, outcomes }, { status: failed.length ? 500 : 200 })
}
