/** @jest-environment node */
import { POST } from '../app/api/webhooks/stripe/route'
import { checkoutFromWebhook } from '../lib/stripe-webhook'
import { processPaidCheckout } from '../lib/process-order'
import { alertOwner } from '../lib/alerts'
import { orderRefFor } from '../lib/order-ref'

let signature: string | null = 't=1,v1=abc'
jest.mock('next/headers', () => ({ headers: async () => ({ get: () => signature }) }))
jest.mock('../lib/stripe', () => ({ getStripe: () => ({}) }))
jest.mock('../lib/stripe-webhook', () => ({ checkoutFromWebhook: jest.fn() }))
jest.mock('../lib/process-order', () => ({ processPaidCheckout: jest.fn() }))
jest.mock('../lib/alerts', () => ({ ...jest.requireActual('../lib/alerts'), alertOwner: jest.fn() }))

const env = { ...process.env }
const post = () => POST(new Request('https://www.archiveone.studio/api/webhooks/stripe', { method: 'POST', body: '{}' }))
const paid = { id: 'cs_live_abc12345', payment_status: 'paid' }

beforeEach(() => {
  jest.clearAllMocks()
  signature = 't=1,v1=abc'
  process.env.STRIPE_WEBHOOK_SECRET = 'whsec_live'
  ;(checkoutFromWebhook as jest.Mock).mockResolvedValue({ kind: 'completed', session: paid })
  ;(processPaidCheckout as jest.Mock).mockResolvedValue('processed')
})
afterEach(() => {
  process.env = { ...env }
})

const alerted = () => (alertOwner as jest.Mock).mock.calls.map(c => c[0])

test('a paid order is processed, without alerts', async () => {
  expect((await post()).status).toBe(200)
  expect(processPaidCheckout).toHaveBeenCalledWith({}, paid)
  expect(alertOwner).not.toHaveBeenCalled()
})

test('an unsigned request is not from Stripe: refused, and nobody is alerted', async () => {
  signature = null
  expect((await post()).status).toBe(400)
  expect(alertOwner).not.toHaveBeenCalled()
})

test('a missing webhook secret alerts the owner and makes Stripe retry', async () => {
  delete process.env.STRIPE_WEBHOOK_SECRET
  expect((await post()).status).toBe(500)
  expect(alerted()[0]).toMatchObject({ subject: 'Stripe webhook is not set up', once: expect.stringMatching(/^stripe-webhook-unset\//) })
})

test('a signature that does not match the secret alerts the owner, at most hourly', async () => {
  ;(checkoutFromWebhook as jest.Mock).mockResolvedValue({ kind: 'invalid' })
  expect((await post()).status).toBe(400)
  expect(alerted()[0]).toMatchObject({ subject: 'Stripe webhook signatures are failing', once: expect.stringMatching(/^stripe-webhook-signature\/\d{4}-\d\d-\d\dT\d\d$/) })
  expect(processPaidCheckout).not.toHaveBeenCalled()
})

test('an error partway through an order alerts once for that order, and Stripe retries', async () => {
  ;(processPaidCheckout as jest.Mock).mockRejectedValue(new Error('Sanity is down'))
  expect((await post()).status).toBe(500)
  expect(alerted()[0]).toMatchObject({ subject: `Order ${orderRefFor(paid.id)} hit an error`, once: 'order-error/cs_live_abc12345' })
  expect(alerted()[0].lines[0]).toContain('Sanity is down')
})

test('other events and unpaid checkouts are acknowledged quietly', async () => {
  ;(checkoutFromWebhook as jest.Mock).mockResolvedValueOnce({ kind: 'ignored' })
  expect((await post()).status).toBe(200)
  ;(checkoutFromWebhook as jest.Mock).mockResolvedValueOnce({ kind: 'completed', session: { ...paid, payment_status: 'unpaid' } })
  expect((await post()).status).toBe(200)
  expect(processPaidCheckout).not.toHaveBeenCalled()
  expect(alertOwner).not.toHaveBeenCalled()
})

test('another delivery already working on the order gets a retry, not an alert', async () => {
  ;(processPaidCheckout as jest.Mock).mockResolvedValue('busy')
  expect((await post()).status).toBe(409)
  expect(alertOwner).not.toHaveBeenCalled()
})
