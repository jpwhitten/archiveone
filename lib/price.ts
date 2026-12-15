import type { PrintVariant } from './types'

/** The cheapest way to buy a photo as a print, in pence; undefined when it has no priced options. */
export function lowestPrice(variants: Pick<PrintVariant, 'price'>[] | undefined): number | undefined {
  const prices = (variants ?? []).map(v => v.price).filter(p => p > 0)
  return prices.length ? Math.min(...prices) : undefined
}

/** 3500 → "£35.00" */
export function formatPrice(pence: number): string {
  return `£${(pence / 100).toFixed(2)}`
}
