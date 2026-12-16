import { Resend } from 'resend'
import { groq } from 'next-sanity'
import { sanityWriteClient } from '@/lib/sanity/client'
import { prodigiIsSandbox } from '@/lib/fulfillment/prodigi'
import { CONTACT_EMAIL } from '@/lib/site'
import { fetchProdigiOrder } from '@/lib/fulfillment/prodigi-tracking'
import { syncShipping, type StoredOrder, type SyncDeps, type SyncOutcome } from '@/lib/shipping-sync'

// Connects the shipping sync to the real services: order records in Sanity, order status
// from Prodigi, email through Resend.

function isConflict(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { statusCode?: number }).statusCode === 409
}

export const liveDeps: SyncDeps = {
  loadOrder(sessionId) {
    return sanityWriteClient.fetch<StoredOrder | null>(
      groq`*[_type == "order" && _id == $id][0]{
        _id, _rev, sessionId, customerName, customerEmail, prodigiOrderId, status, items, shipments
      }`,
      { id: `order.${sessionId}` }
    )
  },
  fetchProdigiOrder,
  async claim(order, shipments, status) {
    try {
      await sanityWriteClient
        .patch(order._id)
        .ifRevisionId(order._rev)
        .setIfMissing({ shipments: [] })
        .append('shipments', shipments)
        .set({ status })
        .commit()
      return true
    } catch (err) {
      if (isConflict(err)) return false
      throw err
    }
  },
  async release(order, shipmentKeys, status) {
    await sanityWriteClient
      .patch(order._id)
      .unset(shipmentKeys.map(k => `shipments[_key=="${k}"]`))
      .set({ status })
      .commit()
  },
  emailConfigured() {
    return Boolean(process.env.RESEND_API_KEY && process.env.ORDER_EMAIL_FROM)
  },
  async sendEmail(to, subject, html) {
    const resend = new Resend(process.env.RESEND_API_KEY)
    const { error } = await resend.emails.send({ from: process.env.ORDER_EMAIL_FROM!, to, replyTo: CONTACT_EMAIL, subject, html })
    if (error) throw new Error(`Resend: ${error.message}`)
  },
  sandbox: prodigiIsSandbox,
}

/** Brings one order up to date and emails the customer about anything newly shipped. */
export function syncOrderShipping(sessionId: string): Promise<SyncOutcome> {
  return syncShipping(sessionId, liveDeps)
}

/** Sessions of Prodigi orders that have not fully shipped yet, newest first. */
export async function openProdigiSessions(limit = 25): Promise<string[]> {
  const since = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString()
  return sanityWriteClient.fetch<string[]>(
    groq`*[_type == "order" && fulfilment == "prodigi" && status == "submitted"
          && defined(prodigiOrderId) && createdAt > $since]
          | order(createdAt desc)[0...$limit].sessionId`,
    { since, limit }
  )
}
