import { checkBasket, parseCheckoutRequest, safeReturnPath, MAX_QUANTITY, type PhotoForCheckout } from '@/lib/checkout'

const photo = (over: Partial<PhotoForCheckout> = {}): PhotoForCheckout => ({
  _id: 'p1',
  title: 'Inca Terns',
  forSale: true,
  editionSize: null,
  editionSold: 0,
  maxSize: null,
  variants: [
    { stripePriceId: 'price_a3', size: 'A3', price: 9500 },
    { stripePriceId: 'price_a1', size: 'A1', price: 19500 },
  ],
  ...over,
})
const line = (over = {}) => ({ photoId: 'p1', stripePriceId: 'price_a3', quantity: 1, price: 9500, ...over })

describe('parseCheckoutRequest', () => {
  it('reads a well-formed basket', () => {
    const req = parseCheckoutRequest({ items: [line()], returnPath: '/shop/inca-terns', attemptId: 'b3c1a7a2-0000-4000-8000-000000000000' })
    expect(req).toEqual({ lines: [line()], returnPath: '/shop/inca-terns', attemptId: 'b3c1a7a2-0000-4000-8000-000000000000' })
  })

  it('refuses an empty or unreadable basket', () => {
    expect(parseCheckoutRequest(null)).toMatchObject({ kind: 'invalid' })
    expect(parseCheckoutRequest({ items: [] })).toMatchObject({ kind: 'invalid' })
    expect(parseCheckoutRequest({ items: [{ photoId: 1 }] })).toMatchObject({ kind: 'invalid' })
  })

  it('refuses quantities out of range', () => {
    expect(parseCheckoutRequest({ items: [line({ quantity: 0 })] })).toMatchObject({ kind: 'invalid' })
    expect(parseCheckoutRequest({ items: [line({ quantity: MAX_QUANTITY + 1 })] })).toMatchObject({ kind: 'invalid' })
    expect(parseCheckoutRequest({ items: [line({ quantity: 1.5 })] })).toMatchObject({ lines: [{ quantity: 1 }] })
  })
})

describe('safeReturnPath', () => {
  it('keeps same-site paths and replaces anything else', () => {
    expect(safeReturnPath('/shop/inca-terns')).toBe('/shop/inca-terns')
    expect(safeReturnPath('//evil.example')).toBe('/shop')
    expect(safeReturnPath('/\\evil.example')).toBe('/shop')
    expect(safeReturnPath('https://evil.example')).toBe('/shop')
    expect(safeReturnPath(undefined)).toBe('/shop')
  })
})

describe('checkBasket', () => {
  it('accepts a basket that matches Sanity', () => {
    expect(checkBasket([line()], [photo()])).toBeNull()
  })

  it("refuses a price that belongs to another photo", () => {
    const other = photo({ _id: 'p2', title: 'Other', variants: [{ stripePriceId: 'price_x', size: 'A3', price: 100 }] })
    expect(checkBasket([line({ photoId: 'p2' })], [photo(), other])).toMatchObject({ kind: 'unavailable' })
  })

  it('refuses photos no longer for sale, or sizes now above the largest allowed', () => {
    expect(checkBasket([line()], [photo({ forSale: false })])).toMatchObject({ kind: 'unavailable' })
    expect(checkBasket([line({ stripePriceId: 'price_a1', price: 19500 })], [photo({ maxSize: 'A2' })])).toMatchObject({ kind: 'unavailable' })
  })

  it('counts every line of a limited edition against the copies left', () => {
    const limited = photo({ editionSize: 10, editionSold: 7 })
    expect(checkBasket([line({ quantity: 3 })], [limited])).toBeNull()
    const problem = checkBasket([line({ quantity: 2 }), line({ stripePriceId: 'price_a1', price: 19500, quantity: 2 })], [limited])
    expect(problem).toMatchObject({ kind: 'unavailable' })
    expect(problem?.message).toContain('Only 3 copies')
    expect(checkBasket([line()], [photo({ editionSize: 5, editionSold: 5 })])?.message).toContain('sold out')
  })

  it('reports prices that changed since the cart was filled', () => {
    expect(checkBasket([line({ price: 9000 })], [photo()])).toMatchObject({
      kind: 'prices-changed',
      prices: [{ stripePriceId: 'price_a3', price: 9500 }],
    })
  })
})
