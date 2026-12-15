import { allowedCountries, availableIn, regionsFor } from '@/lib/frame-availability'
import { frameAt } from '@/lib/print-choice'
import { frameColour, frameKind, frameStyleFor } from '@/lib/print-options'
import { arteloSpecFor } from '@/lib/fulfillment/artelo-catalog'
import { FRAMES, METAL_FRAMES, RATIO_3_2_SIZES, RATIO_3_4_SIZES, RATIO_4_5_SIZES, SIZES, SQUARE_SIZES, variantsFor } from '@/scripts/pricing-matrix.mjs'
import type { PrintVariant } from '@/lib/types'

const v = (size: string, frame: string, mount = false) => ({ size, frame, mount }) as Pick<PrintVariant, 'size' | 'frame'> & { mount: boolean }

describe('frame styles', () => {
  it('split into a kind and a colour, and back', () => {
    expect(frameKind('Unframed')).toBe('unframed')
    expect(frameKind('Black')).toBe('classic')
    expect(frameKind('Gallery Natural')).toBe('gallery')
    expect(frameKind('Metal Gold')).toBe('metal')
    expect(frameColour('Metal Gold')).toBe('Gold')
    expect(frameColour('White')).toBe('White')
    expect(frameColour('Unframed')).toBeNull()
    expect(frameStyleFor('gallery', 'Black')).toBe('Gallery Black')
    expect(frameStyleFor('classic', 'Natural')).toBe('Natural')
    expect(frameStyleFor('classic', 'Silver')).toBeUndefined()
    expect(frameStyleFor('unframed', null)).toBe('Unframed')
  })
})

describe('where each frame can be delivered', () => {
  it('sells classic and unframed everywhere, as before', () => {
    expect(regionsFor(v('A3', 'Black', true))).toEqual(['world', 'na'])
    expect(regionsFor(v('A3', 'Unframed'))).toEqual(['world', 'na'])
  })
  it('sells metal in North America only', () => {
    expect(regionsFor(v('40×60', 'Metal Silver'))).toEqual(['na'])
  })
  it('sells gallery where the region has it', () => {
    expect(regionsFor(v('A3', 'Gallery Black'))).toEqual(['world', 'na'])
    expect(regionsFor(v('50×50', 'Gallery Black'))).toEqual(['world'])
    expect(availableIn(v('A3', 'Gallery Black', true), 'na')).toBe(false) // Artelo mats only 3:2 here
  })
  it('every priced variant can be delivered somewhere', () => {
    for (const size of [...SIZES, ...SQUARE_SIZES, ...RATIO_3_2_SIZES, ...RATIO_4_5_SIZES, ...RATIO_3_4_SIZES]) {
      for (const variant of variantsFor(size) as PrintVariant[]) expect([variant, regionsFor(variant)]).not.toEqual([variant, []])
    }
  })
  it('prices metal exactly where Artelo makes it', () => {
    for (const size of [...SIZES, ...SQUARE_SIZES, ...RATIO_3_2_SIZES, ...RATIO_4_5_SIZES, ...RATIO_3_4_SIZES]) {
      const priced = variantsFor(size).filter((x: { frame: string }) => METAL_FRAMES.includes(x.frame))
      for (const frame of METAL_FRAMES) {
        for (const mount of [false, true]) {
          const made = arteloSpecFor(size as PrintVariant['size'], frame as PrintVariant['frame'], mount) != null
          const sold = priced.some((x: { frame: string; mount: boolean }) => x.frame === frame && x.mount === mount)
          // Sold implies made; a mount is only sold beside its unmounted frame.
          if (sold) expect(made).toBe(true)
          if (made && !mount) expect([size, frame, sold]).toEqual([size, frame, true])
        }
      }
    }
    expect(FRAMES).toContain('Metal Gold')
  })
})

describe('checkout countries', () => {
  const all = ['GB', 'US', 'CA', 'DE', 'MX'] as const
  it('allows everywhere for classic frames', () => {
    expect(allowedCountries([v('A3', 'Black')], all)).toEqual([...all])
  })
  it('allows only North America for a metal frame', () => {
    expect(allowedCountries([v('A3', 'Black'), v('40×60', 'Metal Gold')], all)).toEqual(['US', 'CA', 'MX'])
  })
  it('refuses a basket no one address can take', () => {
    expect(allowedCountries([v('40×60', 'Metal Gold'), v('50×50', 'Gallery White')], all)).toBeNull()
  })
})

describe('frameAt', () => {
  const sold = [v('A3', 'Unframed'), v('A3', 'Black'), v('A3', 'Gallery Black'), v('40×60', 'Unframed'), v('40×60', 'Black'), v('40×60', 'Metal Silver'), v('40×60', 'Metal Gold')] as PrintVariant[]
  it('keeps a frame sold at the size', () => {
    expect(frameAt(sold, '40×60', 'Metal Gold')).toBe('Metal Gold')
  })
  it('moves to the nearest frame when it is not', () => {
    expect(frameAt(sold, 'A3', 'Metal Silver')).toBe('Black') // no metal at A3
    expect(frameAt(sold, '40×60', 'Metal White')).toBe('Metal Silver') // another metal colour
    expect(frameAt(sold, '40×60', 'Gallery Black')).toBe('Black')
    expect(frameAt(sold, 'A3', 'White')).toBe('Black')
  })
})
