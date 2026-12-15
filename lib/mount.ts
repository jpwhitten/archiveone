import type { PrintVariant } from '@/lib/types'
import type { DeliveryRegion } from '@/lib/delivery-region'

// A mounted frame keeps the same outer size; a white mount (mat) covers the border and the
// image prints smaller inside it. These are the visible image sizes in cm, taken from
// Prodigi's mounted classic frame (GLOBAL-CFPM) print areas.
export const MOUNT_IMAGE_CM: Record<PrintVariant['size'], { w: number; h: number }> = {
  A4: { w: 13.5, h: 22.2 },
  A3: { w: 20.2, h: 32.4 },
  A2: { w: 32, h: 49.4 },
  A1: { w: 49.9, h: 74.5 },
  '20×20': { w: 15.2, h: 15.2 },
  '30×30': { w: 22.9, h: 22.9 },
  '40×40': { w: 30.5, h: 30.5 },
  '50×50': { w: 40.6, h: 40.6 },
  // 3:2 prints keep their size inside a mount; the frame grows instead (MOUNTED_FRAME_CM).
  '20×30': { w: 20, h: 30 },
  '30×45': { w: 30, h: 45 },
  '40×60': { w: 40, h: 60 },
  '50×75': { w: 50, h: 75 },
  // So do 3:4 prints; 4:5 prints have no mount (no 4:5 opening at Prodigi).
  '20×25': { w: 20, h: 25 },
  '40×50': { w: 40, h: 50 },
  '60×75': { w: 60, h: 75 },
  '30×40': { w: 30, h: 40 },
  '45×60': { w: 45, h: 60 },
  '60×80': { w: 60, h: 80 },
}

// Outer (paper) size in cm, short edge first.
export const PAPER_CM: Record<PrintVariant['size'], { w: number; h: number }> = {
  A4: { w: 21, h: 29.7 },
  A3: { w: 29.7, h: 42 },
  A2: { w: 42, h: 59.4 },
  A1: { w: 59.4, h: 84.1 },
  '20×20': { w: 20, h: 20 },
  '30×30': { w: 30, h: 30 },
  '40×40': { w: 40, h: 40 },
  '50×50': { w: 50, h: 50 },
  '20×30': { w: 20, h: 30 },
  '30×45': { w: 30, h: 45 },
  '40×60': { w: 40, h: 60 },
  '50×75': { w: 50, h: 75 },
  '20×25': { w: 20, h: 25 },
  '40×50': { w: 40, h: 50 },
  '60×75': { w: 60, h: 75 },
  '30×40': { w: 30, h: 40 },
  '45×60': { w: 45, h: 60 },
  '60×80': { w: 60, h: 80 },
}

interface Cm {
  w: number
  h: number
}

/**
 * A mounted 3:2 or 3:4 print goes in a bigger frame whose mount opening is the print's shape,
 * so the picture stays the size chosen. The frames differ a little between the two makers (see
 * the catalogues in lib/fulfillment): Prodigi's are metric; Artelo's are inch sizes with the
 * opening cut 1/8″ small, and its mats are uneven (a 30×40 shows in a 2:3 frame). Sizes with
 * no such frame at both makers (30×45, 60×80, and all 4:5) are not sold mounted.
 */
export const MOUNTED_FRAME_CM: Partial<Record<PrintVariant['size'], Record<DeliveryRegion, { frame: Cm; image: Cm }>>> = {
  '20×30': {
    world: { frame: { w: 30, h: 40 }, image: { w: 20, h: 30 } },
    na: { frame: { w: 27.9, h: 43.2 }, image: { w: 20, h: 30.2 } },
  },
  '40×60': {
    world: { frame: { w: 50, h: 70 }, image: { w: 40, h: 60 } },
    na: { frame: { w: 50.8, h: 71.1 }, image: { w: 40.3, h: 60.6 } },
  },
  '50×75': {
    world: { frame: { w: 59.4, h: 84.1 }, image: { w: 49.1, h: 73.4 } },
    na: { frame: { w: 61, h: 91.4 }, image: { w: 50.5, h: 75.9 } },
  },
  '30×40': {
    world: { frame: { w: 40, h: 50 }, image: { w: 30, h: 40 } },
    na: { frame: { w: 40.6, h: 61 }, image: { w: 30.2, h: 40.3 } },
  },
  '45×60': {
    world: { frame: { w: 55.9, h: 71.1 }, image: { w: 45.1, h: 60.1 } },
    na: { frame: { w: 61, h: 76.2 }, image: { w: 45.4, h: 60.6 } },
  },
}

/** "30 × 40 cm" — the bigger frame a mounted 3:2 or 3:4 print comes in, or null for other sizes. */
export function mountedFrameLabel(size: PrintVariant['size'], region: DeliveryRegion): string | null {
  const frame = MOUNTED_FRAME_CM[size]?.[region].frame
  return frame ? `${Math.round(frame.w)} × ${Math.round(frame.h)} cm` : null
}

/** Width of the mount border as a fraction of the paper's long edge. */
export function mountBorderFraction(size: PrintVariant['size']): number {
  const paper = PAPER_CM[size]
  const image = MOUNT_IMAGE_CM[size]
  return (paper.h - image.h) / 2 / paper.h
}

/** "20 × 32 cm" — the visible image size inside the mount, rounded to whole cm. */
export function mountImageLabel(size: PrintVariant['size']): string {
  const { w, h } = MOUNT_IMAGE_CM[size]
  return `${Math.round(w)} × ${Math.round(h)} cm`
}
