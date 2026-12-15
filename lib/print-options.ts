// Every size and frame a print variant can have. The Studio only accepts these values, so a
// size added to the pricing matrix must be added here too (a test checks they match).

// Each family runs smallest to largest. A photo's family is picked by its shape: square photos
// in squares, everything else in A sizes. Photos shot 3:2 (most camera frames), 4:5 or 3:4 are
// also sold in sizes of their own shape, which print the whole photo, as well as in A sizes.
// 4:5 and 3:4 have three sizes each: both makers make only these, unframed and framed.
export const A_SIZES = ['A4', 'A3', 'A2', 'A1'] as const
export const SQUARE_SIZES = ['20×20', '30×30', '40×40', '50×50'] as const
export const RATIO_3_2_SIZES = ['20×30', '30×45', '40×60', '50×75'] as const
export const RATIO_4_5_SIZES = ['20×25', '40×50', '60×75'] as const
export const RATIO_3_4_SIZES = ['30×40', '45×60', '60×80'] as const

export const SIZE_FAMILIES = [A_SIZES, SQUARE_SIZES, RATIO_3_2_SIZES, RATIO_4_5_SIZES, RATIO_3_4_SIZES] as const

export const PRINT_SIZES = [...A_SIZES, ...SQUARE_SIZES, ...RATIO_3_2_SIZES, ...RATIO_4_5_SIZES, ...RATIO_3_4_SIZES] as const
// A frame is a kind and a colour. Classic frames keep their plain colour names, which every
// existing price, basket and order uses. Gallery is a deeper frame (Prodigi's box frame; in North
// America, Artelo's premium oak with real glass). Metal is Artelo's aluminium, made only in the US.
export const FRAME_STYLES = [
  'Unframed',
  'Black',
  'White',
  'Natural',
  'Gallery Black',
  'Gallery White',
  'Gallery Natural',
  'Metal Black',
  'Metal White',
  'Metal Silver',
  'Metal Gold',
] as const

export type PrintSize = (typeof PRINT_SIZES)[number]
export type FrameStyle = (typeof FRAME_STYLES)[number]

export type SizeFamily = 'a' | 'square' | '3:2' | '4:5' | '3:4'

export type FrameKind = 'unframed' | 'classic' | 'gallery' | 'metal'
export type FrameColour = 'Black' | 'White' | 'Natural' | 'Silver' | 'Gold'
export const FRAME_KINDS: FrameKind[] = ['unframed', 'classic', 'gallery', 'metal']
export const FRAME_KIND_NAME: Record<FrameKind, string> = { unframed: 'Unframed', classic: 'Classic', gallery: 'Gallery', metal: 'Metal' }

/** Which kind of frame a frame style is. */
export function frameKind(frame: string): FrameKind {
  if (frame === 'Unframed') return 'unframed'
  if (frame.startsWith('Gallery ')) return 'gallery'
  if (frame.startsWith('Metal ')) return 'metal'
  return 'classic'
}

/** A frame style's colour, or null when unframed. */
export function frameColour(frame: string): FrameColour | null {
  if (frame === 'Unframed') return null
  return frame.split(' ').pop() as FrameColour
}

/** The frame style for a kind and colour, if one exists. */
export function frameStyleFor(kind: FrameKind, colour: FrameColour | null): FrameStyle | undefined {
  const name = kind === 'unframed' ? 'Unframed' : kind === 'classic' ? colour : `${kind === 'gallery' ? 'Gallery' : 'Metal'} ${colour}`
  return (FRAME_STYLES as readonly string[]).includes(name ?? '') ? (name as FrameStyle) : undefined
}

const FAMILY_OF: Record<SizeFamily, readonly string[]> = {
  a: A_SIZES,
  square: SQUARE_SIZES,
  '3:2': RATIO_3_2_SIZES,
  '4:5': RATIO_4_5_SIZES,
  '3:4': RATIO_3_4_SIZES,
}

/** The family a size belongs to, or null if it is not one we sell. */
export function sizeFamily(size: string | undefined | null): SizeFamily | null {
  if (!size) return null
  for (const [family, sizes] of Object.entries(FAMILY_OF) as [SizeFamily, readonly string[]][]) {
    if (sizes.includes(size)) return family
  }
  return null
}

/** The first family a photo is sold in, from its variants' sizes. A sizes when there are none. */
export function familyOf(sizes: (string | undefined | null)[] | undefined): SizeFamily {
  for (const size of sizes ?? []) {
    const family = sizeFamily(size)
    if (family) return family
  }
  return 'a'
}

/** Every family a photo is sold in, in the order its variants list them. A sizes when there are none. */
export function familiesOf(sizes: (string | undefined | null)[] | undefined): SizeFamily[] {
  const families: SizeFamily[] = []
  for (const size of sizes ?? []) {
    const family = sizeFamily(size)
    if (family && !families.includes(family)) families.push(family)
  }
  return families.length > 0 ? families : ['a']
}

/** Long edge over short edge of the paper in each family. */
export const FAMILY_RATIO: Record<SizeFamily, number> = { a: Math.SQRT2, square: 1, '3:2': 1.5, '4:5': 1.25, '3:4': 4 / 3 }

/**
 * How large a size is, on the A-size scale: 0 for A4 and its peers (20×20, 20×30, 20×25), up to
 * 3 for A1 (50×50, 50×75, 60×75, 60×80). A family of three skips the step it has no size for.
 * -1 if unknown. scripts/pricing-matrix.mjs keeps the same table; a test checks they agree.
 */
export const SIZE_RANK: Record<string, number> = {
  A4: 0, A3: 1, A2: 2, A1: 3,
  '20×20': 0, '30×30': 1, '40×40': 2, '50×50': 3,
  '20×30': 0, '30×45': 1, '40×60': 2, '50×75': 3,
  '20×25': 0, '40×50': 2, '60×75': 3,
  '30×40': 1, '45×60': 2, '60×80': 3,
}

export function sizeRank(size: string): number {
  return SIZE_RANK[size] ?? -1
}

/**
 * Whether a size may be sold for a photo whose largest print size is `maxSize`.
 * No limit set means every size. The limit is compared by position, so a limit given in the
 * other family still works: "A2" on a square photo allows up to 40×40.
 */
export function withinMaxSize(size: string, maxSize?: string | null): boolean {
  if (!maxSize) return true
  const max = sizeRank(maxSize)
  const rank = sizeRank(size)
  if (max < 0 || rank < 0) return true
  return rank <= max
}

/** The variants that may be sold, given the photo's largest print size. */
export function sellableVariants<T extends { size: string }>(
  variants: T[] | undefined,
  maxSize?: string | null
): T[] | undefined {
  return variants?.filter(v => withinMaxSize(v.size, maxSize))
}
