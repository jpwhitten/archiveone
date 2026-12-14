import { verifyCallback } from '@/lib/fulfillment/prodigi-tracking'
import { syncOrderShipping } from '@/lib/shipping-sync-live'

export const dynamic = 'force-dynamic'

// Prodigi posts here whenever an order changes. The body is deliberately ignored: the URL's
// signed reference says which order to look at, and the facts are re-read from Prodigi.
export async function POST(req: Request) {
  const params = new URL(req.url).searchParams
  const ref = params.get('ref')
  if (!verifyCallback(ref, params.get('sig'))) {
    return new Response('Invalid signature', { status: 401 })
  }

  try {
    const outcome = await syncOrderShipping(ref!)
    return Response.json({ outcome })
  } catch (err) {
    console.error('Prodigi callback failed:', err)
    // The daily catch-up will retry, so the failure is not lost.
    return new Response('Sync failed', { status: 500 })
  }
}
