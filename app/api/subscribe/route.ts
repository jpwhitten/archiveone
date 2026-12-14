import { isValidEmail, normaliseEmail } from '@/lib/newsletter'
import { newsletterConfigured, subscribeToNewsletter } from '@/lib/newsletter-live'

export const dynamic = 'force-dynamic'

const json = (body: unknown, status = 200) => Response.json(body, { status })

export async function POST(req: Request) {
  // Only the site's own form may post here.
  const origin = req.headers.get('origin')
  const host = req.headers.get('host')
  if (!origin || !host || new URL(origin).host !== host) {
    return json({ error: 'Not allowed' }, 403)
  }

  let body: { email?: unknown; company?: unknown }
  try {
    body = await req.json()
  } catch {
    return json({ error: 'Bad request' }, 400)
  }

  // "company" is a field people never see. Anything that fills it in is a bot: say thanks, do nothing.
  if (typeof body.company === 'string' && body.company.length > 0) return json({ ok: true })

  const email = normaliseEmail(body.email)
  if (!isValidEmail(email)) return json({ error: 'Enter a valid email address.' }, 400)

  if (!newsletterConfigured()) return json({ error: 'Sign-up is not available right now.' }, 503)

  const outcome = await subscribeToNewsletter(email)
  if (outcome === 'failed') {
    console.error('Newsletter sign-up could not be saved or forwarded')
    return json({ error: 'Something went wrong. Please try again.' }, 502)
  }
  return json({ ok: true })
}
