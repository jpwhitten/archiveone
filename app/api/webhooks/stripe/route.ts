import { headers } from 'next/headers'
import { Resend } from 'resend'
import { groq } from 'next-sanity'
import { getStripe } from '@/lib/stripe'
import { sanityClient } from '@/lib/sanity/client'
import { urlFor } from '@/lib/sanity/image'
import { dispatch } from '@/lib/fulfillment/dispatcher'
import { notifyOwnerSubmitted } from '@/lib/fulfillment/email'
import { getPrintFileUrlByPriceId } from '@/lib/sanity/queries'
import { variantKeyOf } from '@/lib/checkout'
import { checkoutFromWebhook } from '@/lib/stripe-webhook'
import { claimOrder, countEditions, markOrder } from '@/lib/sanity/orders'
import { getProviderForCountry } from '@/lib/order-routing'
import { orderRefFor } from '@/lib/order-ref'
import { orderStatusUrl } from '@/lib/order-status'
import { CONTACT_EMAIL } from '@/lib/site'
import { confirmationHtml, confirmationSubject } from '@/lib/order-email'
import type { FulfilmentOrder, FulfilmentLine, FulfilmentResult } from '@/lib/fulfillment/types'

export const dynamic = 'force-dynamic'

interface PaidLine {
  photoId: string
  photoTitle: string
  size: string
  frame: string
  mount: boolean
  qty: number
  imageUrl: string
  printFileUrl?: string
  orientation?: 'Vertical' | 'Horizontal'
  unitPrice?: number
  /** Set for limited editions, whose sold count goes up. */
  limited: boolean
}

