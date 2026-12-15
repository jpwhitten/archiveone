import {
  arteloSpecFor,
  ARTELO_SIZE,
  ARTELO_FRAME_COLOR,
  ARTELO_PRODUCT,
  ARTELO_PAPER,
} from '@/lib/fulfillment/artelo-catalog'

test('A-series sizes map to Artelo size codes', () => {
  expect(ARTELO_SIZE.A4).toBe('x8dot3x11dot7')
  expect(ARTELO_SIZE.A3).toBe('x11dot7x16dot5')
  expect(ARTELO_SIZE.A2).toBe('x16dot5x23dot4')
  expect(ARTELO_SIZE.A1).toBe('x23dot4x33dot1')
})

test('frames map to oak frameColor codes', () => {
  expect(ARTELO_FRAME_COLOR).toEqual({
    Unframed: 'Unframed',
    Black: 'BlackOak',
    White: 'WhiteOak',
    Natural: 'NaturalOak',
    'Gallery Black': 'BlackPremiumOak',
    'Gallery White': 'WhitePremiumOak',
    'Gallery Natural': 'NaturalPremiumOak',
    'Metal Black': 'BlackMetal',
    'Metal White': 'WhiteMetal',
    'Metal Silver': 'SilverMetal',
    'Metal Gold': 'GoldMetal',
  })
})

test('gallery frames are premium oak, everywhere but 50×50', () => {
  expect(arteloSpecFor('A3', 'Gallery Black')?.frameColor).toBe('BlackPremiumOak')
  expect(arteloSpecFor('40×60', 'Gallery Natural', true)).toMatchObject({ size: 'x20x28', includeMats: true })
  expect(arteloSpecFor('50×50', 'Gallery White')).toBeNull()
})

test('metal frames only in the sizes Artelo makes them', () => {
  expect(arteloSpecFor('40×60', 'Metal Silver')).toMatchObject({ size: 'x16x24', frameColor: 'SilverMetal' })
  expect(arteloSpecFor('50×75', 'Metal Gold', true)).toMatchObject({ size: 'x24x36', includeMats: true })
  expect(arteloSpecFor('30×30', 'Metal Black')?.size).toBe('x12x12')
  expect(arteloSpecFor('A3', 'Metal Black')).toBeNull()
  expect(arteloSpecFor('20×30', 'Metal White')).toBeNull()
  expect(arteloSpecFor('40×60', 'Metal Black', true)).toBeNull() // no 20×28″ metal
})

test('arteloSpecFor returns the full enum spec for a valid size+frame', () => {
  expect(arteloSpecFor('A3', 'Black')).toEqual({
    catalogProductId: ARTELO_PRODUCT,
    size: 'x11dot7x16dot5',
    frameColor: 'BlackOak',
    paperType: ARTELO_PAPER,
    includeMats: false,
  })
})

test('arteloSpecFor returns null for an unmapped size', () => {
  // @ts-expect-error testing an out-of-range size
  expect(arteloSpecFor('A9', 'Black')).toBeNull()
})

test('square sizes map to Artelo square codes', () => {
  expect(ARTELO_SIZE['20×20']).toBe('x8x8')
  expect(ARTELO_SIZE['50×50']).toBe('x20x20')
  expect(arteloSpecFor('30×30', 'Natural')).toEqual({
    catalogProductId: ARTELO_PRODUCT,
    size: 'x12x12',
    frameColor: 'NaturalOak',
    paperType: ARTELO_PAPER,
    includeMats: false,
  })
})

test('mounted A-size and square frames are not mapped to Artelo, so they fall back to the manual flow', () => {
  expect(arteloSpecFor('30×30', 'Black', true)).toBeNull()
  expect(arteloSpecFor('A3', 'Black', true)).toBeNull()
  expect(arteloSpecFor('A3', 'Black', false)).not.toBeNull()
})

test('3:2 sizes map to Artelo\'s inch sizes', () => {
  expect(ARTELO_SIZE['20×30']).toBe('x8x12')
  expect(ARTELO_SIZE['50×75']).toBe('x20x30')
  expect(arteloSpecFor('40×60', 'White')).toMatchObject({ size: 'x16x24', frameColor: 'WhiteOak', includeMats: false })
})

test('a mounted 3:2 print goes in the bigger frame whose mat opening is 3:2', () => {
  expect(arteloSpecFor('20×30', 'Black', true)).toEqual({
    catalogProductId: ARTELO_PRODUCT,
    size: 'x11x17',
    frameColor: 'BlackOak',
    paperType: ARTELO_PAPER,
    includeMats: true,
  })
  expect(arteloSpecFor('40×60', 'Natural', true)?.size).toBe('x20x28')
  expect(arteloSpecFor('50×75', 'White', true)?.size).toBe('x24x36')
  expect(arteloSpecFor('30×45', 'Black', true)).toBeNull()
  expect(arteloSpecFor('20×30', 'Unframed', true)).toBeNull()
})

test('4:5 and 3:4 sizes, with 3:4 mats in frames whose opening is 3:4', () => {
  expect(arteloSpecFor('20×25', 'Black')?.size).toBe('x8x10')
  expect(arteloSpecFor('30×40', 'Natural', true)).toMatchObject({ size: 'x16x24', includeMats: true })
  expect(arteloSpecFor('45×60', 'Gallery Black', true)).toMatchObject({ size: 'x24x30', frameColor: 'BlackPremiumOak' })
  expect(arteloSpecFor('40×50', 'Metal Gold')?.size).toBe('x16x20')
  expect(arteloSpecFor('60×75', 'Metal Gold')).toBeNull()
  expect(arteloSpecFor('45×60', 'Metal Silver', true)).toBeNull()
  expect(arteloSpecFor('40×50', 'Black', true)).toBeNull()
})
