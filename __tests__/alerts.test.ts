/** @jest-environment node */
import { alertOwner, daily, hourly } from '../lib/alerts'

const send = jest.fn()
jest.mock('resend', () => ({ Resend: jest.fn(() => ({ emails: { send } })) }))

const env = { ...process.env }
beforeEach(() => {
  send.mockReset().mockResolvedValue({ data: { id: 'em_1' }, error: null })
  process.env.RESEND_API_KEY = 're_test'
  process.env.OWNER_EMAIL = 'owner@example.com'
  process.env.ORDER_EMAIL_FROM = 'Archive One <info@example.com>'
  jest.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  process.env = { ...env }
  jest.restoreAllMocks()
})

test('emails the owner, flagged, with what happened and what to do, and the text escaped', async () => {
  await alertOwner({ subject: 'Webhook failing', what: 'Signature <bad>.', action: 'Check the secret.' })
  const [email, options] = send.mock.calls[0]
  expect(email).toMatchObject({ to: 'owner@example.com', from: 'Archive One <info@example.com>', subject: '⚠️ Webhook failing' })
  expect(email.html).toContain('What happened')
  expect(email.html).toContain('Signature &lt;bad&gt;.')
  expect(email.html).toContain('What to do')
  expect(email.html).toContain('Check the secret.')
  expect(email.html).not.toContain('<bad>')
  expect(options).toBeUndefined()
})

test('a repeat of the same problem is sent with the same idempotency key, so Resend drops it', async () => {
  const now = new Date('2026-12-16T15:42:00Z')
  expect(hourly('stripe-webhook-signature', now)).toBe('stripe-webhook-signature/2026-12-16T15')
  expect(daily('cron-orders-failed', now)).toBe('cron-orders-failed/2026-12-16')
  await alertOwner({ subject: 'x', what: 'w', action: 'a', once: hourly('stripe-webhook-signature', now) })
  expect(send.mock.calls[0][1]).toEqual({ idempotencyKey: 'alert/stripe-webhook-signature/2026-12-16T15' })
})

test('never throws: not set up, Resend refusing, or Resend down', async () => {
  delete process.env.OWNER_EMAIL
  await expect(alertOwner({ subject: 'x', what: 'w', action: 'a' })).resolves.toBeUndefined()
  expect(send).not.toHaveBeenCalled()

  process.env.OWNER_EMAIL = 'owner@example.com'
  send.mockResolvedValueOnce({ data: null, error: { message: 'idempotent request already processed' } })
  await expect(alertOwner({ subject: 'x', what: 'w', action: 'a' })).resolves.toBeUndefined()
  send.mockRejectedValueOnce(new Error('network'))
  await expect(alertOwner({ subject: 'x', what: 'w', action: 'a' })).resolves.toBeUndefined()
})
