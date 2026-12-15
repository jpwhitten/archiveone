import { regionForCountry, type DeliveryRegion } from './delivery-region'
import { frameKind } from './print-options'
import { arteloSpecFor } from './fulfillment/artelo-catalog'
import { prodigiSpecFor } from './fulfillment/prodigi-catalog'
import type { PrintVariant } from './types'

type VariantShape = Pick<PrintVariant, 'size' | 'frame'> & { mount?: boolean }

/**
 * Whether a variant can be made for delivery to a region. Each region has one maker (Artelo for
 * North America, Prodigi elsewhere), and a gallery or metal frame is sold only where that maker
 * has it: metal is Artelo's alone, and Artelo has no 50 × 50 cm premium oak.
 *
 * Unframed and classic prints are sold everywhere, as they always have been: one the maker has
 * no automatic match for (a mounted A size in North America) is placed by hand.
 */
export function availableIn(variant: VariantShape, region: DeliveryRegion): boolean {
  const kind = frameKind(variant.frame)
  if (kind === 'unframed' || kind === 'classic') return true
  const mount = !!variant.mount
  return region === 'na'
    ? arteloSpecFor(variant.size, variant.frame, mount) != null
    : prodigiSpecFor(variant.size, variant.frame, mount) != null
}

/** The regions a variant can be delivered to. */
export function regionsFor(variant: VariantShape): DeliveryRegion[] {
  return (['world', 'na'] as const).filter(region => availableIn(variant, region))
}

/**
 * The shipping countries checkout may accept for a basket: every country, unless something in
 * it is made for one region only. Null when two items cannot go to the same address.
 */
export function allowedCountries<C extends string>(variants: VariantShape[], countries: readonly C[]): C[] | null {
  const regions = new Set<DeliveryRegion>(['world', 'na'])
  for (const variant of variants) {
    const ok = regionsFor(variant)
    for (const region of [...regions]) if (!ok.includes(region)) regions.delete(region)
  }
  if (regions.size === 0) return null
  return countries.filter(c => regions.has(regionForCountry(c)))
}
