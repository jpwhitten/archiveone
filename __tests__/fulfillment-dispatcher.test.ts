import { dispatch } from '@/lib/fulfillment/dispatcher'
import type { FulfilmentOrder, FulfilmentProvider, FulfilmentResult } from '@/lib/fulfillment/types'

beforeEach(() => {
  process.env.ARTELO_ENABLED = 'true'
  delete process.env.PRODIGI_ENABLED
})

function makeOrder(country: string): FulfilmentOrder {
  return {
    sessionId: 'cs_1', region: 'US', country,
    customerName: 'A', customerEmail: 'a@b.com',
    shippingAddress: 'x', addressLines: ['x'], city: 'NY', total: 100,
    lines: [{ photoId: 'p', photoTitle: 'T', size: 'A4', frame: 'Unframed', qty: 1, printFileUrl: 'u' }],
  }
}

const okArtelo: FulfilmentProvider = { name: 'artelo', async submit() { return { ok: true, provider: 'artelo', providerOrderId: 'AO1' } } }
const failArtelo: FulfilmentProvider = { name: 'artelo', async submit() { return { ok: false, provider: 'artelo', error: 'boom' } } }
const okEmail: FulfilmentProvider = { name: 'email', async submit() { return { ok: true, provider: 'email' } } }

test('US order goes to Artelo when it succeeds', async () => {
  const res = await dispatch(makeOrder('US'), { artelo: okArtelo, email: okEmail })
  expect(res.ok).toBe(true)
  expect(res.provider).toBe('artelo')
})

test('US order falls back to email when Artelo fails', async () => {
  const res = await dispatch(makeOrder('US'), { artelo: failArtelo, email: okEmail })
  expect(res.ok).toBe(true)
  expect(res.provider).toBe('email')
})

test('non-US order goes straight to email when Prodigi is off', async () => {
  let arteloCalled = false
  const spyArtelo: FulfilmentProvider = { name: 'artelo', async submit() { arteloCalled = true; return { ok: false, provider: 'artelo', error: '' } } }
  const res = await dispatch(makeOrder('GB'), { artelo: spyArtelo, email: okEmail })
  expect(res.provider).toBe('email')
  expect(arteloCalled).toBe(false)
})

test('ARTELO_ENABLED=false sends US to email', async () => {
  const res = await dispatch(makeOrder('US'), { artelo: okArtelo, email: okEmail, arteloEnabled: false })
  expect(res.provider).toBe('email')
})

const okProdigi: FulfilmentProvider = { name: 'prodigi', async submit() { return { ok: true, provider: 'prodigi', providerOrderId: 'ord_1' } } }
const failProdigi: FulfilmentProvider = { name: 'prodigi', async submit() { return { ok: false, provider: 'prodigi', error: 'boom' } } }

test.each(['GB', 'FR', 'AU', 'JP'])('%s order goes to Prodigi when enabled', async country => {
  const res = await dispatch(makeOrder(country), { artelo: okArtelo, prodigi: okProdigi, email: okEmail, prodigiEnabled: true })
  expect(res.provider).toBe('prodigi')
})

test('non-US order falls back to email when Prodigi fails', async () => {
  const res = await dispatch(makeOrder('GB'), { artelo: okArtelo, prodigi: failProdigi, email: okEmail, prodigiEnabled: true })
  expect(res.ok).toBe(true)
  expect(res.provider).toBe('email')
})

test('PRODIGI_ENABLED env switches Prodigi on', async () => {
  process.env.PRODIGI_ENABLED = 'true'
  const res = await dispatch(makeOrder('DE'), { artelo: okArtelo, prodigi: okProdigi, email: okEmail })
  expect(res.provider).toBe('prodigi')
})

test('a US order never reaches Prodigi, even when Artelo fails or is off', async () => {
  let prodigiCalled = false
  const spyProdigi: FulfilmentProvider = { name: 'prodigi', async submit() { prodigiCalled = true; return { ok: true, provider: 'prodigi' } } }
  const failed = await dispatch(makeOrder('US'), { artelo: failArtelo, prodigi: spyProdigi, email: okEmail, prodigiEnabled: true })
  const off = await dispatch(makeOrder('CA'), { artelo: okArtelo, prodigi: spyProdigi, email: okEmail, arteloEnabled: false, prodigiEnabled: true })
  expect(failed.provider).toBe('email')
  expect(off.provider).toBe('email')
  expect(prodigiCalled).toBe(false)
})

test('a failed provider passes its reason on to the manual email and logs it', async () => {
  const log = jest.spyOn(console, 'error').mockImplementation(() => {})
  let received: FulfilmentOrder | undefined
  const spyEmail: FulfilmentProvider = { name: 'email', async submit(o) { received = o; return { ok: true, provider: 'email' } } }
  await dispatch(makeOrder('GB'), { artelo: okArtelo, prodigi: failProdigi, email: spyEmail, prodigiEnabled: true })
  expect(received?.fallbackReason).toBe('prodigi: boom')
  expect(log).toHaveBeenCalledWith(expect.stringContaining('boom'))
  log.mockRestore()
})

test('an order that was never automated carries no failure reason', async () => {
  let received: FulfilmentOrder | undefined
  const spyEmail: FulfilmentProvider = { name: 'email', async submit(o) { received = o; return { ok: true, provider: 'email' } } }
  await dispatch(makeOrder('GB'), { artelo: okArtelo, prodigi: okProdigi, email: spyEmail })
  expect(received?.fallbackReason).toBeUndefined()
})
