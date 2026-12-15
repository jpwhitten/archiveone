import { cartItemKey, variantLabel } from '@/lib/types'
import { MOUNTED_FRAME_CM, MOUNT_IMAGE_CM, PAPER_CM, mountBorderFraction, mountImageLabel, mountedFrameLabel } from '@/lib/mount'
import { sizeFamily } from '@/lib/print-options'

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
    if (sizeFamily(size) !== 'a' && sizeFamily(size) !== 'square') continue // the frame grows instead: see the next test
    expect(MOUNT_IMAGE_CM[size].w).toBeLessThan(PAPER_CM[size].w)
    expect(MOUNT_IMAGE_CM[size].h).toBeLessThan(PAPER_CM[size].h)
    expect(mountBorderFraction(size)).toBeGreaterThan(0.03)
    expect(mountBorderFraction(size)).toBeLessThan(0.2)
  }
  expect(mountImageLabel('A3')).toBe('20 × 32 cm')
})

test('a mounted 3:2 or 3:4 print keeps its size in a bigger frame, in both regions', () => {
  for (const [size, regions] of Object.entries(MOUNTED_FRAME_CM)) {
    for (const { frame, image } of Object.values(regions!)) {
      const paper = PAPER_CM[size as keyof typeof PAPER_CM]
      expect(image.h / image.w).toBeCloseTo(paper.h / paper.w, 1) // the print's own shape, so nothing is cropped
      expect(frame.w - image.w).toBeGreaterThan(7) // a real border on every side
      expect(frame.h - image.h).toBeGreaterThan(7)
      expect(Math.abs(image.w - PAPER_CM[size as keyof typeof PAPER_CM].w)).toBeLessThan(1.5)
    }
  }
  expect(Object.keys(MOUNTED_FRAME_CM).sort()).toEqual(['20×30', '30×40', '40×60', '45×60', '50×75'])
  expect(mountedFrameLabel('30×40', 'world')).toBe('40 × 50 cm')
  expect(mountedFrameLabel('45×60', 'na')).toBe('61 × 76 cm')
  expect(mountedFrameLabel('20×30', 'world')).toBe('30 × 40 cm')
  expect(mountedFrameLabel('20×30', 'na')).toBe('28 × 43 cm')
  expect(mountedFrameLabel('A3', 'world')).toBeNull()
})
