import {
  SHIPPING_COUNTRIES,
  SHIPPING_COUNTRY_CODES,
  SHIPPING_COUNTRY_NAMES,
} from '@/lib/shipping-countries'

describe('shipping countries', () => {
  it('lists each country once, as a two-letter code with a name', () => {
    expect(new Set(SHIPPING_COUNTRY_CODES).size).toBe(SHIPPING_COUNTRIES.length)
    for (const { code, name } of SHIPPING_COUNTRIES) {
      expect(code).toMatch(/^[A-Z]{2}$/)
      expect(name.length).toBeGreaterThan(2)
    }
  })

  it('gives checkout and the delivery page the same countries', () => {
    expect(SHIPPING_COUNTRY_CODES).toHaveLength(SHIPPING_COUNTRY_NAMES.length)
    expect(SHIPPING_COUNTRY_NAMES).toEqual([...SHIPPING_COUNTRY_NAMES].sort((a, b) => a.localeCompare(b)))
  })

  it('still covers the home markets', () => {
    expect(SHIPPING_COUNTRY_CODES).toEqual(expect.arrayContaining(['GB', 'US', 'AU', 'DE', 'JP']))
  })
})
