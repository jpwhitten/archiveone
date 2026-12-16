import { Resend } from 'resend'
import { getProviderForCountry } from '@/lib/order-routing'
import { variantLabel } from '@/lib/types'
import { orderRefFor } from '@/lib/order-ref'
import { banner, button, details, items, list, ownerEmail, paragraphs, section } from '@/lib/email-layout'
import type { FulfilmentOrder, FulfilmentProvider, FulfilmentResult } from './types'

/** Who to send it to and where it goes, shared by the order emails below. */
function orderBlocks(order: FulfilmentOrder): string[] {
  return [
    section('Items', items(order.lines.map(l => ({ title: l.photoTitle, detail: variantLabel(l), qty: l.qty })))),
    section(
      'Ship to',
      details([
        ['Name', order.customerName],
        ['Address', order.addressLines.join(', ')],
        ['Email', order.customerEmail || undefined],
      ])
    ),
  ]
}

const totalText = (order: FulfilmentOrder) => `£${(order.total / 100).toFixed(2)}`

/** An order the owner has to place with the print company by hand. */
export function manualOrderHtml(order: FulfilmentOrder): string {
  const provider = getProviderForCountry(order.country)
  return ownerEmail({
    heading: `Order to place by hand · ${totalText(order)}`,
    sub: `Ref ${orderRefFor(order.sessionId)}`,
    blocks: [
      order.fallbackReason
        ? banner('warn', `The automatic order failed: place it with ${provider.name} by hand`, order.fallbackReason)
        : banner('warn', `Place this order with ${provider.name}`, 'Orders to this country are not sent to the print company automatically yet.'),
      ...orderBlocks(order),
      button(provider.url, `Open ${provider.name}`),
    ],
  })
}

/** An order that went to the print company on its own: for the owner's records. */
export function submittedOrderHtml(order: FulfilmentOrder, providerName: string, providerOrderId?: string, note?: string): string {
  return ownerEmail({
    heading: `New order · ${totalText(order)}`,
    sub: `Ref ${orderRefFor(order.sessionId)} · sent to ${providerName}`,
    blocks: [
      note
        ? banner('warn', `Sent to ${providerName}, but check this order`, note)
        : banner('ok', `Sent to ${providerName}: nothing to do`, `It will be printed and shipped, and the customer emailed tracking details when it leaves.`),
      section('Order', details([['Reference', orderRefFor(order.sessionId)], ['Total', totalText(order)], [`${providerName} order`, providerOrderId]])),
      ...orderBlocks(order),
    ],
  })
}

export const emailProvider: FulfilmentProvider = {
  name: 'email',
  async submit(order: FulfilmentOrder): Promise<FulfilmentResult> {
    if (!process.env.RESEND_API_KEY || !process.env.OWNER_EMAIL) {
      return { ok: false, provider: 'email', error: 'email not configured' }
    }
    try {
      const resend = new Resend(process.env.RESEND_API_KEY)
      const { error } = await resend.emails.send({
        from: process.env.ORDER_EMAIL_FROM || 'Archive One <onboarding@resend.dev>',
        to: process.env.OWNER_EMAIL,
        subject: order.fallbackReason
          ? `⚠️ Place by hand: automatic order failed — ${order.customerName} · ${order.city}, ${order.country}`
          : `New Order — ${order.customerName} · ${order.city}, ${order.country}`,
        html: manualOrderHtml(order),
      })
      // Resend reports most failures in its answer rather than by throwing.
      if (error) return { ok: false, provider: 'email', error: error.message }
      return { ok: true, provider: 'email' }
    } catch (err) {
      return { ok: false, provider: 'email', error: String(err) }
    }
  },
}

// Brief owner notification when an order was auto-submitted to a print provider.
// `note` carries anything the provider flagged (shown prominently). Best-effort: never throws.
export async function notifyOwnerSubmitted(
  order: FulfilmentOrder,
  providerName: string,
  providerOrderId?: string,
  note?: string
): Promise<void> {
  if (!process.env.RESEND_API_KEY || !process.env.OWNER_EMAIL) return
  try {
    const resend = new Resend(process.env.RESEND_API_KEY)
    const { error } = await resend.emails.send({
      from: process.env.ORDER_EMAIL_FROM || 'Archive One <onboarding@resend.dev>',
      to: process.env.OWNER_EMAIL,
      subject: `${note ? '⚠️' : '✅'} New order ${orderRefFor(order.sessionId)} · ${totalText(order)}: sent to ${providerName}`,
      html: submittedOrderHtml(order, providerName, providerOrderId, note),
    })
    if (error) console.error(`${providerName}-submitted notice not sent:`, error.message)
  } catch (err) {
    console.error(`${providerName}-submitted notice failed:`, err)
  }
}

// Sent by the daily catch-up (/api/cron/orders) when it finds paid checkouts the Stripe webhook
// never recorded, and has now processed them. Means the webhook needs looking at. Never throws.
export async function notifyOwnerRecovered(refs: string[]): Promise<void> {
  if (!refs.length || !process.env.RESEND_API_KEY || !process.env.OWNER_EMAIL) return
  try {
    const resend = new Resend(process.env.RESEND_API_KEY)
    const several = refs.length > 1
    const { error } = await resend.emails.send({
      from: process.env.ORDER_EMAIL_FROM || 'Archive One <onboarding@resend.dev>',
      to: process.env.OWNER_EMAIL,
      subject: `⚠️ ${refs.length} paid order${several ? 's' : ''} recovered by the daily check`,
      html: ownerEmail({
        heading: `${several ? `${refs.length} paid orders` : 'A paid order'} recovered`,
        sub: 'Found by the daily check',
        blocks: [
          banner(
            'warn',
            'The Stripe webhook missed these',
            `${several ? 'They have' : 'It has'} now been processed as normal: recorded, the customer emailed, and the print ordered, a day or so late.`
          ),
          section(several ? 'Orders' : 'Order', list(refs)),
          section('What to do', paragraphs(["Look at the webhook's recent deliveries in Stripe (Developers → Webhooks) to see why it missed them, so the next order is not late too."])),
        ],
      }),
    })
    if (error) console.error('Recovered-orders notice not sent:', error.message)
  } catch (err) {
    console.error('Recovered-orders notice failed:', err)
  }
}
