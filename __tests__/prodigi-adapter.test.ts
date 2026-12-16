import { buildProdigiOrder, prodigiProvider, unfulfillableReason } from '@/lib/fulfillment/prodigi'
import type { FulfilmentOrder } from '@/lib/fulfillment/types'

function order(
  line: Partial<FulfilmentOrder['lines'][0]> = {},
  top: Partial<FulfilmentOrder> = {}
): FulfilmentOrder {
  return {
    sessionId: 'cs_test_123',
    region: 'UK',
    country: 'GB',
    currency: 'GBP',
    customerName: 'Sarah M',
    customerEmail: 'sarah@example.com',
    shippingAddress: '14 Park Lane, London W1K 1AA, GB',
    addressLines: ['14 Park Lane', 'London W1K 1AA', 'GB'],
    street1: '14 Park Lane',
    city: 'London',
    zipcode: 'W1K 1AA',
    total: 9000,
    lines: [{
      photoId: 'photo-1',
      photoTitle: 'Inca Terns',
      size: 'A3',
      frame: 'Black',
      qty: 2,
      printFileUrl: 'https://cdn.example.com/master.jpg',
      unitPrice: 9000,
      ...line,
    }],
    ...top,
  }
}

const realFetch = global.fetch
const env = { ...process.env }
let fetchMock: jest.Mock

function respond(status: number, body: unknown) {
  fetchMock.mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
  })
}

beforeEach(() => {
  fetchMock = jest.fn()
  global.fetch = fetchMock as unknown as typeof fetch
  process.env.PRODIGI_API_KEY = 'key-123'
  delete process.env.PRODIGI_SANDBOX
  delete process.env.PRODIGI_SHIPPING_METHOD
})

afterEach(() => {
  global.fetch = realFetch
  process.env = { ...env }
})

describe('unfulfillableReason', () => {
  test('flags a line with no print master', () => {
    expect(unfulfillableReason(order({ printFileUrl: undefined }))).toMatch(/master/i)
  })

  test('flags an unmapped size', () => {
    // @ts-expect-error testing an out-of-range size
    expect(unfulfillableReason(order({ size: 'A9' }))).toMatch(/mapping/i)
  })

  test('flags a missing street or city', () => {
    expect(unfulfillableReason(order({}, { street1: undefined, addressLines: [] }))).toMatch(/address/i)
    expect(unfulfillableReason(order({}, { city: '' }))).toMatch(/address/i)
  })

  test.each(['tif', 'tiff', 'pdf', 'psd'])('flags a .%s print master', ext => {
    expect(unfulfillableReason(order({ printFileUrl: `https://cdn.sanity.io/files/p/production/abc.${ext}` }))).toMatch(/only prints JPG or PNG/)
  })

  test('flags a print master with no file extension', () => {
    expect(unfulfillableReason(order({ printFileUrl: 'https://cdn.example.com/master' }))).toMatch(/JPG or PNG/)
  })

  test.each(['abc.jpg', 'abc.JPEG', 'abc.png', 'abc.jpg?dl=master.jpg'])('accepts %s', file => {
    expect(unfulfillableReason(order({ printFileUrl: `https://cdn.sanity.io/files/p/production/${file}` }))).toBeNull()
  })

  test('flags a mount on an unframed print, naming the variant', () => {
    expect(unfulfillableReason(order({ frame: 'Unframed', mount: true }))).toMatch(/No Prodigi mapping for A3 · Unframed · Mount/)
  })

  test('is null for a complete order', () => {
    expect(unfulfillableReason(order())).toBeNull()
  })
})

describe('buildProdigiOrder', () => {
  test('maps the order onto the Prodigi create-order body', () => {
    expect(buildProdigiOrder(order({}, { street2: 'Flat 2', state: 'Greater London' }))).toEqual({
      merchantReference: 'cs_test_123',
      idempotencyKey: 'cs_test_123',
      shippingMethod: 'Standard',
      recipient: {
        name: 'Sarah M',
        email: 'sarah@example.com',
        address: {
          line1: '14 Park Lane',
          line2: 'Flat 2',
          postalOrZipCode: 'W1K 1AA',
          countryCode: 'GB',
          townOrCity: 'London',
          stateOrCounty: 'Greater London',
        },
      },
      items: [{
        merchantReference: 'cs_test_123-0',
        sku: 'GLOBAL-CFP-A3',
        copies: 2,
        sizing: 'fillPrintArea',
        attributes: { color: 'black' },
        recipientCost: { amount: '90.00', currency: 'GBP' },
        assets: [{ printArea: 'default', url: 'https://cdn.example.com/master.jpg' }],
      }],
    })
  })

  test('a mounted line orders the mounted frame', () => {
    const item = buildProdigiOrder(order({ mount: true })).items[0]
    expect(item.sku).toBe('GLOBAL-CFPM-A3')
    expect(item.attributes).toEqual({ color: 'black', mountColor: 'Snow white' })
  })

  test('omits optional fields that are absent', () => {
    const body = buildProdigiOrder(order({ unitPrice: undefined }, { customerEmail: '' }))
    expect(body.recipient).not.toHaveProperty('email')
    expect(body.recipient.address).not.toHaveProperty('line2')
    expect(body.recipient.address).not.toHaveProperty('stateOrCounty')
    expect(body.items[0]).not.toHaveProperty('recipientCost')
  })

  test('PRODIGI_SHIPPING_METHOD overrides the method; nonsense falls back to Standard', () => {
    process.env.PRODIGI_SHIPPING_METHOD = 'Budget'
    expect(buildProdigiOrder(order()).shippingMethod).toBe('Budget')
    process.env.PRODIGI_SHIPPING_METHOD = 'Teleport'
    expect(buildProdigiOrder(order()).shippingMethod).toBe('Standard')
  })
})

