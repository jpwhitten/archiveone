import {
  callbackSignature,
  prodigiCallbackUrl,
  shipmentLineIndexes,
  verifyCallback,
} from '@/lib/fulfillment/prodigi-tracking'
import { buildProdigiOrder } from '@/lib/fulfillment/prodigi'
import type { FulfilmentOrder } from '@/lib/fulfillment/types'

const env = { ...process.env }
afterEach(() => { process.env = { ...env } })

describe('Prodigi callback URL', () => {
  beforeEach(() => {
    process.env.PRODIGI_API_KEY = 'key-one'
    process.env.NEXT_PUBLIC_SITE_URL = 'https://www.archiveone.studio'
  })

  it('points at the site with a signed order reference', () => {
    const url = new URL(prodigiCallbackUrl('cs_live_abc')!)
    expect(url.origin + url.pathname).toBe('https://www.archiveone.studio/api/webhooks/prodigi')
    expect(url.searchParams.get('ref')).toBe('cs_live_abc')
    expect(verifyCallback(url.searchParams.get('ref'), url.searchParams.get('sig'))).toBe(true)
  })

  it('rejects a missing, altered or borrowed signature', () => {
    const sig = callbackSignature('cs_live_abc', 'key-one')
    expect(verifyCallback('cs_live_abc', null)).toBe(false)
    expect(verifyCallback(null, sig)).toBe(false)
    expect(verifyCallback('cs_live_abc', sig.replace(/.$/, sig.endsWith('0') ? '1' : '0'))).toBe(false)
    expect(verifyCallback('cs_live_other', sig)).toBe(false)
    expect(verifyCallback('cs_live_abc', callbackSignature('cs_live_abc', 'another-key'))).toBe(false)
  })

  it('rejects everything when no API key is set', () => {
    const sig = callbackSignature('cs_live_abc', 'key-one')
    delete process.env.PRODIGI_API_KEY
    expect(verifyCallback('cs_live_abc', sig)).toBe(false)
  })

  it('is left off when the site has no public https address', () => {
    process.env.NEXT_PUBLIC_SITE_URL = 'http://localhost:3000'
    expect(prodigiCallbackUrl('cs_live_abc')).toBeUndefined()
    delete process.env.NEXT_PUBLIC_SITE_URL
    expect(prodigiCallbackUrl('cs_live_abc')).toBeUndefined()
  })

  it('is sent with new orders', () => {
    const order: FulfilmentOrder = {
      sessionId: 'cs_live_abc', region: 'UK', country: 'GB', currency: 'GBP',
      customerName: 'Sarah M', customerEmail: 'sarah@example.com',
      shippingAddress: '', addressLines: ['14 Park Lane'], street1: '14 Park Lane', city: 'London',
      zipcode: 'W1K 1AA', total: 3500,
      lines: [{ photoId: 'p', photoTitle: 'Inca Terns', size: 'A4', frame: 'Unframed', qty: 1, printFileUrl: 'https://cdn.example.com/m.jpg' }],
    }
    expect(buildProdigiOrder(order).callbackUrl).toBe(prodigiCallbackUrl('cs_live_abc'))
    process.env.NEXT_PUBLIC_SITE_URL = 'http://localhost:3000'
    expect(buildProdigiOrder(order)).not.toHaveProperty('callbackUrl')
  })
})

describe('shipmentLineIndexes', () => {
  it('maps a parcel back to the order lines it holds', () => {
    const order = {
      id: 'ord_1',
      items: [
        { id: 'ori_1', merchantReference: 'cs_test_x-0' },
        { id: 'ori_2', merchantReference: 'cs_test_x-1' },
        { id: 'ori_3', merchantReference: 'no-index' },
      ],
    }
    expect(shipmentLineIndexes(order, { id: 's', items: [{ itemId: 'ori_2' }] })).toEqual([1])
    expect(shipmentLineIndexes(order, { id: 's', items: [{ itemId: 'ori_1' }, { itemId: 'ori_3' }, { itemId: 'gone' }] })).toEqual([0])
  })
})
