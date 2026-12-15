import type { ShippingCountryCode } from '@/lib/shipping-countries'

// Prices are set, and charged, in pounds. Visitors from elsewhere also see a rough figure in
// their own currency, so they need not do the sum, clearly marked as an estimate.

export const VISITOR_COUNTRY_COOKIE = 'visitor_country'

const EURO = ['AT', 'BE', 'DE', 'ES', 'FI', 'FR', 'IE', 'IT', 'NL', 'PT'] as const

export const CURRENCY_FOR_COUNTRY: Record<ShippingCountryCode, string> = {
  GB: 'GBP',
  US: 'USD', CA: 'CAD', MX: 'MXN',
  AU: 'AUD', NZ: 'NZD', JP: 'JPY',
  CH: 'CHF', DK: 'DKK', NO: 'NOK', SE: 'SEK', PL: 'PLN',
  ...Object.fromEntries(EURO.map(c => [c, 'EUR'])) as Record<(typeof EURO)[number], string>,
}

/** The currency to estimate in for a visitor's country, or null for pounds and unknown places. */
export function currencyForCountry(country: string | null | undefined): string | null {
  const currency = country ? CURRENCY_FOR_COUNTRY[country.toUpperCase() as ShippingCountryCode] : undefined
  return currency && currency !== 'GBP' ? currency : null
}

/** What a pound buys in other currencies, as the rates route serves it. */
export interface Rates {
  date: string
  rates: Record<string, number>
}

/** Reads a Frankfurter response (European Central Bank rates), keeping only what we sell to. */
export function parseRates(raw: unknown): Rates | null {
  if (typeof raw !== 'object' || raw === null) return null
  const { base, date, rates } = raw as { base?: unknown; date?: unknown; rates?: unknown }
  if (base !== 'GBP' || typeof date !== 'string' || typeof rates !== 'object' || rates === null) return null
  const wanted = new Set(Object.values(CURRENCY_FOR_COUNTRY))
  const kept = Object.fromEntries(
    Object.entries(rates as Record<string, unknown>).filter(
      (entry): entry is [string, number] => wanted.has(entry[0]) && typeof entry[1] === 'number' && entry[1] > 0
    )
  )
  return Object.keys(kept).length ? { date, rates: kept } : null
}

/**
 * "≈ $121" for 9500 pence at 1.27 dollars to the pound. Whole units only: it is an estimate,
 * and pennies would suggest otherwise. Null when there is no rate for the currency.
 */
export function approxPrice(pence: number, currency: string, rates: Rates | null, locale?: string): string | null {
  const rate = rates?.rates[currency]
  if (!rate || pence <= 0) return null
  const amount = Math.round((pence / 100) * rate)
  const formatted = new Intl.NumberFormat(locale ?? 'en-GB', {
    style: 'currency',
    currency,
    currencyDisplay: 'narrowSymbol',
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
  }).format(amount)
  return `≈ ${formatted}`
}
