// Where a print's crop falls when the photo is a different shape from the paper.
//
// The print lab fills the paper from the centre of whatever file it is given, so the only
// way to move the crop is to hand it a file whose centre is where the crop should sit. One
// such file per photo serves every size, frame and mount. This module is the single source
// of the arithmetic: the Studio control, the script that cuts the file and the shop's
// preview all use it, so what is shown is what is printed.
//
// Ratios are width / height. Rectangles are fractions of the whole photo.

import { FAMILY_RATIO, familiesOf, sizeFamily, type SizeFamily } from './print-options'

export interface CropRect {
  left: number
  top: number
  width: number
  height: number
}

export const FULL_RECT: CropRect = { left: 0, top: 0, width: 1, height: 1 }

/** Centred: the lab's own behaviour, and what a photo gets until a position is chosen. */
export const CENTRED = 50

// Shapes within this of each other are treated as the same: a sliver of a couple of percent
// is not worth a control, and a master is often a hair off its web image's shape.
const SAME_SHAPE = 0.025

/** The shape of the paper a photo prints on, turned the same way as the photo. */
export function sheetRatio(imageRatio: number, family: SizeFamily): number {
  const long = FAMILY_RATIO[family]
  return imageRatio > 1 ? long : 1 / long
}

/**
 * The family a photo's crop is cut for. A photo sold in more than one family (a 3:2 photo in
 * 3:2 and A sizes) has one crop file, so it serves the family that cuts the photo: the first
 * whose paper is a different shape. A photo whose every family fits it keeps its first family.
 */
export function cropFamily(imageRatio: number | undefined | null, sizes: (string | undefined | null)[] | undefined): SizeFamily {
  const families = familiesOf(sizes)
  if (!imageRatio) return families[0]
  return families.find(f => cropAxis(imageRatio, sheetRatio(imageRatio, f))) ?? families[0]
}

/** Whether a print of `size` uses the photo's moved crop. Sizes of another family print the whole master. */
export function usesCrop(size: string, imageRatio: number | undefined | null, sizes: (string | undefined | null)[] | undefined): boolean {
  return sizeFamily(size) === cropFamily(imageRatio, sizes)
}

/** Which edges the paper cuts: 'x' the sides, 'y' the top and bottom, null neither. */
export function cropAxis(imageRatio: number, sheet: number): 'x' | 'y' | null {
  if (Math.abs(imageRatio / sheet - 1) < SAME_SHAPE) return null
  return imageRatio > sheet ? 'x' : 'y'
}

/** The share of the photo (0–1) that the paper cuts off along the cropped edge pair. */
export function cropLoss(imageRatio: number, sheet: number): number {
  const axis = cropAxis(imageRatio, sheet)
  if (!axis) return 0
  return 1 - (axis === 'x' ? sheet / imageRatio : imageRatio / sheet)
}

function clampPosition(position: number | undefined | null): number {
  if (position == null || Number.isNaN(position)) return CENTRED
  return Math.min(100, Math.max(0, position))
}

/**
 * The part of the photo an unmounted print shows with the crop at `position`:
 * 0 keeps the left (or top) edge, 100 the right (or bottom), 50 is centred.
 */
export function sheetWindow(imageRatio: number, sheet: number, position?: number | null): CropRect {
  const axis = cropAxis(imageRatio, sheet)
  if (!axis) return FULL_RECT
  const p = clampPosition(position) / 100
  if (axis === 'x') {
    const width = sheet / imageRatio
    return { left: p * (1 - width), top: 0, width, height: 1 }
  }
  const height = imageRatio / sheet
  return { left: 0, top: p * (1 - height), width: 1, height }
}

/**
 * The part of the master to send to the lab: the largest area whose centre is the centre
 * of the wanted crop. Nothing more than necessary is given up, so a mount (whose opening
 * is a different shape again) still has as much of the photo to work with as possible.
 */
export function trimFor(imageRatio: number, sheet: number, position?: number | null): CropRect {
  const axis = cropAxis(imageRatio, sheet)
  if (!axis || clampPosition(position) === CENTRED) return FULL_RECT
  const window = sheetWindow(imageRatio, sheet, position)
  if (axis === 'x') {
    const centre = window.left + window.width / 2
    const half = Math.min(centre, 1 - centre)
    return { left: centre - half, top: 0, width: 2 * half, height: 1 }
  }
  const centre = window.top + window.height / 2
  const half = Math.min(centre, 1 - centre)
  return { left: 0, top: centre - half, width: 1, height: 2 * half }
}

export function isFullRect(rect: CropRect | undefined | null): boolean {
  return !rect || (rect.left <= 0 && rect.top <= 0 && rect.width >= 1 && rect.height >= 1)
}

/**
 * What shows through an opening of shape `openingRatio` (a sheet, or the window of a
 * mount) when the lab fills it from the centre of `trim`.
 */
export function visibleRect(imageRatio: number, trim: CropRect | undefined | null, openingRatio: number): CropRect {
  const from = trim ?? FULL_RECT
  const trimmedRatio = (imageRatio * from.width) / from.height
  if (trimmedRatio > openingRatio) {
    const width = (from.width * openingRatio) / trimmedRatio
    return { left: from.left + (from.width - width) / 2, top: from.top, width, height: from.height }
  }
  const height = (from.height * trimmedRatio) / openingRatio
  return { left: from.left, top: from.top + (from.height - height) / 2, width: from.width, height }
}
