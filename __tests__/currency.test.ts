import { approxPrice, currencyForCountry, parseRates } from '@/lib/currency'
import { SHIPPING_COUNTRY_CODES } from '@/lib/shipping-countries'

describe('currencyForCountry', () => {
  it('knows a currency for every country we ship to', () => {
    for (const code of SHIPPING_COUNTRY_CODES.filter(c => c !== 'GB')) {
      expect(currencyForCountry(code)).toMatch(/^[A-Z]{3}$/)
    }
  })

  it('maps countries to their currencies, and pounds or unknown places to none', () => {
    expect(currencyForCountry('US')).toBe('USD')
    expect(currencyForCountry('fr')).toBe('EUR')
    expect(currencyForCountry('JP')).toBe('JPY')
    expect(currencyForCountry('GB')).toBeNull()
    expect(currencyForCountry('BR')).toBeNull()
    expect(currencyForCountry(undefined)).toBeNull()
  })
})

describe('parseRates', () => {
  it('keeps the currencies we need from a Frankfurter response', () => {
    expect(parseRates({ amount: 1, base: 'GBP', date: '2026-12-14', rates: { USD: 1.27, EUR: 1.18, BRL: 6.9 } })).toEqual({
      date: '2026-12-14',
      rates: { USD: 1.27, EUR: 1.18 },
    })
  })

  it('refuses anything else', () => {
    expect(parseRates(null)).toBeNull()
    expect(parseRates({ base: 'EUR', date: 'x', rates: { USD: 1 } })).toBeNull()
    expect(parseRates({ base: 'GBP', date: 'x', rates: { USD: 'lots' } })).toBeNull()
  })
})

describe('approxPrice', () => {
  const rates = { date: '2026-12-14', rates: { USD: 1.27, EUR: 1.18, JPY: 190.5 } }

  it('gives a rounded, clearly approximate figure', () => {
    expect(approxPrice(9500, 'USD', rates, 'en-US')).toBe('≈ $121')
    expect(approxPrice(9500, 'JPY', rates, 'en-US')).toBe('≈ ¥18,098')
    expect(approxPrice(9500, 'EUR', rates, 'en-US')).toBe('≈ €112')
  })

  it('says nothing without a rate', () => {
    expect(approxPrice(9500, 'CAD', rates)).toBeNull()
    expect(approxPrice(9500, 'USD', null)).toBeNull()
  })
})
