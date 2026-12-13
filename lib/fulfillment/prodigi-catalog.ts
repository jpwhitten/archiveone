import type { PrintVariant } from '@/lib/types'

// Prodigi specifies a product by a SKU plus per-item attributes (e.g. frame colour).
// We sell giclée prints on Hahnemühle Photo Rag, unframed or in a classic frame.
//
// ⚠ These SKUs follow Prodigi's `GLOBAL-<product>-<size>` naming but have NOT yet been
// checked against a live account. Run `npm run check-prodigi` (needs PRODIGI_API_KEY)
// before setting PRODIGI_ENABLED=true — it looks every SKU up in Prodigi's catalogue and
// quotes it. A wrong SKU is rejected by Prodigi and the order falls back to the manual email.

// Unframed: Hahnemühle Photo Rag fine-art print.
export const PRODIGI_PRINT_PRODUCT = 'GLOBAL-HPR'
// Framed: classic frame, no mount.
export const PRODIGI_FRAME_PRODUCT = 'GLOBAL-CFP'

// Our size → Prodigi size code. Squares use the nearest inch size (as with Artelo).
export const PRODIGI_SIZE: Record<PrintVariant['size'], string> = {
  A4: 'A4',
  A3: 'A3',
  A2: 'A2',
  A1: 'A1',
  '20×20': '8X8',
  '30×30': '12X12',
  '40×40': '16X16',
  '50×50': '20X20',
}

// Our frame label → Prodigi `color` attribute. Unframed has no frame product.
export const PRODIGI_FRAME_COLOR: Record<Exclude<PrintVariant['frame'], 'Unframed'>, string> = {
  Black: 'black',
  White: 'white',
  Natural: 'natural',
}

export interface ProdigiItemSpec {
  sku: string
  attributes: Record<string, string>
}

/**
 * The Prodigi SKU + attributes for a given size+frame, or null if either is unmapped
 * (an unmapped variant falls back to the manual email flow).
 */
export function prodigiSpecFor(
  size: PrintVariant['size'],
  frame: PrintVariant['frame']
): ProdigiItemSpec | null {
  const sizeCode = PRODIGI_SIZE[size]
  if (!sizeCode) return null
  if (frame === 'Unframed') {
    return { sku: `${PRODIGI_PRINT_PRODUCT}-${sizeCode}`, attributes: {} }
  }
  const color = PRODIGI_FRAME_COLOR[frame]
  if (!color) return null
  return { sku: `${PRODIGI_FRAME_PRODUCT}-${sizeCode}`, attributes: { color } }
}
