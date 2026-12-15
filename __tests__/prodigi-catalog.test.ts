import { prodigiSpecFor } from '@/lib/fulfillment/prodigi-catalog'

test('unframed prints map to the Hahnemühle Photo Rag SKU with no attributes', () => {
  expect(prodigiSpecFor('A3', 'Unframed')).toEqual({ sku: 'GLOBAL-HPR-A3', attributes: {} })
})

test('framed prints map to the classic-frame SKU with a colour attribute', () => {
  expect(prodigiSpecFor('A2', 'Black')).toEqual({ sku: 'GLOBAL-CFP-A2', attributes: { color: 'black' } })
  expect(prodigiSpecFor('A4', 'White')?.attributes).toEqual({ color: 'white' })
  expect(prodigiSpecFor('A1', 'Natural')?.attributes).toEqual({ color: 'natural' })
})

test('square sizes map to the nearest inch size', () => {
  expect(prodigiSpecFor('20×20', 'Unframed')?.sku).toBe('GLOBAL-HPR-8X8')
  expect(prodigiSpecFor('30×30', 'Unframed')?.sku).toBe('GLOBAL-HPR-12X12')
  expect(prodigiSpecFor('40×40', 'Natural')?.sku).toBe('GLOBAL-CFP-16X16')
  expect(prodigiSpecFor('50×50', 'Black')?.sku).toBe('GLOBAL-CFP-20X20')
})

test('returns null for an unmapped size or frame', () => {
  // @ts-expect-error testing an out-of-range size
  expect(prodigiSpecFor('A9', 'Black')).toBeNull()
  // @ts-expect-error testing an unknown frame
  expect(prodigiSpecFor('A4', 'Gold')).toBeNull()
})

test('a mounted frame maps to the mounted classic-frame SKU with the mount colour', () => {
  expect(prodigiSpecFor('A3', 'Natural', true)).toEqual({
    sku: 'GLOBAL-CFPM-A3',
    attributes: { color: 'natural', mountColor: 'Snow white' },
  })
  expect(prodigiSpecFor('40×40', 'Black', true)?.sku).toBe('GLOBAL-CFPM-16X16')
})

test('an unframed print cannot have a mount', () => {
  expect(prodigiSpecFor('A3', 'Unframed', true)).toBeNull()
})

test('3:2 sizes map to Prodigi\'s inch sizes', () => {
  expect(prodigiSpecFor('20×30', 'Unframed')?.sku).toBe('GLOBAL-HPR-8X12')
  expect(prodigiSpecFor('30×45', 'Black')?.sku).toBe('GLOBAL-CFP-12X18')
  expect(prodigiSpecFor('40×60', 'White')?.sku).toBe('GLOBAL-CFP-16X24')
  expect(prodigiSpecFor('50×75', 'Natural')?.sku).toBe('GLOBAL-CFP-20X30')
})

test('a mounted 3:2 print goes in the bigger frame with a 3:2 opening, and 30×45 has none', () => {
  expect(prodigiSpecFor('20×30', 'Black', true)).toEqual({
    sku: 'GLOBAL-CFPM-12X16',
    attributes: { color: 'black', mountColor: 'Snow white' },
  })
  expect(prodigiSpecFor('40×60', 'Natural', true)?.sku).toBe('GLOBAL-CFPM-20X28')
  expect(prodigiSpecFor('50×75', 'White', true)?.sku).toBe('GLOBAL-CFPM-A1')
  expect(prodigiSpecFor('30×45', 'Black', true)).toBeNull()
})

test('gallery frames map to the box frame, with and without a mount', () => {
  expect(prodigiSpecFor('A3', 'Gallery Black')).toEqual({ sku: 'GLOBAL-BOX-A3', attributes: { color: 'black' } })
  expect(prodigiSpecFor('A2', 'Gallery Natural', true)).toEqual({
    sku: 'GLOBAL-BOXM-A2',
    attributes: { color: 'natural', mountColor: 'Snow white' },
  })
  expect(prodigiSpecFor('40×60', 'Gallery White', true)?.sku).toBe('GLOBAL-BOXM-20X28')
  expect(prodigiSpecFor('50×50', 'Gallery White')?.sku).toBe('GLOBAL-BOX-20X20')
})

test('Prodigi makes no metal frames', () => {
  expect(prodigiSpecFor('40×60', 'Metal Silver')).toBeNull()
})

test('4:5 and 3:4 sizes map to inch sizes, and 3:4 mounts to a bigger frame with a 3:4 opening', () => {
  expect(prodigiSpecFor('40×50', 'Unframed')?.sku).toBe('GLOBAL-HPR-16X20')
  expect(prodigiSpecFor('60×80', 'Gallery Black')?.sku).toBe('GLOBAL-BOX-24X32')
  expect(prodigiSpecFor('30×40', 'Black', true)?.sku).toBe('GLOBAL-CFPM-16X20')
  expect(prodigiSpecFor('45×60', 'White', true)?.sku).toBe('GLOBAL-CFPM-22X28')
  expect(prodigiSpecFor('45×60', 'Gallery White', true)).toBeNull() // no 22×28 box frame
  expect(prodigiSpecFor('40×50', 'Black', true)).toBeNull() // no 4:5 opening
  expect(prodigiSpecFor('60×80', 'Black', true)).toBeNull()
})
