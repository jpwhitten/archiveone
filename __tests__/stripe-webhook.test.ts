/** @jest-environment node */
import Stripe from 'stripe'
import { checkoutFromWebhook } from '@/lib/stripe-webhook'

const secret = 'whsec_test_secret'
const stripe = new Stripe('sk_test_dummy', { apiVersion: '2026-05-27.dahlia' })
const sign = (payload: string, key = secret) => stripe.webhooks.generateTestHeaderString({ payload, secret: key })

const session = { id: 'cs_live_abc', object: 'checkout.session', payment_status: 'paid' }

const snapshot = (type = 'checkout.session.completed') =>
  JSON.stringify({ id: 'evt_1', object: 'event', type, data: { object: session } })

// The body Stripe sent for a live order: a thin event that only names the session.
const thin = (type = 'v1.checkout.session.completed', related: object | null = { id: 'cs_live_abc', type: 'checkout.session', url: '/v1/checkout/sessions/cs_live_abc' }) =>
  JSON.stringify({ id: 'evt_65abc', object: 'v2.core.event', type, livemode: true, created: '2026-12-16T15:32:05.195Z', related_object: related })

afterEach(() => jest.restoreAllMocks())

describe('checkoutFromWebhook', () => {
  test('a snapshot event carries the session itself', async () => {
    const body = snapshot()
    const retrieve = jest.spyOn(stripe.checkout.sessions, 'retrieve')
    expect(await checkoutFromWebhook(stripe, body, sign(body), secret)).toEqual({ kind: 'completed', session })
    expect(retrieve).not.toHaveBeenCalled()
  })

  test('a thin event is verified, then the session is read from Stripe', async () => {
    const body = thin()
    const retrieve = jest.spyOn(stripe.checkout.sessions, 'retrieve').mockResolvedValue(session as never)
    expect(await checkoutFromWebhook(stripe, body, sign(body), secret)).toEqual({ kind: 'completed', session })
    expect(retrieve).toHaveBeenCalledWith('cs_live_abc')
  })

  test('other events, in either format, are ignored', async () => {
    const retrieve = jest.spyOn(stripe.checkout.sessions, 'retrieve')
    for (const body of [snapshot('payment_intent.succeeded'), thin('v1.payment_intent.succeeded'), thin(undefined, null)]) {
      expect(await checkoutFromWebhook(stripe, body, sign(body), secret)).toEqual({ kind: 'ignored' })
    }
    expect(retrieve).not.toHaveBeenCalled()
  })

  test('a wrong signature is rejected in either format, without reading anything', async () => {
    const retrieve = jest.spyOn(stripe.checkout.sessions, 'retrieve')
    for (const body of [snapshot(), thin()]) {
      expect(await checkoutFromWebhook(stripe, body, sign(body, 'whsec_other'), secret)).toEqual({ kind: 'invalid' })
      expect(await checkoutFromWebhook(stripe, body, 'garbage', secret)).toEqual({ kind: 'invalid' })
    }
    expect(retrieve).not.toHaveBeenCalled()
  })
})
