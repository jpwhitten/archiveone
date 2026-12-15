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
  })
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
