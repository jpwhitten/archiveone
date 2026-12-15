import type { PrintVariant } from '@/lib/types'
import { frameKind } from '@/lib/print-options'

// Artelo specifies products by a set of enums (verified live against the API),
// not arbitrary SKU ids. We sell Individual Art Prints, fine-art archival matte,
// in oak and metal frames. These maps translate our (size, frame) to Artelo's enum codes.

export const ARTELO_PRODUCT = 'IndividualArtPrint'
export const ARTELO_PAPER = 'ArchivalMatteFineArt'

// A-series → Artelo size code (decimal-inch with "dot" notation).
export const ARTELO_SIZE: Record<PrintVariant['size'], string> = {
  A4: 'x8dot3x11dot7',
  A3: 'x11dot7x16dot5',
  A2: 'x16dot5x23dot4',
  A1: 'x23dot4x33dot1',
  '20×20': 'x8x8',
  '30×30': 'x12x12',
  '40×40': 'x16x16',
  '50×50': 'x20x20',
  '20×30': 'x8x12',
  '30×45': 'x12x18',
  '40×60': 'x16x24',
  '50×75': 'x20x30',
  '20×25': 'x8x10',
  '40×50': 'x16x20',
  '60×75': 'x24x30',
  '30×40': 'x12x16',
  '45×60': 'x18x24',
  '60×80': 'x24x32',
}

// Artelo cuts a mat's opening to a standard print size inside a bigger frame. These frames'
// openings are 3:2 or 3:4 and match the picture sizes (8×12″, 16×24″, 20×30″; 12×16″, 18×24″), so a mounted
// print shows the same picture as from Prodigi. Openings are cut about 1/8″ small.
export const ARTELO_MOUNTED_SIZE: Partial<Record<PrintVariant['size'], string>> = {
  '20×30': 'x11x17',
  '40×60': 'x20x28',
  '50×75': 'x24x36',
  // 3:4: a 12×16″ opening in a 16×24″ frame, and 18×24″ in 24×30″ (Artelo's mat table).
  '30×40': 'x16x24',
  '45×60': 'x24x30',
}

// Our frame style → Artelo frameColor code. Classic is the standard oak frame (14 × 16 mm,
// acrylic); Gallery the premium oak (18 × 26 mm, real glass); Metal the standard aluminium
// (11 × 16 mm, acrylic).
export const ARTELO_FRAME_COLOR: Record<PrintVariant['frame'], string> = {
  Unframed: 'Unframed',
  Black: 'BlackOak',
  White: 'WhiteOak',
  Natural: 'NaturalOak',
  'Gallery Black': 'BlackPremiumOak',
  'Gallery White': 'WhitePremiumOak',
  'Gallery Natural': 'NaturalPremiumOak',
  'Metal Black': 'BlackMetal',
  'Metal White': 'WhiteMetal',
  'Metal Silver': 'SilverMetal',
  'Metal Gold': 'GoldMetal',
}

// Artelo makes metal frames in fewer sizes than oak, and none in A sizes; premium oak skips
// 20×20″ (checked against its costs endpoint 2026-12-15). Codes are Artelo's sizes.
export const ARTELO_METAL_SIZES = new Set([
  'x12x18', 'x16x24', 'x20x30', 'x11x17', 'x24x36', 'x8x8', 'x12x12', 'x16x16', 'x20x20',
  'x8x10', 'x16x20', 'x12x16', 'x18x24',
])
export const ARTELO_PREMIUM_OAK_MISSING = new Set(['x20x20'])

export interface ArteloItemSpec {
  catalogProductId: string
  size: string
  frameColor: string
  paperType: string
  /** A mat around the print: only on the 3:2 and 3:4 frames above. */
  includeMats: boolean
}

/**
 * The Artelo enum spec for a given size+frame(+mount), or null if it is unmapped
 * (an unmapped variant falls back to the manual email flow).
 * Only 3:2 and 3:4 sizes are mapped with a mount. Artelo's mats show a smaller standard print size
 * (an A3 frame shows an A4 picture), not the even border Prodigi cuts, so a mounted A-size or
 * square print would show a noticeably different picture in the US.
 */
export function arteloSpecFor(
  size: PrintVariant['size'],
  frame: PrintVariant['frame'],
  mount = false
): ArteloItemSpec | null {
  const sizeCode = mount ? (frame === 'Unframed' ? undefined : ARTELO_MOUNTED_SIZE[size]) : ARTELO_SIZE[size]
  const frameColor = ARTELO_FRAME_COLOR[frame]
  if (!sizeCode || !frameColor) return null
  const kind = frameKind(frame)
  if (kind === 'metal' && !ARTELO_METAL_SIZES.has(sizeCode)) return null
  if (kind === 'gallery' && ARTELO_PREMIUM_OAK_MISSING.has(sizeCode)) return null
  return {
    catalogProductId: ARTELO_PRODUCT,
    size: sizeCode,
    frameColor,
    paperType: ARTELO_PAPER,
    includeMats: mount,
  }
}