describe('prodigiProvider.submit', () => {
  test('posts to the live API with the key and returns the Prodigi order id', async () => {
    respond(200, { outcome: 'Created', order: { id: 'ord_1', status: { issues: [] } } })
    const res = await prodigiProvider.submit(order())
    expect(res).toEqual({ ok: true, provider: 'prodigi', providerOrderId: 'ord_1' })
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://api.prodigi.com/v4.0/Orders')
    expect(init.method).toBe('POST')
    expect(init.headers['X-API-Key']).toBe('key-123')
    expect(JSON.parse(init.body).items[0].sku).toBe('GLOBAL-CFP-A3')
  })

  test('PRODIGI_SANDBOX=true targets the sandbox with the sandbox key and says so in the note', async () => {
    process.env.PRODIGI_SANDBOX = 'true'
    process.env.PRODIGI_SANDBOX_API_KEY = 'sandbox-key'
    respond(200, { outcome: 'Created', order: { id: 'ord_2' } })
    const res = await prodigiProvider.submit(order())
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.sandbox.prodigi.com/v4.0/Orders')
    expect(fetchMock.mock.calls[0][1].headers['X-API-Key']).toBe('sandbox-key')
    expect(res.ok && res.note).toMatch(/sandbox/i)
  })

  test('live uses PRODIGI_API_KEY even when a sandbox key is also set', async () => {
    process.env.PRODIGI_SANDBOX_API_KEY = 'sandbox-key'
    respond(200, { outcome: 'Created', order: { id: 'ord_3' } })
    await prodigiProvider.submit(order())
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.prodigi.com/v4.0/Orders')
    expect(fetchMock.mock.calls[0][1].headers['X-API-Key']).toBe('key-123')
  })

  test('the sandbox never falls back to the live key', async () => {
    process.env.PRODIGI_SANDBOX = 'true'
    delete process.env.PRODIGI_SANDBOX_API_KEY
    const res = await prodigiProvider.submit(order())
    expect(res).toEqual({ ok: false, provider: 'prodigi', error: 'PRODIGI_SANDBOX_API_KEY not set' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  test('a replayed order (AlreadyExists) is a success with the original id', async () => {
    respond(200, { outcome: 'AlreadyExists', order: { id: 'ord_1' } })
    expect(await prodigiProvider.submit(order())).toEqual({ ok: true, provider: 'prodigi', providerOrderId: 'ord_1' })
  })

  test('an order created with issues is still a success, with the issues in the note', async () => {
    respond(200, {
      outcome: 'CreatedWithIssues',
      order: { id: 'ord_3', status: { issues: [{ errorCode: 'x', description: 'Asset failed to download' }] } },
    })
    const res = await prodigiProvider.submit(order())
    expect(res.ok).toBe(true)
    expect(res.ok && res.providerOrderId).toBe('ord_3')
    expect(res.ok && res.note).toMatch(/Asset failed to download/)
  })

  test('an API rejection fails with the status so the dispatcher can fall back', async () => {
    respond(400, { outcome: 'ValidationFailed' })
    const res = await prodigiProvider.submit(order())
    expect(res.ok).toBe(false)
    expect(!res.ok && res.error).toMatch(/Prodigi 400/)
  })

  test('a network error fails rather than throwing', async () => {
    fetchMock.mockRejectedValue(new Error('socket hang up'))
    const res = await prodigiProvider.submit(order())
    expect(res.ok).toBe(false)
    expect(!res.ok && res.error).toMatch(/socket hang up/)
  })

  test('does not call the API without a key or for an unfulfillable order', async () => {
    delete process.env.PRODIGI_API_KEY
    expect((await prodigiProvider.submit(order())).ok).toBe(false)
    process.env.PRODIGI_API_KEY = 'key-123'
    expect((await prodigiProvider.submit(order({ printFileUrl: undefined }))).ok).toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