// Stripe can deliver the same event more than once, and retries any delivery that fails or
// times out. So the order record doubles as a claim: the first delivery creates it, and each
// step below (edition counts, the customer's email, the print order) is noted as it is done.
// A later delivery does only what is not yet noted, and never does any step twice.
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

  const claim = await claimOrder(session.id)
  if (claim === 'done') return new Response(null, { status: 200 })
  // Another delivery is working on it right now. A non-2xx answer makes Stripe try again later.
  if (claim === 'busy') return new Response('Order is already being processed', { status: 409 })

  const lineItems = await stripe.checkout.sessions.listLineItems(session.id, {
    limit: 100,
    expand: ['data.price.product'],
  })

  const paid: PaidLine[] = []
  for (const item of lineItems.data) {
    // The Sanity variant's ID, which the photo's variants list as stripePriceId.
    const priceId = variantKeyOf(item)
    if (!priceId) continue
    const qty = item.quantity ?? 1

    const photo = await sanityClient.fetch(
      groq`*[_type == "photo" && $priceId in variants[].stripePriceId][0]{
        _id, title, image, editionSize,
        "aspectRatio": image.asset->metadata.dimensions.aspectRatio,
        "variant": variants[stripePriceId == $priceId][0]{ size, frame, mount }
      }`,
      { priceId }
    )

    paid.push({
      photoId: photo?._id ?? '',
      photoTitle: photo?.title ?? item.description ?? 'Unknown print',
      size: photo?.variant?.size ?? '',
      frame: photo?.variant?.frame ?? '',
      mount: photo?.variant?.mount === true,
      qty,
      imageUrl: photo?.image ? urlFor(photo.image).width(120).height(120).fit('crop').format('jpg').url() : '',
      printFileUrl: await getPrintFileUrlByPriceId(priceId),
      orientation: photo?.aspectRatio && photo.aspectRatio > 1 ? 'Horizontal' : 'Vertical',
      unitPrice: item.price?.unit_amount ?? undefined,
      limited: Boolean(photo?._id) && photo.editionSize != null,
    })
  }

  const shippingDetails = session.collected_information?.shipping_details
  const address = shippingDetails?.address
  const country = address?.country ?? 'GB'
  const region = getProviderForCountry(country).region
  const customerName = shippingDetails?.name ?? session.customer_details?.name ?? 'Customer'
  const customerEmail = session.customer_details?.email ?? ''
  const addressLines = [
    address?.line1,
    address?.line2,
    [address?.city, address?.postal_code].filter(Boolean).join(' '),
    address?.country,
  ].filter((v): v is string => Boolean(v))
  const total = session.amount_total ?? 0
  const items = paid.map(i => ({ photoTitle: i.photoTitle, size: i.size, frame: i.frame, ...(i.mount ? { mount: true } : {}), qty: i.qty }))

  // What was bought and where it goes, saved before anything else so the record is useful
  // even if a later step fails.
  await markOrder(session.id, {
    region,
    customerName,
    customerEmail,
    shippingAddress: addressLines.join(', '),
    items,
    total,
  })

  if (!claim.editionsCounted) {
    await countEditions(session.id, paid.filter(i => i.limited).map(i => ({ photoId: i.photoId, qty: i.qty })))
  }

  if (!claim.customerEmailed) {
    await sendConfirmation(session.id, { customerName, customerEmail, total, addressLines, lines: paid })
  }

  if (!claim.dispatched) {
    const fulfilmentOrder: FulfilmentOrder = {
      sessionId: session.id,
      region,
      country,
      currency: (session.currency ?? 'gbp').toUpperCase(),
      customerName,
      customerEmail,
      shippingAddress: addressLines.join(', '),
      addressLines,
      street1: address?.line1 ?? undefined,
      street2: address?.line2 ?? undefined,
      city: address?.city ?? '',
      state: address?.state ?? undefined,
      zipcode: address?.postal_code ?? undefined,
      total,
      lines: paid.map((i): FulfilmentLine => ({
        photoId: i.photoId,
        photoTitle: i.photoTitle,
        size: i.size as FulfilmentLine['size'],
        frame: i.frame as FulfilmentLine['frame'],
        mount: i.mount,
        qty: i.qty,
        printFileUrl: i.printFileUrl,
        orientation: i.orientation,
        unitPrice: i.unitPrice,
      })),
    }

    let result: FulfilmentResult
    try {
      result = await dispatch(fulfilmentOrder)
    } catch (err) {
      console.error('Fulfilment dispatch failed:', err)
      result = { ok: false, provider: 'none', error: String(err) }
    }

    const automated = result.ok && (result.provider === 'artelo' || result.provider === 'prodigi') ? result.provider : undefined
    const providerOrderId = result.ok ? result.providerOrderId : undefined
    let providerNote = result.ok ? result.note : undefined

    try {
      await markOrder(session.id, {
        dispatched: true,
        fulfilment: automated ?? 'manual',
        ...(automated === 'artelo' && providerOrderId ? { arteloOrderId: providerOrderId } : {}),
        ...(automated === 'prodigi' && providerOrderId ? { prodigiOrderId: providerOrderId } : {}),
        status: result.ok ? (automated ? 'submitted' : 'manual') : 'failed',
      })
    } catch (err) {
      // The print order has gone, so this delivery must not fail: a retry would send it again.
      console.error('Order record could not be updated:', err)
      providerNote = [providerNote, `The order record was NOT updated in Sanity: ${String(err).slice(0, 300)}`]
        .filter(Boolean)
        .join(' ')
    }

    if (automated) {
      await notifyOwnerSubmitted(fulfilmentOrder, automated === 'artelo' ? 'Artelo' : 'Prodigi', providerOrderId, providerNote)
    }
  }

  return new Response(null, { status: 200 })
}

/**
 * The customer's confirmation. Best-effort: the order goes ahead whether or not it sends.
 * Resend's idempotency key stops a retried delivery sending it twice.
 */
async function sendConfirmation(
  sessionId: string,
  { customerName, customerEmail, total, addressLines, lines }: { customerName: string; customerEmail: string; total: number; addressLines: string[]; lines: PaidLine[] }
) {
  // Only once a verified domain sender is set, since onboarding@resend.dev can't email external recipients.
  if (!process.env.RESEND_API_KEY || !process.env.ORDER_EMAIL_FROM || !customerEmail) return
  const orderRef = orderRefFor(sessionId)
  try {
    const resend = new Resend(process.env.RESEND_API_KEY)
    const { error } = await resend.emails.send(
      {
        from: process.env.ORDER_EMAIL_FROM,
        to: customerEmail,
        // A customer who replies reaches the shop's inbox, not the sending address.
        replyTo: CONTACT_EMAIL,
        subject: confirmationSubject(orderRef),
        html: confirmationHtml({ customerName, orderRef, total, statusUrl: orderStatusUrl(sessionId), lines, addressLines }),
      },
      { idempotencyKey: `order-confirmation/${sessionId}` }
    )
    if (error) throw new Error(error.message)
    await markOrder(sessionId, { customerEmailed: true })
  } catch (err) {
    console.error('Order email failed to send:', err)
  }
}
