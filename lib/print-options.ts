// Every size and frame a print variant can have. The Studio only accepts these values, so a
// size added to the pricing matrix must be added here too (a test checks they match).

// Each family runs smallest to largest.
export const SIZE_FAMILIES = [
  ['A4', 'A3', 'A2', 'A1'],
  ['20×20', '30×30', '40×40', '50×50'],
] as const

export const PRINT_SIZES = [...SIZE_FAMILIES[0], ...SIZE_FAMILIES[1]] as const
export const FRAME_STYLES = ['Unframed', 'Black', 'White', 'Natural'] as const

export type PrintSize = (typeof PRINT_SIZES)[number]
export type FrameStyle = (typeof FRAME_STYLES)[number]

/** Position of a size within its family, smallest first (A4 and 20×20 are 0). -1 if unknown. */
export function sizeRank(size: string): number {
  for (const family of SIZE_FAMILIES) {
    const i = (family as readonly string[]).indexOf(size)
    if (i >= 0) return i
  }
  return -1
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
