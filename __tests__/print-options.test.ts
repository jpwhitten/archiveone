import { FRAME_STYLES, PRINT_SIZES } from '@/lib/print-options'
import { FRAMES, RATIO_3_2_SIZES, RATIO_3_4_SIZES, RATIO_4_5_SIZES, SIZES, SQUARE_SIZES } from '@/scripts/pricing-matrix.mjs'
import { PRODIGI_SIZE } from '@/lib/fulfillment/prodigi-catalog'

// The Studio rejects a variant whose size or frame is not in these lists, which blocks
// publishing the photo. They must cover everything the pricing script can write.
describe('print options the Studio accepts', () => {
  it('cover every size the pricing script writes', () => {
    expect([...PRINT_SIZES].sort()).toEqual([...SIZES, ...SQUARE_SIZES, ...RATIO_3_2_SIZES, ...RATIO_4_5_SIZES, ...RATIO_3_4_SIZES].sort())
  })

  it('cover every frame the pricing script writes', () => {
    expect([...FRAME_STYLES].sort()).toEqual([...FRAMES].sort())
  })

  it('all have a Prodigi size', () => {
    for (const size of PRINT_SIZES) expect(PRODIGI_SIZE[size]).toBeTruthy()
  })
})

import { familiesOf, familyOf, sellableVariants, sizeFamily, sizeRank, withinMaxSize } from '@/lib/print-options'
import { SIZE_RANK as SCRIPT_SIZE_RANK, sizesUpTo } from '@/scripts/pricing-matrix.mjs'
import { SIZE_RANK } from '@/lib/print-options'

describe('largest print size', () => {
  it('ranks sizes smallest first within each family', () => {
    expect(['A4', 'A3', 'A2', 'A1'].map(sizeRank)).toEqual([0, 1, 2, 3])
    expect(['20×20', '30×30', '40×40', '50×50'].map(sizeRank)).toEqual([0, 1, 2, 3])
    expect(sizeRank('A0')).toBe(-1)
  })

  it('allows everything when no limit is set', () => {
    for (const size of PRINT_SIZES) {
      expect(withinMaxSize(size, undefined)).toBe(true)
      expect(withinMaxSize(size, null)).toBe(true)
      expect(withinMaxSize(size, '')).toBe(true)
    }
  })

  it('allows sizes up to and including the limit', () => {
    expect(['A4', 'A3', 'A2', 'A1'].filter(s => withinMaxSize(s, 'A2'))).toEqual(['A4', 'A3', 'A2'])
    expect(['20×20', '30×30', '40×40', '50×50'].filter(s => withinMaxSize(s, '20×20'))).toEqual(['20×20'])
  })

  it('applies a limit from the other family by position', () => {
    expect(['20×20', '30×30', '40×40', '50×50'].filter(s => withinMaxSize(s, 'A2'))).toEqual(['20×20', '30×30', '40×40'])
    expect(['A4', 'A3', 'A2', 'A1'].filter(s => withinMaxSize(s, '30×30'))).toEqual(['A4', 'A3'])
  })

  it('ignores a limit it does not recognise rather than hiding everything', () => {
    expect(withinMaxSize('A1', 'huge')).toBe(true)
  })

  it('filters variants, keeping every frame and mount of an allowed size', () => {
    const variants = [
      { size: 'A4', frame: 'Unframed' }, { size: 'A3', frame: 'Black' },
      { size: 'A3', frame: 'Black', mount: true }, { size: 'A2', frame: 'Unframed' }, { size: 'A1', frame: 'Unframed' },
    ]
    expect(sellableVariants(variants, 'A3')).toEqual(variants.slice(0, 3))
    expect(sellableVariants(variants, undefined)).toEqual(variants)
    expect(sellableVariants(undefined, 'A3')).toBeUndefined()
  })

  it('agrees with the pricing script for every size and limit', () => {
    expect(SCRIPT_SIZE_RANK).toEqual(SIZE_RANK)
    for (const family of [SIZES, SQUARE_SIZES, RATIO_3_2_SIZES, RATIO_4_5_SIZES, RATIO_3_4_SIZES]) {
      for (const max of [undefined, 'huge', ...PRINT_SIZES]) {
        expect(sizesUpTo(family, max)).toEqual(family.filter((s: string) => withinMaxSize(s, max)))
      }
    }
  })
})

describe('size families', () => {
  it('knows each size\'s family, including 3:2 sizes that look like squares by name', () => {
    expect(sizeFamily('A3')).toBe('a')
    expect(sizeFamily('30×30')).toBe('square')
    expect(sizeFamily('30×45')).toBe('3:2')
    expect(sizeFamily('A0')).toBeNull()
  })

  it('finds a photo\'s family from its variants, defaulting to A sizes', () => {
    expect(familyOf(['20×30', '30×45'])).toBe('3:2')
    expect(familyOf([undefined, '20×20'])).toBe('square')
    expect(familyOf([])).toBe('a')
    expect(familyOf(undefined)).toBe('a')
    expect(familiesOf(['20×30', '40×60', 'A4', undefined, 'A2'])).toEqual(['3:2', 'a'])
    expect(familiesOf(undefined)).toEqual(['a'])
  })

  it('ranks 3:2 sizes by position, so an A-size limit carries over', () => {
    expect(['20×30', '30×45', '40×60', '50×75'].map(sizeRank)).toEqual([0, 1, 2, 3])
    expect(['20×30', '30×45', '40×60', '50×75'].filter(s => withinMaxSize(s, 'A2'))).toEqual(['20×30', '30×45', '40×60'])
    expect(sizesUpTo(RATIO_3_2_SIZES, '40×60')).toEqual(['20×30', '30×45', '40×60'])
  })

  it('places 4:5 and 3:4 sizes by how large they are', () => {
    expect(sizeFamily('20×25')).toBe('4:5')
    expect(sizeFamily('30×40')).toBe('3:4')
    expect(['20×25', '40×50', '60×75'].map(sizeRank)).toEqual([0, 2, 3])
    expect(['30×40', '45×60', '60×80'].map(sizeRank)).toEqual([1, 2, 3])
    expect(['20×25', '40×50', '60×75'].filter(s => withinMaxSize(s, 'A3'))).toEqual(['20×25'])
    expect(sizesUpTo(RATIO_3_4_SIZES, 'A2')).toEqual(['30×40', '45×60'])
  })
})
