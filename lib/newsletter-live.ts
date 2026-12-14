import { Resend } from 'resend'
import { subscribe, type NewsletterDeps, type SubscribeOutcome } from '@/lib/newsletter'

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export function newsletterConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY)
}

const liveDeps: NewsletterDeps = {
  async saveContact(email) {
    const resend = new Resend(process.env.RESEND_API_KEY)
    // RESEND_SEGMENT_ID is optional: without it the address simply joins the contact list.
    const segment = process.env.RESEND_SEGMENT_ID
    const { error } = await resend.contacts.create({
      email,
      unsubscribed: false,
      ...(segment ? { segments: [{ id: segment }] } : {}),
    })
    if (error) throw new Error(`${error.name}: ${error.message}`)
  },
  async notifyOwner(email, reason) {
    const owner = process.env.OWNER_EMAIL
    if (!owner) return false
    const resend = new Resend(process.env.RESEND_API_KEY)
    const { error } = await resend.emails.send({
      from: process.env.ORDER_EMAIL_FROM || 'Archive One <onboarding@resend.dev>',
      to: owner,
      subject: `Newsletter sign-up to add by hand: ${email}`,
      html: `<p><strong>${escapeHtml(email)}</strong> signed up for emails on the site, but could not be added to your Resend contacts automatically.</p>
<p>Reason given by Resend: ${escapeHtml(reason)}</p>
<p>Add the address to your contacts by hand. If the reason mentions a restricted API key, replace RESEND_API_KEY in Vercel with a full-access key and these emails will stop.</p>`,
    })
    if (error) throw new Error(error.message)
    return true
  },
}

export function subscribeToNewsletter(email: string): Promise<SubscribeOutcome> {
  return subscribe(email, liveDeps)
}
