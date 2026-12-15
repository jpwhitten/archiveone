import { formatPrice, lowestPrice } from '@/lib/price'
import { resolveChoice } from '@/lib/print-choice'
import type { PrintVariant } from '@/lib/types'

const v = (size: PrintVariant['size'], frame: PrintVariant['frame'], price: number, mount = false): PrintVariant => ({
  _key: `${size}-${frame}-${mount}`,
  size,
  frame,
  price,
  stripePriceId: `price_${size}_${frame}_${mount}`,
  ...(mount ? { mount: true } : {}),
})

describe('lowestPrice', () => {
  it('finds the cheapest option', () => {
    expect(lowestPrice([v('A3', 'Black', 9500), v('A4', 'Unframed', 3500), v('A2', 'Unframed', 6500)])).toBe(3500)
  })

  it('is undefined for a photo with nothing priced', () => {
    expect(lowestPrice(undefined)).toBeUndefined()
    expect(lowestPrice([])).toBeUndefined()
    expect(lowestPrice([v('A4', 'Unframed', 0)])).toBeUndefined()
  })
})

describe('formatPrice', () => {
  it('writes pence as pounds', () => {
    expect(formatPrice(3500)).toBe('£35.00')
    expect(formatPrice(12950)).toBe('£129.50')
  })
})

describe('resolveChoice', () => {
  const variants = [
    v('A4', 'Unframed', 3500),
    v('A4', 'Black', 8000),
    v('A4', 'Black', 9000, true),
    v('A3', 'Black', 11000),
  ]

  it('sells the plain variant by default', () => {
    const choice = resolveChoice(variants, 'A4', 'Black', false)
    expect(choice.variant?.price).toBe(8000)
    expect(choice.mount).toBe(false)
    expect(choice.mountExtra).toBe(1000)
  })

  it('sells the mounted variant when a mount is wanted and priced', () => {
    const choice = resolveChoice(variants, 'A4', 'Black', true)
    expect(choice.variant?.price).toBe(9000)
    expect(choice.mount).toBe(true)
  })

  it('drops the mount where that size and frame has none', () => {
    for (const [size, frame] of [['A4', 'Unframed'], ['A3', 'Black']] as const) {
      const choice = resolveChoice(variants, size, frame, true)
      expect(choice.mount).toBe(false)
      expect(choice.mountedVariant).toBeUndefined()
      expect(choice.variant?.mount).toBeUndefined()
      expect(choice.mountExtra).toBe(0)
    }
  })

  it('has nothing to sell for a combination that is not offered', () => {
    expect(resolveChoice(variants, 'A2', 'White', false).variant).toBeUndefined()
    expect(resolveChoice(undefined, 'A4', 'Unframed', false).variant).toBeUndefined()
  })
})
