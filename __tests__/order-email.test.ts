import { confirmationHtml } from '@/lib/order-email'

const base = {
  customerName: 'Ada Lovelace',
  orderRef: 'AB12CD34',
  total: 12500,
  lines: [{ photoTitle: 'Inca Terns', size: 'A3', frame: 'Black', qty: 2, imageUrl: 'https://cdn.sanity.io/x.jpg' }],
  addressLines: ['1 High Street', 'London N1 1AA', 'GB'],
}

describe('confirmationHtml', () => {
  it('shows the order, total and address', () => {
    const html = confirmationHtml({ ...base, statusUrl: 'https://www.archiveone.studio/order/cs_test_x' })
    expect(html).toContain('Thank you, Ada')
    expect(html).toContain('Inca Terns')
    expect(html).toContain('A3 · Black')
    expect(html).toContain('×&nbsp;2')
    expect(html).toContain('£125.00')
    expect(html).toContain('London N1 1AA')
    expect(html).toContain('href="https://www.archiveone.studio/order/cs_test_x"')
  })

  it('escapes what the customer typed', () => {
    const html = confirmationHtml({
      ...base,
      customerName: '<script>alert(1)</script> Smith',
      addressLines: ['<b>1</b> "Road"'],
    })
    expect(html).not.toContain('<script>')
    expect(html).toContain('&lt;script&gt;')
    expect(html).toContain('&lt;b&gt;1&lt;/b&gt; &quot;Road&quot;')
  })

  it('drops pictures that are not https links, and the order link when there is none', () => {
    const html = confirmationHtml({ ...base, lines: [{ ...base.lines[0], imageUrl: 'javascript:alert(1)' }] })
    expect(html).not.toContain('javascript:')
    expect(html).not.toContain('View your order')
  })
})

describe('the personal note', () => {
  it('closes the confirmation, signed by the photographer', () => {
    const html = confirmationHtml(base)
    expect(html).toContain('Every photograph in the archive is one I took myself')
    expect(html).toContain('>Joseph</div>')
    expect(html).toContain('Questions? Just reply to this email')
  })
})
