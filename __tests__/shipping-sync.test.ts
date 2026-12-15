import { syncShipping, type StoredOrder, type StoredShipment, type SyncDeps } from '@/lib/shipping-sync'
import type { ProdigiOrder } from '@/lib/fulfillment/prodigi-tracking'

// Shape copied from a real sandbox order (two lines, shipped as two parcels).
function prodigiOrder(over: Partial<ProdigiOrder> = {}): ProdigiOrder {
  return {
    id: 'ord_1',
    status: { stage: 'Complete' },
    items: [
      { id: 'ori_1', merchantReference: 'cs_test_abcdefgh12345678-0' },
      { id: 'ori_2', merchantReference: 'cs_test_abcdefgh12345678-1' },
    ],
    shipments: [
      {
        id: 'shp_1', status: 'Shipped', dispatchDate: '2026-12-14T17:06:55.813Z',
        carrier: { name: 'EVRi', service: 'Evri Next Day 24' },
        tracking: { number: 'PH111GB', url: 'https://track.example/PH111GB' },
        items: [{ itemId: 'ori_1' }],
      },
      {
        id: 'shp_2', status: 'Shipped', dispatchDate: '2026-12-14T17:06:55.873Z',
        carrier: { name: 'DPD Local', service: 'DPD Local Next Day' },
        tracking: { number: 'PH222GB', url: 'https://track.example/PH222GB' },
        items: [{ itemId: 'ori_2' }],
      },
    ],
    ...over,
  }
}

function stored(over: Partial<StoredOrder> = {}): StoredOrder {
  return {
    _id: 'order.cs_test_abcdefgh12345678',
    _rev: 'rev1',
    sessionId: 'cs_test_abcdefgh12345678',
    customerName: 'Sarah Miller',
    customerEmail: 'sarah@example.com',
    prodigiOrderId: 'ord_1',
    status: 'submitted',
    items: [
      { photoTitle: 'Inca Terns', size: 'A4', frame: 'Unframed', qty: 1 },
      { photoTitle: 'Salt Flats', size: 'A3', frame: 'Black', mount: true, qty: 2 },
    ],
    ...over,
  }
}

interface Harness {
  deps: SyncDeps
  sent: { to: string; subject: string; html: string }[]
  claims: { shipments: StoredShipment[]; status: string }[]
  releases: { keys: string[]; status: string }[]
}

function harness(order: StoredOrder | null, prodigi: ProdigiOrder | null, over: Partial<SyncDeps> = {}): Harness {
  const h: Harness = { sent: [], claims: [], releases: [], deps: {} as SyncDeps }
  h.deps = {
    loadOrder: async () => order,
    fetchProdigiOrder: async () => prodigi,
    claim: async (_o, shipments, status) => { h.claims.push({ shipments, status }); return true },
    release: async (_o, keys, status) => { h.releases.push({ keys, status }) },
    emailConfigured: () => true,
    sendEmail: async (to, subject, html) => { h.sent.push({ to, subject, html }) },
    sandbox: () => false,
    ...over,
  }
  return h
}

