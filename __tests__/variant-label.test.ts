import { cartItemKey, variantLabel } from '@/lib/types'
import { MOUNT_IMAGE_CM, PAPER_CM, mountBorderFraction, mountImageLabel } from '@/lib/mount'

test('variantLabel names size, frame and mount', () => {
  expect(variantLabel({ size: 'A3', frame: 'Black' })).toBe('A3 · Black')
  expect(variantLabel({ size: 'A3', frame: 'Black', mount: true })).toBe('A3 · Black · Mount')
  expect(variantLabel({ size: '', frame: '' })).toBe('')
})

test('cartItemKey is unchanged for unmounted items and distinct for mounted ones', () => {
  expect(cartItemKey({ photoId: 'p', size: 'A3', frame: 'Black' })).toBe('p-A3-Black')
  expect(cartItemKey({ photoId: 'p', size: 'A3', frame: 'Black', mount: false })).toBe('p-A3-Black')
  expect(cartItemKey({ photoId: 'p', size: 'A3', frame: 'Black', mount: true })).toBe('p-A3-Black-mount')
})

test('the mounted image is always smaller than the paper, with a sensible border', () => {
  for (const size of Object.keys(PAPER_CM) as (keyof typeof PAPER_CM)[]) {
    expect(MOUNT_IMAGE_CM[size].w).toBeLessThan(PAPER_CM[size].w)
    expect(MOUNT_IMAGE_CM[size].h).toBeLessThan(PAPER_CM[size].h)
    expect(mountBorderFraction(size)).toBeGreaterThan(0.03)
    expect(mountBorderFraction(size)).toBeLessThan(0.2)
  }
  expect(mountImageLabel('A3')).toBe('20 × 32 cm')
})
