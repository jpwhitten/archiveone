import { NextResponse } from 'next/server'
import { groq } from 'next-sanity'
import { getStripe } from '@/lib/stripe'
import { sanityClient } from '@/lib/sanity/client'
import { isSoldOut } from '@/lib/sold-out'
import { SHIPPING_COUNTRY_CODES } from '@/lib/shipping-countries'
import { checkBasket, parseCheckoutRequest, type PhotoForCheckout } from '@/lib/checkout'
import { allowedCountries } from '@/lib/frame-availability'
import type { PrintVariant } from '@/lib/types'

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
      variants[]{ stripePriceId, size, frame, mount, price }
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

  // Metal frames are made only in the US, so a basket holding one can only be delivered to North
  // America; anything made only elsewhere keeps the basket out of it. Read from Sanity, not the browser.
  const bought = request.lines.flatMap(line => {
    const variant = photos.find(p => p._id === line.photoId)?.variants?.find(v => v.stripePriceId === line.stripePriceId)
    return variant?.frame ? [variant as Pick<PrintVariant, 'size' | 'frame' | 'mount'>] : []
  })
  const countries = allowedCountries(bought, SHIPPING_COUNTRY_CODES)
  if (!countries || countries.length === 0) {
    return NextResponse.json(
      { error: 'Metal frames can only be delivered to the US, Canada and Mexico, and something else in your cart cannot. Please check them out separately.' },
      { status: 409 }
    )
  }

  const site = process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin
  const stripe = getStripe()
  const session = await stripe.checkout.sessions.create(
    {
      mode: 'payment',
      line_items: request.lines.map(line => ({ price: line.stripePriceId, quantity: line.quantity })),
      shipping_address_collection: {
        allowed_countries: countries,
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
