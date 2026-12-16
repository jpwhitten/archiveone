import { manualOrderHtml, submittedOrderHtml } from '@/lib/fulfillment/email'
import { alertHtml } from '@/lib/alerts'
import { buildShippingEmail } from '@/lib/shipping-email'

jest.mock('resend', () => ({ Resend: jest.fn() }))

const order = {
  sessionId: 'cs_live_abcdefgh12345678',
  region: 'UK',
  country: 'GB',
  currency: 'GBP',
  customerName: '<b>Sam</b> Taylor',
  customerEmail: 'sam@example.com',
  shippingAddress: '',
  addressLines: ['12 <i>Example</i> Road', 'London E1 1AA', 'GB'],
  city: 'London',
  total: 18000,
  lines: [{ photoId: 'a', photoTitle: 'Eiffel', size: '30×45', frame: 'Black', mount: false, qty: 2 }],
} as never

describe('emails to the owner', () => {
  it('a submitted order says there is nothing to do, with the order, items and address', () => {
    const html = submittedOrderHtml(order, 'Prodigi', 'ord_15050763')
    expect(html).toContain('Sent to Prodigi: nothing to do')
    expect(html).toContain('New order · £180.00')
    expect(html).toContain('ord_15050763')
    expect(html).toContain('Eiffel')
    expect(html).toContain('×&nbsp;2')
    expect(html).toContain('sam@example.com')
  })

  it('a submitted order Prodigi flagged says to check it, and why', () => {
    const html = submittedOrderHtml(order, 'Prodigi', 'ord_1', 'SANDBOX order')
    expect(html).toContain('Sent to Prodigi, but check this order')
    expect(html).toContain('SANDBOX order')
  })

  it('an order to place by hand says why the automatic one failed, and links the print company', () => {
    const html = manualOrderHtml({ ...(order as object), fallbackReason: 'prodigi: 400 <bad>' } as never)
    expect(html).toContain('The automatic order failed: place it with Prodigi by hand')
    expect(html).toContain('prodigi: 400 &lt;bad&gt;')
    expect(html).toContain('href="https://dashboard.prodigi.com"')
  })

  it('escapes what the customer typed', () => {
    for (const html of [submittedOrderHtml(order, 'Prodigi'), manualOrderHtml(order)]) {
      expect(html).not.toContain('<b>Sam</b>')
      expect(html).not.toContain('<i>Example</i>')
      expect(html).toContain('&lt;b&gt;Sam&lt;/b&gt; Taylor')
    }
  })

  it('an alert says what happened and what to do', () => {
    const html = alertHtml({ subject: 'Webhook failing', what: 'It broke.', action: 'Fix it.' })
    expect(html).toContain('Webhook failing')
    expect(html).toContain('What happened')
    expect(html).toContain('It broke.')
    expect(html).toContain('What to do')
  })
})

describe('the shipping email', () => {
  const parcel = (contents: string[]) => ({ trackingNumber: 'AB1', contents })
  it('says print or prints by what is in the parcel, and is signed', () => {
    expect(buildShippingEmail({ customerName: 'Sam', orderRef: 'X', moreToCome: false, parcels: [parcel(['A'])] }).html).toContain('Your print has been made')
    const two = buildShippingEmail({ customerName: 'Sam', orderRef: 'X', moreToCome: false, parcels: [parcel(['A', 'B'])] }).html
    expect(two).toContain('Your prints have been made')
    expect(two).toContain('>Joseph</div>')
  })
})
