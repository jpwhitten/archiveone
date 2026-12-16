// Emails the owner (OWNER_EMAIL) when something needs attention: a webhook that is
// misconfigured or failing, a daily job that could not finish. Every alert is also logged.
//
// `once` names the problem. Resend keeps an idempotency key for 24 hours, so an alert sent
// again with the same `once` is dropped: build it from the problem plus a time bucket
// (see hourly/daily) or an order id, so a burst of failures sends one email, not hundreds.
// Never throws: an alert must not break the thing it reports on.

import { banner, ownerEmail, paragraphs, section } from '@/lib/email-layout'

export interface Alert {
  subject: string
  /** What went wrong, in plain words. */
  what: string
  /** What to do about it. */
  action: string
  once?: string
}

/** The alert as an email, in the layout of the other emails to the owner. */
export function alertHtml({ subject, what, action }: Alert): string {
  return ownerEmail({
    heading: subject,
    sub: 'Needs your attention',
    blocks: [banner('warn', 'What happened', what), section('What to do', paragraphs([action]))],
  })
}

/** "2026-12-16T15": one alert per problem per hour. */
export const hourly = (problem: string, now = new Date()) => `${problem}/${now.toISOString().slice(0, 13)}`
/** "2026-12-16": one alert per problem per day. */
export const daily = (problem: string, now = new Date()) => `${problem}/${now.toISOString().slice(0, 10)}`

export async function alertOwner(alert: Alert): Promise<void> {
  const { subject, what, action, once } = alert
  console.error(`Alert: ${subject} — ${what} ${action}`)
  if (!process.env.RESEND_API_KEY || !process.env.OWNER_EMAIL) return
  try {
    // Loaded here, not at the top, so modules that only might alert stay light in tests.
    const { Resend } = await import('resend')
    const resend = new Resend(process.env.RESEND_API_KEY)
    const { error } = await resend.emails.send(
      {
        from: process.env.ORDER_EMAIL_FROM || 'Archive One <onboarding@resend.dev>',
        to: process.env.OWNER_EMAIL,
        subject: `⚠️ ${subject}`,
        html: alertHtml(alert),
      },
      once ? { idempotencyKey: `alert/${once}` } : undefined
    )
    // A repeat within the day comes back as an idempotency error: that is the point.
    if (error) console.error(`Alert email not sent (${subject}):`, error.message)
  } catch (err) {
    console.error(`Alert email failed (${subject}):`, err)
  }
}
