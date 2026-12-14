// The countries checkout accepts a delivery address for. One list, used by
// both Stripe Checkout and the Delivery page, so the two can't drift apart.
export const SHIPPING_COUNTRIES = [
  { code: 'AU', name: 'Australia' },
  { code: 'AT', name: 'Austria' },
  { code: 'BE', name: 'Belgium' },
  { code: 'CA', name: 'Canada' },
  { code: 'DK', name: 'Denmark' },
  { code: 'FI', name: 'Finland' },
  { code: 'FR', name: 'France' },
  { code: 'DE', name: 'Germany' },
  { code: 'IE', name: 'Ireland' },
  { code: 'IT', name: 'Italy' },
  { code: 'JP', name: 'Japan' },
  { code: 'MX', name: 'Mexico' },
  { code: 'NL', name: 'Netherlands' },
  { code: 'NZ', name: 'New Zealand' },
  { code: 'NO', name: 'Norway' },
  { code: 'PL', name: 'Poland' },
  { code: 'PT', name: 'Portugal' },
  { code: 'ES', name: 'Spain' },
  { code: 'SE', name: 'Sweden' },
  { code: 'CH', name: 'Switzerland' },
  { code: 'GB', name: 'United Kingdom' },
  { code: 'US', name: 'United States' },
] as const

export type ShippingCountryCode = (typeof SHIPPING_COUNTRIES)[number]['code']

export const SHIPPING_COUNTRY_CODES: ShippingCountryCode[] = SHIPPING_COUNTRIES.map(c => c.code)

export const SHIPPING_COUNTRY_NAMES: string[] = SHIPPING_COUNTRIES.map(c => c.name).sort((a, b) =>
  a.localeCompare(b)
)
