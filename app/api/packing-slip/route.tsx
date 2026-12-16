import { ImageResponse } from 'next/og'
import { getOrderForStatus } from '@/lib/sanity/orders'
import { isSessionId } from '@/lib/order-status'
import { packingSlipFor, verifyPackingSlip } from '@/lib/packing-slip'
import { PackingSlipSheet, SLIP_HEIGHT, SLIP_WIDTH, packingSlipFonts, packingSlipLogo } from '@/components/PackingSlipSheet'

export const dynamic = 'force-dynamic'

// An A4 sheet, printed by Prodigi in black and white (see lib/packing-slip.ts).

export async function GET(req: Request) {
  const url = new URL(req.url)
  const ref = url.searchParams.get('ref')
  if (!ref || !isSessionId(ref) || !verifyPackingSlip(ref, url.searchParams.get('sig'))) {
    return new Response('Not found', { status: 404 })
  }
  const order = await getOrderForStatus(ref)
  if (!order) return new Response('Not found', { status: 404 })

  return new ImageResponse(<PackingSlipSheet slip={packingSlipFor(order)} logo={await packingSlipLogo()} />, {
    width: SLIP_WIDTH,
    height: SLIP_HEIGHT,
    fonts: await packingSlipFonts(),
    headers: { 'Cache-Control': 'private, no-store' },
  })
}

