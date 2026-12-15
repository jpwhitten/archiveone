import { arteloOrderBody, unfulfillableReason } from '@/lib/fulfillment/artelo'
import type { FulfilmentOrder } from '@/lib/fulfillment/types'

function order(overrides: Partial<FulfilmentOrder['lines'][0]> = {}): FulfilmentOrder {
  return {
    sessionId: 'cs_test_123',
    region: 'US',
    country: 'US',
    currency: 'GBP',
    customerName: 'Sarah M',
    customerEmail: 'sarah@example.com',
    shippingAddress: '14 Park Lane, NY',
    addressLines: ['14 Park Lane', 'New York'],
    city: 'New York',
    total: 5500,
    lines: [{
      photoId: 'photo-1',
      photoTitle: 'Inca Terns',
      size: 'A4',
      frame: 'Unframed',
      qty: 1,
      printFileUrl: 'https://cdn.example.com/master.jpg',
      ...overrides,
    }],
  }
}

test('returns a reason when a line has no print master', () => {
  expect(unfulfillableReason(order({ printFileUrl: undefined }))).toMatch(/master/i)
})

test('returns a reason for an unmapped size', () => {
  // @ts-expect-error testing an out-of-range size
  expect(unfulfillableReason(order({ size: 'A9' }))).toMatch(/mapping/i)
})

test('returns null when every line is mappable and has a master', () => {
  expect(unfulfillableReason(order())).toBeNull()
})

test('returns a reason for a mounted frame, naming the variant', () => {
  expect(unfulfillableReason(order({ frame: 'Black', mount: true }))).toMatch(/No Artelo mapping for A4 · Black · Mount/)
})

describe('arteloOrderBody', () => {
  const sessionId = 'cs_live_a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8s9T0u1V2w3X4y5Z6'

  test('describes each print with productInfo, as Artelo now requires', () => {
    const body = arteloOrderBody({ ...order({ size: 'A3', frame: 'Black', orientation: 'Horizontal', unitPrice: 9000 }), sessionId })
    expect(body.items[0]).toEqual({
      orderItemId: expect.any(String),
      quantity: 1,
      unitPrice: 90,
      productInfo: {
        catalogProductId: 'IndividualArtPrint',
        size: 'x11dot7x16dot5',
        frameColor: 'BlackOak',
        paperType: 'ArchivalMatteFineArt',
        orientation: 'Horizontal',
        includeMats: false,
        includeFramingService: true,
        designs: [
          {
            sourceImage: { url: 'https://cdn.example.com/master.jpg' },
            fitOptions: { canvas: 'Paper', style: 'Outside' },
          },
        ],
      },
    })
  })

  test('an unframed print skips the framing service', () => {
    const body = arteloOrderBody(order())
    expect(body.items[0].productInfo.includeFramingService).toBe(false)
    expect(body.items[0].productInfo.frameColor).toBe('Unframed')
  })

  test('keeps order and item references within Artelo\'s 40 characters, and unique per item', () => {
    const o = { ...order(), sessionId }
    o.lines = [o.lines[0], { ...o.lines[0], photoId: 'photo-2' }]
    const body = arteloOrderBody(o)
    expect(body.orderId.length).toBeLessThanOrEqual(40)
    expect(body.orderId).toBe(sessionId.slice(-40))
    const ids = body.items.map(i => i.orderItemId)
    ids.forEach(id => expect(id.length).toBeLessThanOrEqual(40))
    expect(new Set(ids).size).toBe(2)
  })

  test('sends the address with its country code and amounts in major units', () => {
    const body = arteloOrderBody(order())
    expect(body.customerAddress).toMatchObject({ name: 'Sarah M', street1: '14 Park Lane', city: 'New York', country: 'US' })
    expect(body.total).toBe(55)
    expect(body.currency).toBe('GBP')
  })
})

test('a mounted 3:2 print orders the bigger frame with a mat, fitting the photo to the opening', () => {
  const body = arteloOrderBody(order({ size: '20×30', frame: 'Black', mount: true }))
  expect(body.items[0].productInfo).toMatchObject({
    size: 'x11x17',
    includeMats: true,
    designs: [{ fitOptions: { canvas: 'MatOpening', style: 'Outside' } }],
  })
})
