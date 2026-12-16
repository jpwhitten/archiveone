import { Resend } from 'resend'
import { subscribe, type NewsletterDeps, type SubscribeOutcome } from '@/lib/newsletter'
import { banner, list, ownerEmail, paragraphs, section } from '@/lib/email-layout'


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
      html: ownerEmail({
        heading: 'Newsletter sign-up to add by hand',
        sub: email,
        blocks: [
          banner('warn', 'Someone signed up, but could not be added automatically', `Resend said: ${reason}`),
          section('Email address', list([email])),
          section(
            'What to do',
            paragraphs([
              'Add the address to your contacts in Resend by hand.',
              'If the reason mentions a restricted API key, replace RESEND_API_KEY in Vercel with a full-access key and these emails will stop.',
            ])
          ),
        ],
      }),
    })
    if (error) throw new Error(error.message)
    return true
  },
}

export function subscribeToNewsletter(email: string): Promise<SubscribeOutcome> {
  return subscribe(email, liveDeps)
}
