// Which supplier's frame the shop shows. North America is printed and framed by Artelo, which
// uses a slimmer moulding; everywhere else by Prodigi (see lib/fulfillment/dispatcher.ts).
// The visitor's country is a guess until checkout, so the choice is theirs to change.

export type DeliveryRegion = 'na' | 'world'

export const REGION_COOKIE = 'delivery_region'

const NORTH_AMERICA = new Set(['US', 'CA', 'MX'])

export function regionForCountry(country: string | null | undefined): DeliveryRegion {
  return country && NORTH_AMERICA.has(country.toUpperCase()) ? 'na' : 'world'
}

export function parseRegion(value: string | null | undefined): DeliveryRegion | null {
  return value === 'na' || value === 'world' ? value : null
}
