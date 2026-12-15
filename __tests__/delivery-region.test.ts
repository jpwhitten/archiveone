import { parseRegion, regionForCountry } from '@/lib/delivery-region'

test('North American countries get the North American frame', () => {
  expect(regionForCountry('US')).toBe('na')
  expect(regionForCountry('CA')).toBe('na')
  expect(regionForCountry('mx')).toBe('na')
})

test('everywhere else, and an unknown country, gets the rest-of-world frame', () => {
  expect(regionForCountry('GB')).toBe('world')
  expect(regionForCountry('AU')).toBe('world')
  expect(regionForCountry(null)).toBe('world')
  expect(regionForCountry('')).toBe('world')
})

test('only known region values are read back from the cookie', () => {
  expect(parseRegion('na')).toBe('na')
  expect(parseRegion('world')).toBe('world')
  expect(parseRegion('NA')).toBeNull()
  expect(parseRegion(undefined)).toBeNull()
})
