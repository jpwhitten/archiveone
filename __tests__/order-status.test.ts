import { buildOrderStatus, isSessionId, orderStatusUrl, withoutOrderKey, type StatusOrder } from '@/lib/order-status'

const SESSION = 'cs_test_a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8s9T0'

const order = (over: Partial<StatusOrder> = {}): StatusOrder => ({
  sessionId: SESSION,
  createdAt: '2026-12-14T19:06:34.400Z',
  status: 'submitted',
  items: [
    { photoTitle: 'Inca Terns', size: 'A3', frame: 'Black', mount: true, qty: 1 },
    { photoTitle: 'Lighthouse', size: 'A4', frame: 'Unframed', qty: 2 },
  ],
  ...over,
})

describe('isSessionId', () => {
  it('accepts Stripe Checkout session ids', () => {
    expect(isSessionId(SESSION)).toBe(true)
    expect(isSessionId(SESSION.replace('cs_test_', 'cs_live_'))).toBe(true)
  })

  it('rejects anything else, including text that could alter a lookup', () => {
    for (const bad of ['', 'success', 'cs_test_', 'cs_test_short', 'order.cs_test_abc', `${SESSION}"]`, `${SESSION}/x`, `${SESSION} `, 'cs_demo_' + 'a'.repeat(30)]) {
      expect(isSessionId(bad)).toBe(false)
    }
  })
})

describe('orderStatusUrl', () => {
  const saved = process.env.NEXT_PUBLIC_SITE_URL
  afterEach(() => {
    if (saved === undefined) delete process.env.NEXT_PUBLIC_SITE_URL
    else process.env.NEXT_PUBLIC_SITE_URL = saved
  })

  it('builds the link from the site address', () => {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://www.archiveone.studio'
    expect(orderStatusUrl(SESSION)).toBe(`https://www.archiveone.studio/order/${SESSION}`)
    process.env.NEXT_PUBLIC_SITE_URL = 'https://www.archiveone.studio/'
    expect(orderStatusUrl(SESSION)).toBe(`https://www.archiveone.studio/order/${SESSION}`)
  })

  it('gives no link without a site address or a real session id', () => {
    delete process.env.NEXT_PUBLIC_SITE_URL
    expect(orderStatusUrl(SESSION)).toBeUndefined()
    process.env.NEXT_PUBLIC_SITE_URL = 'https://www.archiveone.studio'
    expect(orderStatusUrl('')).toBeUndefined()
    expect(orderStatusUrl('"><script>')).toBeUndefined()
  })
})

describe('withoutOrderKey', () => {
  it('removes the key from the order page and the thank-you page', () => {
    expect(withoutOrderKey(`https://www.archiveone.studio/order/${SESSION}`)).toBe('https://www.archiveone.studio/order/[id]')
    expect(withoutOrderKey(`https://www.archiveone.studio/order/success?session_id=${SESSION}`)).toBe('https://www.archiveone.studio/order/success')
  })

  it('leaves other pages alone', () => {
    expect(withoutOrderKey('https://www.archiveone.studio/shop/lighthouse?utm_source=x')).toBe('https://www.archiveone.studio/shop/lighthouse?utm_source=x')
    expect(withoutOrderKey('not a url')).toBe('not a url')
  })
})

describe('buildOrderStatus', () => {
  it('shows a new order as being made', () => {
    const view = buildOrderStatus(order())
    expect(view.ref).toBe('Q7R8S9T0')
    expect(view.stage).toBe('making')
    expect(view.test).toBe(true)
    expect(view.steps.map(s => s.state)).toEqual(['done', 'current', 'todo'])
    expect(view.parcels).toEqual([])
    expect(view.items).toEqual([
      { title: 'Inca Terns', label: 'A3 · Black · Mount', qty: 1 },
      { title: 'Lighthouse', label: 'A4 · Unframed', qty: 2 },
    ])
  })

  it('reads orders handled by hand, or that failed to reach the printer, the same way', () => {
    for (const status of ['manual', 'failed', undefined]) {
      const view = buildOrderStatus(order({ status }))
      expect(view.stage).toBe('making')
      expect(view.headline).not.toMatch(/fail|manual/i)
    }
  })

  it('shows a partly shipped order with its parcel', () => {
    const view = buildOrderStatus(order({
      shipments: [{ _key: 'shp_1', carrier: 'EVRi', service: 'Tracked 48', trackingNumber: 'PH111GB', trackingUrl: 'https://track.example/PH111GB', dispatchedAt: '2026-12-16T09:00:00Z', contents: ['Inca Terns — A3 · Black · Mount'] }],
    }))
    expect(view.stage).toBe('part-shipped')
    expect(view.steps.map(s => s.state)).toEqual(['done', 'current', 'todo'])
    expect(view.parcels).toEqual([{
      key: 'shp_1',
      carrier: 'EVRi · Tracked 48',
      trackingNumber: 'PH111GB',
      trackingUrl: 'https://track.example/PH111GB',
      dispatchedAt: '2026-12-16T09:00:00Z',
      contents: ['Inca Terns — A3 · Black · Mount'],
    }])
  })

  it('shows a fully shipped order with every step done', () => {
    const view = buildOrderStatus(order({ status: 'shipped', shipments: [{ _key: 'shp_1' }] }))
    expect(view.stage).toBe('shipped')
    expect(view.steps.every(s => s.state === 'done')).toBe(true)
    expect(view.parcels[0]).toEqual({ key: 'shp_1', carrier: undefined, trackingNumber: undefined, trackingUrl: undefined, dispatchedAt: undefined, contents: [] })
  })

  it('shows a cancelled order without progress steps', () => {
    const view = buildOrderStatus(order({ status: 'cancelled' }))
    expect(view.stage).toBe('cancelled')
    expect(view.steps).toEqual([])
  })

  it('never links to anything but a web address', () => {
    const view = buildOrderStatus(order({ shipments: [{ _key: 'shp_1', trackingUrl: 'javascript:alert(1)' }] }))
    expect(view.parcels[0].trackingUrl).toBeUndefined()
  })

  it('marks live orders as real', () => {
    expect(buildOrderStatus(order({ sessionId: SESSION.replace('cs_test_', 'cs_live_') })).test).toBe(false)
  })
})
