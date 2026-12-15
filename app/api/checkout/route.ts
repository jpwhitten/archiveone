import { NextResponse } from 'next/server'
import { getStripe } from '@/lib/stripe'
import { sanityClient } from '@/lib/sanity/client'
import { groq } from 'next-sanity'
import { isSoldOut } from '@/lib/sold-out'
import { SHIPPING_COUNTRY_CODES } from '@/lib/shipping-countries'
import { withinMaxSize } from '@/lib/print-options'
import { allowedCountries } from '@/lib/frame-availability'
import type { CartItem } from '@/lib/types'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  if (isSoldOut()) {
    return NextResponse.json({ error: 'Everything is currently sold out' }, { status: 409 })
  }

  const { items }: { items: CartItem[] } = await req.json()

  if (!items || items.length === 0) {
    return NextResponse.json({ error: 'No items' }, { status: 400 })
  }

  const stripe = getStripe()

  // What each item is, as priced in Sanity (not as the browser says), to check where it can go.
  const bought: { size: string; frame: string; mount?: boolean }[] = []

  // Check edition availability and size limits server-side before creating session
  for (const item of items) {
    const photo = await sanityClient.fetch(
      groq`*[_type == "photo" && _id == $id][0]{
        editionSize, editionSold, maxSize,
        "size": variants[stripePriceId == $priceId][0].size,
        "frame": variants[stripePriceId == $priceId][0].frame,
        "mount": variants[stripePriceId == $priceId][0].mount
      }`,
      { id: item.photoId, priceId: item.stripePriceId ?? '' }
    )
    // A basket can outlive a change to the photo's largest print size.
    if (photo?.size && !withinMaxSize(photo.size, photo.maxSize)) {
      return NextResponse.json(
        { error: `${item.photoTitle} is no longer available at ${photo.size}. Remove it from your cart and choose another size.` },
        { status: 409 }
      )
    }
    if (photo?.editionSize != null && photo.editionSold >= photo.editionSize) {
      return NextResponse.json(
        { error: `${item.photoTitle} is sold out` },
        { status: 409 }
      )
    }
    if (photo?.size && photo.frame) bought.push({ size: photo.size, frame: photo.frame, mount: photo.mount })
  }

  // Metal frames are made only in the US, so a basket holding one can only be delivered to
  // North America; anything made only elsewhere keeps the basket out of it.
  const countries = allowedCountries(bought as Parameters<typeof allowedCountries>[0], SHIPPING_COUNTRY_CODES)
  if (!countries || countries.length === 0) {
    return NextResponse.json(
      { error: 'Metal frames can only be delivered to the US, Canada and Mexico, and something else in your cart cannot. Check out them separately.' },
      { status: 409 }
    )
  }

  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    line_items: items.map(item => ({
      price: item.stripePriceId,
      quantity: item.quantity > 0 ? item.quantity : 1,
    })),
    shipping_address_collection: {
      allowed_countries: countries,
    },
    success_url: `${process.env.NEXT_PUBLIC_SITE_URL}/order/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${process.env.NEXT_PUBLIC_SITE_URL}/shop`,
    metadata: {
      items: JSON.stringify(items.map(i => ({ photoId: i.photoId, stripePriceId: i.stripePriceId }))),
    },
  })

  return NextResponse.json({ url: session.url })
}
