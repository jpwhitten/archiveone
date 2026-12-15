import { NextResponse } from 'next/server'
import { groq } from 'next-sanity'
import { getStripe } from '@/lib/stripe'
import { sanityClient } from '@/lib/sanity/client'
import { isSoldOut } from '@/lib/sold-out'
import { SHIPPING_COUNTRY_CODES } from '@/lib/shipping-countries'
import { checkBasket, parseCheckoutRequest, type PhotoForCheckout } from '@/lib/checkout'

export const dynamic = 'force-dynamic'

const STATUS = { invalid: 400, unavailable: 409, 'prices-changed': 409 } as const

export async function POST(req: Request) {
  if (isSoldOut()) {
    return NextResponse.json({ error: 'Everything is currently sold out' }, { status: 409 })
  }

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Bad request' }, { status: 400 })
  }

  const request = parseCheckoutRequest(body)
  if ('kind' in request) {
    return NextResponse.json({ error: request.message }, { status: STATUS[request.kind] })
  }

  const photos = await sanityClient.fetch<PhotoForCheckout[]>(
    groq`*[_type == "photo" && _id in $ids]{
      _id, title, forSale, editionSize, editionSold, maxSize,
      variants[]{ stripePriceId, size, price }
    }`,
    { ids: [...new Set(request.lines.map(l => l.photoId))] }
  )

  const problem = checkBasket(request.lines, photos)
  if (problem) {
    return NextResponse.json(
      { error: problem.message, ...(problem.kind === 'prices-changed' ? { prices: problem.prices } : {}) },
      { status: STATUS[problem.kind] }
    )
  }

  const site = process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin
  const stripe = getStripe()
  const session = await stripe.checkout.sessions.create(
    {
      mode: 'payment',
      line_items: request.lines.map(line => ({ price: line.stripePriceId, quantity: line.quantity })),
      shipping_address_collection: {
        allowed_countries: SHIPPING_COUNTRY_CODES,
      },
      // Shows Stripe's "Add promotion code" box. Off unless there are codes to enter.
      ...(process.env.STRIPE_PROMOTION_CODES === 'true' ? { allow_promotion_codes: true } : {}),
      success_url: `${site}/order/success?session_id={CHECKOUT_SESSION_ID}`,
      // Back to the page they checked out from, where the cart is still waiting.
      cancel_url: new URL(request.returnPath, site).toString(),
      metadata: {
        items: JSON.stringify(request.lines.map(l => ({ photoId: l.photoId, stripePriceId: l.stripePriceId }))),
      },
    },
    request.attemptId ? { idempotencyKey: `checkout/${request.attemptId}` } : undefined
  )

  return NextResponse.json({ url: session.url })
}
