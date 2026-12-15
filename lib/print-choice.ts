import type { PrintVariant } from './types'

export interface ResolvedChoice {
  /** The chosen size and frame without a mount, if this photo is sold that way. */
  plainVariant?: PrintVariant
  /** The same size and frame with a white mount, where one is priced. */
  mountedVariant?: PrintVariant
  /** Whether the choice ends up mounted: asked for, and available for this size and frame. */
  mount: boolean
  /** What would go in the cart. */
  variant?: PrintVariant
  /** What the mount adds to the price, in pence. */
  mountExtra: number
}

/**
 * Turns what the customer picked into the variant that is sold. A mount is only offered
 * where this size + frame has a mounted variant priced; switching to a combination
 * without one (e.g. Unframed) simply drops it.
 */
export function resolveChoice(
  variants: PrintVariant[] | undefined,
  size: PrintVariant['size'],
  frame: PrintVariant['frame'],
  wantsMount: boolean
): ResolvedChoice {
  const plainVariant = variants?.find(v => v.size === size && v.frame === frame && !v.mount)
  const mountedVariant = variants?.find(v => v.size === size && v.frame === frame && v.mount)
  const mount = wantsMount && !!mountedVariant
  return {
    plainVariant,
    mountedVariant,
    mount,
    variant: mount ? mountedVariant : plainVariant,
    mountExtra: plainVariant && mountedVariant ? mountedVariant.price - plainVariant.price : 0,
  }
}
