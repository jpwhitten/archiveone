/** @jest-environment node */
import { GET } from '../app/api/cron/orders/route'
import { getStripe } from '../lib/stripe'
import { processPaidCheckout } from '../lib/process-order'
import { notifyOwnerRecovered } from '../lib/fulfillment/email'
import { findOrderBySession } from '../lib/sanity/orders'
import { orderRefFor } from '../lib/order-ref'
import { alertOwner } from '../lib/alerts'

jest.mock('../lib/sanity/client', () => ({ sanityWriteClient: {}, sanityClient: {} }))
jest.mock('next-sanity', () => ({ groq: String.raw }))
jest.mock('../lib/stripe', () => ({ getStripe: jest.fn() }))
jest.mock('../lib/process-order', () => ({ processPaidCheckout: jest.fn() }))
jest.mock('../lib/fulfillment/email', () => ({ notifyOwnerRecovered: jest.fn() }))
jest.mock('../lib/alerts', () => ({ ...jest.requireActual('../lib/alerts'), alertOwner: jest.fn() }))
jest.mock('../lib/sanity/orders', () => ({
  ...jest.requireActual('../lib/sanity/orders'),
  findOrderBySession: jest.fn(),
}))

const SITE = 'https://archiveone.studio/order/success?session_id={CHECKOUT_SESSION_ID}'
const checkout = (id: string, extra: object = {}) => ({ id, payment_status: 'paid', success_url: SITE, ...extra })

const env = { ...process.env }
const list = jest.fn()
const retrieve = jest.fn()
const request = (auth?: string) => new Request('https://archiveone.studio/api/cron/orders', auth ? { headers: { authorization: auth } } : {})

beforeEach(() => {
  jest.clearAllMocks()
  process.env.CRON_SECRET = 'cron-secret'
  ;(getStripe as jest.Mock).mockReturnValue({ checkout: { sessions: { list, retrieve } } })
  retrieve.mockImplementation(async (id: string) => ({ id, full: true }))
  jest.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => {
  process.env = { ...env }
  jest.restoreAllMocks()
})

/** Stripe's list is auto-paginated; for await walks every page. */
function stripeLists(...sessions: object[]) {
  list.mockReturnValue({ async *[Symbol.asyncIterator]() { yield* sessions } })
}

test('stays off without CRON_SECRET, and refuses anyone without it', async () => {
  delete process.env.CRON_SECRET
  expect((await GET(request('Bearer cron-secret'))).status).toBe(503)
  process.env.CRON_SECRET = 'cron-secret'
  expect((await GET(request())).status).toBe(401)
  expect((await GET(request('Bearer wrong'))).status).toBe(401)
  expect(list).not.toHaveBeenCalled()
})

test('processes paid checkouts with no finished record, and tells the owner', async () => {
  stripeLists(
    checkout('cs_missed'), // the webhook never recorded it
    checkout('cs_done'), // already finished
    checkout('cs_stuck'), // a claim that was abandoned long ago
    checkout('cs_unpaid', { payment_status: 'unpaid' }),
    checkout('cs_elsewhere', { success_url: 'https://example.com/thanks' }) // not this site's checkout
  )
  ;(findOrderBySession as jest.Mock).mockImplementation(async (id: string) => {
    if (id === 'cs_done') return { status: 'submitted' }
    if (id === 'cs_stuck') return { status: 'processing', claimedAt: '2026-01-01T00:00:00Z' }
    return null
  })
  ;(processPaidCheckout as jest.Mock).mockResolvedValue('processed')

  const res = await GET(request('Bearer cron-secret'))
  expect(res.status).toBe(200)
  expect(await res.json()).toEqual({ checked: 3, recovered: [orderRefFor('cs_missed'), orderRefFor('cs_stuck')], failed: [] })
  // Each is read again in full, then processed the webhook's way.
  expect((processPaidCheckout as jest.Mock).mock.calls.map(c => c[1])).toEqual([
    { id: 'cs_missed', full: true },
    { id: 'cs_stuck', full: true },
  ])
  expect(notifyOwnerRecovered).toHaveBeenCalledWith([orderRefFor('cs_missed'), orderRefFor('cs_stuck')])
  // Looks back three days, at completed checkouts only.
  const params = list.mock.calls[0][0]
  expect(params.status).toBe('complete')
  expect(Date.now() / 1000 - params.created.gte).toBeCloseTo(3 * 24 * 60 * 60, -2)
})

test('leaves a checkout the webhook is working on right now', async () => {
  stripeLists(checkout('cs_busy'))
  ;(findOrderBySession as jest.Mock).mockResolvedValue({ status: 'processing', claimedAt: new Date().toISOString() })
  expect(await (await GET(request('Bearer cron-secret'))).json()).toEqual({ checked: 1, recovered: [], failed: [] })
  expect(processPaidCheckout).not.toHaveBeenCalled()
})

test('one failure does not stop the rest, and the run reports it', async () => {
  stripeLists(checkout('cs_bad'), checkout('cs_good'))
  ;(findOrderBySession as jest.Mock).mockResolvedValue(null)
  ;(processPaidCheckout as jest.Mock).mockImplementation(async (_s: unknown, session: { id: string }) => {
    if (session.id === 'cs_bad') throw new Error('Sanity is down')
    return 'processed'
  })
  jest.spyOn(console, 'error').mockImplementation(() => {})

  const res = await GET(request('Bearer cron-secret'))
  expect(res.status).toBe(500)
  expect(await res.json()).toEqual({ checked: 2, recovered: [orderRefFor('cs_good')], failed: [orderRefFor('cs_bad')] })
  expect(notifyOwnerRecovered).toHaveBeenCalledWith([orderRefFor('cs_good')])
  // The failure is emailed too, at most once a day.
  const alert = (alertOwner as jest.Mock).mock.calls[0][0]
  expect(alert.lines[0]).toContain(orderRefFor('cs_bad'))
  expect(alert.once).toMatch(/^cron-orders-failed\/\d{4}-\d\d-\d\d$/)
})

test('when Stripe cannot be read at all, the owner is told nothing was checked', async () => {
  list.mockReturnValue({ async *[Symbol.asyncIterator]() { throw new Error('Invalid API Key provided') } })
  const res = await GET(request('Bearer cron-secret'))
  expect(res.status).toBe(500)
  const alert = (alertOwner as jest.Mock).mock.calls[0][0]
  expect(alert.subject).toBe('The daily order check could not run')
  expect(alert.lines[0]).toContain('Invalid API Key provided')
  expect(notifyOwnerRecovered).not.toHaveBeenCalled()
})

test('a clean run sends nothing', async () => {
  stripeLists(checkout('cs_done'))
  ;(findOrderBySession as jest.Mock).mockResolvedValue({ status: 'submitted' })
  expect((await GET(request('Bearer cron-secret'))).status).toBe(200)
  expect(alertOwner).not.toHaveBeenCalled()
  expect(notifyOwnerRecovered).toHaveBeenCalledWith([])
})