describe('syncShipping', () => {
  it('emails the customer once with every newly shipped parcel and marks the order shipped', async () => {
    const h = harness(stored(), prodigiOrder())
    expect(await syncShipping('cs_test_abcdefgh12345678', h.deps)).toBe('emailed')

    expect(h.sent).toHaveLength(1)
    const mail = h.sent[0]
    expect(mail.to).toBe('sarah@example.com')
    expect(mail.subject).toBe('Your order is on its way — Archive Nº1 order 12345678')
    expect(mail.html).toContain('Hi Sarah.')
    expect(mail.html).toContain('Parcel 1 of 2')
    expect(mail.html).toContain('Inca Terns — A4 · Unframed')
    expect(mail.html).toContain('Salt Flats — A3 · Black · Mount × 2')
    expect(mail.html).toContain('PH111GB')
    expect(mail.html).toContain('href="https://track.example/PH222GB"')
    expect(mail.html).not.toContain('Test order')

    expect(h.claims).toEqual([{
      status: 'shipped',
      shipments: [
        expect.objectContaining({ _key: 'shp_1', carrier: 'EVRi', trackingNumber: 'PH111GB', contents: ['Inca Terns — A4 · Unframed'], customerNotified: true }),
        expect.objectContaining({ _key: 'shp_2', carrier: 'DPD Local', trackingNumber: 'PH222GB', contents: ['Salt Flats — A3 · Black · Mount × 2'], customerNotified: true }),
      ],
    }])
  })

  it('links the email to the order page when the site address is known', async () => {
    const saved = process.env.NEXT_PUBLIC_SITE_URL
    try {
      delete process.env.NEXT_PUBLIC_SITE_URL
      const without = harness(stored(), prodigiOrder())
      await syncShipping('cs_test_abcdefgh12345678', without.deps)
      expect(without.sent[0].html).not.toContain('View your order')

      process.env.NEXT_PUBLIC_SITE_URL = 'https://www.archiveone.studio'
      const linked = harness(stored(), prodigiOrder())
      await syncShipping('cs_test_abcdefgh12345678', linked.deps)
      expect(linked.sent[0].html).toContain('href="https://www.archiveone.studio/order/cs_test_abcdefgh12345678"')
    } finally {
      if (saved === undefined) delete process.env.NEXT_PUBLIC_SITE_URL
      else process.env.NEXT_PUBLIC_SITE_URL = saved
    }
  })

  it('does nothing the second time round', async () => {
    const already = stored({
      status: 'shipped',
      shipments: [
        { _key: 'shp_1', customerNotified: true },
        { _key: 'shp_2', customerNotified: true },
      ],
    })
    const h = harness(already, prodigiOrder())
    expect(await syncShipping('cs_test_abcdefgh12345678', h.deps)).toBe('nothing-new')
    expect(h.sent).toHaveLength(0)
    expect(h.claims).toHaveLength(0)
  })

  it('emails each parcel as it ships when they go separately', async () => {
    const half = prodigiOrder({ status: { stage: 'InProgress' } })
    half.shipments![1].status = 'Processing'
    const first = harness(stored(), half)
    expect(await syncShipping('cs_test_abcdefgh12345678', first.deps)).toBe('emailed')
    expect(first.sent[0].subject).toContain('Part of your order is on its way')
    expect(first.sent[0].html).toContain('Your parcel')
    expect(first.sent[0].html).toContain('Inca Terns')
    expect(first.sent[0].html).not.toContain('Salt Flats')
    expect(first.sent[0].html).toContain('will follow separately')
    expect(first.claims[0].status).toBe('submitted')

    const second = harness(stored({ shipments: [{ _key: 'shp_1', customerNotified: true }] }), prodigiOrder())
    expect(await syncShipping('cs_test_abcdefgh12345678', second.deps)).toBe('emailed')
    expect(second.sent[0].subject).toContain('Your order is on its way')
    expect(second.sent[0].html).toContain('Salt Flats')
    expect(second.sent[0].html).not.toContain('Inca Terns')
    expect(second.claims[0].status).toBe('shipped')
  })

  it('treats an order as part-shipped while an item is in no shipment yet', async () => {
    const partial = prodigiOrder({ status: { stage: 'InProgress' } })
    partial.shipments = [partial.shipments![0]]
    const h = harness(stored(), partial)
    await syncShipping('cs_test_abcdefgh12345678', h.deps)
    expect(h.claims[0].status).toBe('submitted')
    expect(h.sent[0].subject).toContain('Part of your order')
  })

  it('sends nothing when another run claimed the shipment first', async () => {
    const h = harness(stored(), prodigiOrder(), { claim: async () => false })
    expect(await syncShipping('cs_test_abcdefgh12345678', h.deps)).toBe('busy')
    expect(h.sent).toHaveLength(0)
  })

  it('hands the shipments back when the email fails, so a later run retries', async () => {
    const h = harness(stored(), prodigiOrder(), {
      sendEmail: async () => { throw new Error('Resend: down') },
    })
    await expect(syncShipping('cs_test_abcdefgh12345678', h.deps)).rejects.toThrow('Resend: down')
    expect(h.releases).toEqual([{ keys: ['shp_1', 'shp_2'], status: 'submitted' }])
  })

  it('records tracking without emailing when no sender is configured', async () => {
    const h = harness(stored(), prodigiOrder(), { emailConfigured: () => false })
    expect(await syncShipping('cs_test_abcdefgh12345678', h.deps)).toBe('recorded')
    expect(h.sent).toHaveLength(0)
    expect(h.claims[0].shipments.every(s => s.customerNotified === false)).toBe(true)
  })

  it('says so when a parcel has no tracking, and labels sandbox emails as tests', async () => {
    const untracked = prodigiOrder()
    untracked.shipments![0].tracking = null
    untracked.shipments![1].tracking = { number: 'X1', url: 'javascript:alert(1)' }
    const h = harness(stored(), untracked, { sandbox: () => true })
    await syncShipping('cs_test_abcdefgh12345678', h.deps)
    expect(h.sent[0].subject.startsWith('[Test] ')).toBe(true)
    expect(h.sent[0].html).toContain('This parcel is sent without tracking.')
    expect(h.sent[0].html).toContain('Test order')
    expect(h.sent[0].html).not.toContain('javascript:')
  })

  it('escapes customer and product text', async () => {
    const o = stored({ customerName: '<b>Eve</b> X', items: [{ photoTitle: 'A <i>title</i>', size: 'A4', frame: 'Unframed', qty: 1 }] })
    const h = harness(o, prodigiOrder())
    await syncShipping('cs_test_abcdefgh12345678', h.deps)
    expect(h.sent[0].html).toContain('&lt;b&gt;Eve&lt;/b&gt;')
    expect(h.sent[0].html).toContain('A &lt;i&gt;title&lt;/i&gt;')
  })

  it('marks a cancelled order without emailing', async () => {
    const h = harness(stored(), prodigiOrder({ status: { stage: 'Cancelled' }, shipments: [] }))
    expect(await syncShipping('cs_test_abcdefgh12345678', h.deps)).toBe('recorded')
    expect(h.claims[0]).toEqual({ shipments: [], status: 'cancelled' })
    expect(h.sent).toHaveLength(0)
  })

  it('ignores sessions with no stored Prodigi order, and orders Prodigi does not know', async () => {
    expect(await syncShipping('x', harness(null, prodigiOrder()).deps)).toBe('no-order')
    expect(await syncShipping('x', harness(stored({ prodigiOrderId: undefined }), prodigiOrder()).deps)).toBe('no-order')
    expect(await syncShipping('x', harness(stored(), null).deps)).toBe('not-at-prodigi')
  })
})
