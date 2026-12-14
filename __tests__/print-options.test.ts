import { FRAME_STYLES, PRINT_SIZES } from '@/lib/print-options'
import { FRAMES, SIZES, SQUARE_SIZES } from '@/scripts/pricing-matrix.mjs'
import { PRODIGI_SIZE } from '@/lib/fulfillment/prodigi-catalog'

// The Studio rejects a variant whose size or frame is not in these lists, which blocks
// publishing the photo. They must cover everything the pricing script can write.
describe('print options the Studio accepts', () => {
  it('cover every size the pricing script writes', () => {
    expect([...PRINT_SIZES].sort()).toEqual([...SIZES, ...SQUARE_SIZES].sort())
  })

  it('cover every frame the pricing script writes', () => {
    expect([...FRAME_STYLES].sort()).toEqual([...FRAMES].sort())
  })

  it('all have a Prodigi size', () => {
    for (const size of PRINT_SIZES) expect(PRODIGI_SIZE[size]).toBeTruthy()
  })
})
