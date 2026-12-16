// Emails the owner (OWNER_EMAIL) when something needs attention: a webhook that is
// misconfigured or failing, a daily job that could not finish. Every alert is also logged.
//
// `once` names the problem. Resend keeps an idempotency key for 24 hours, so an alert sent
// again with the same `once` is dropped: build it from the problem plus a time bucket
// (see hourly/daily) or an order id, so a burst of failures sends one email, not hundreds.
// Never throws: an alert must not break the thing it reports on.

export interface Alert {
  subject: string
  /** Plain-text paragraphs. */
  lines: string[]
  once?: string
}

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** "2026-12-16T15": one alert per problem per hour. */
export const hourly = (problem: string, now = new Date()) => `${problem}/${now.toISOString().slice(0, 13)}`
/** "2026-12-16": one alert per problem per day. */
export const daily = (problem: string, now = new Date()) => `${problem}/${now.toISOString().slice(0, 10)}`

export async function alertOwner({ subject, lines, once }: Alert): Promise<void> {
  console.error(`Alert: ${subject} — ${lines.join(' ')}`)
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
        html: `<div style="font:15px -apple-system,Segoe UI,sans-serif;color:#0a0a0a;padding:24px">${lines
          .map(l => `<p>${escapeHtml(l)}</p>`)
          .join('')}</div>`,
      },
      once ? { idempotencyKey: `alert/${once}` } : undefined
    )
    // A repeat within the day comes back as an idempotency error: that is the point.
    if (error) console.error(`Alert email not sent (${subject}):`, error.message)
  } catch (err) {
    console.error(`Alert email failed (${subject}):`, err)
  }
}
