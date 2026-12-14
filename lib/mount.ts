import type { PrintVariant } from '@/lib/types'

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
