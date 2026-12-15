import type { PrintVariant } from '@/lib/types'
import { frameColour, frameKind, sizeFamily } from '@/lib/print-options'

// Prodigi specifies a product by a SKU plus per-item attributes (e.g. frame colour).
// All 32 size/frame combinations below were checked against Prodigi's live catalogue on
// 2026-12-14 with `npm run check-prodigi` — re-run it after changing anything here.
// A SKU Prodigi doesn't know is rejected and the order falls back to the manual email.

// Unframed: Hahnemühle Photo Rag 308gsm giclée print.
export const PRODIGI_PRINT_PRODUCT = 'GLOBAL-HPR'
// Framed: classic frame, no mount, perspex glaze. Prodigi only offers this frame with its
// Enhanced Matte Art 200gsm paper — there is no Photo Rag option on this SKU.
export const PRODIGI_FRAME_PRODUCT = 'GLOBAL-CFP'
// Framed with a mount: the same frame and paper with a 2.4mm mount, which Prodigi only
// offers in one colour. The image prints smaller inside it (see lib/mount.ts).
export const PRODIGI_MOUNTED_FRAME_PRODUCT = 'GLOBAL-CFPM'
export const PRODIGI_MOUNT_COLOR = 'Snow white'
// Gallery: the box frame, a deeper moulding (20 mm face, 33 mm off the wall) in the same three
// colours, sizes, paper and mount. Made locally in the UK, EU, US and Australia.
export const PRODIGI_BOX_PRODUCT = 'GLOBAL-BOX'
export const PRODIGI_MOUNTED_BOX_PRODUCT = 'GLOBAL-BOXM'
// Metal frames are Artelo's alone: Prodigi's aluminium frame comes in none of our sizes.

// Our size → Prodigi size code. Prodigi names its 20/30/40/50 cm squares by their inch size.
export const PRODIGI_SIZE: Record<PrintVariant['size'], string> = {
  A4: 'A4',
  A3: 'A3',
  A2: 'A2',
  A1: 'A1',
  '20×20': '8X8',
  '30×30': '12X12',
  '40×40': '16X16',
  '50×50': '20X20',
  // 3:2: Prodigi names these by inches too (8×12″ is 20×30 cm).
  '20×30': '8X12',
  '30×45': '12X18',
  '40×60': '16X24',
  '50×75': '20X30',
  // 4:5 and 3:4, also in inches (16×20″ is 40×50 cm).
  '20×25': '8X10',
  '40×50': '16X20',
  '60×75': '24X30',
  '30×40': '12X16',
  '45×60': '18X24',
  '60×80': '24X32',
}

// A 3:2 or 3:4 print keeps its size when mounted and the frame grows around it, so it uses a
// bigger frame whose mount opening is exactly its shape (from the mounted frames' print areas,
// checked 2026-12-15). Other 3:2, 3:4 and all 4:5 sizes have no such frame: not sold mounted.
export const PRODIGI_MOUNTED_SIZE: Partial<Record<PrintVariant['size'], string>> = {
  '20×30': '12X16', // 30×40 cm frame, 20×30 cm opening
  '40×60': '20X28', // 50×70 cm frame, 40×60 cm opening
  '50×75': 'A1', // 59.4×84.1 cm frame, 49×73 cm opening
  '30×40': '16X20', // 40×50 cm frame, 30×40 cm opening
  '45×60': '22X28', // 56×71 cm frame, 45×60 cm opening
}
// Mounted sizes Prodigi makes in the classic frame but not the box frame.
const NO_MOUNTED_BOX = new Set(['22X28'])

// Our frame colour → Prodigi `color` attribute, for the classic and box frames.
export const PRODIGI_FRAME_COLOR: Partial<Record<string, string>> = {
  Black: 'black',
  White: 'white',
  Natural: 'natural',
}

export interface ProdigiItemSpec {
  sku: string
  attributes: Record<string, string>
}

/**
 * The Prodigi SKU + attributes for a given size+frame(+mount), or null if it is unmapped
 * (an unmapped variant falls back to the manual email flow).
 */
export function prodigiSpecFor(
  size: PrintVariant['size'],
  frame: PrintVariant['frame'],
  mount = false
): ProdigiItemSpec | null {
  const sizeCode = PRODIGI_SIZE[size]
  if (!sizeCode) return null
  if (frame === 'Unframed') {
    // A mount only exists inside a frame.
    return mount ? null : { sku: `${PRODIGI_PRINT_PRODUCT}-${sizeCode}`, attributes: {} }
  }
  const kind = frameKind(frame)
  if (kind === 'metal') return null
  const color = PRODIGI_FRAME_COLOR[frameColour(frame) ?? '']
  if (!color) return null
  const gallery = kind === 'gallery'
  if (mount) {
    // A and square sizes mount in a frame of the same size; the others in their own bigger frame.
    const family = sizeFamily(size)
    const mountedSize = family === 'a' || family === 'square' ? sizeCode : PRODIGI_MOUNTED_SIZE[size]
    if (!mountedSize || (gallery && NO_MOUNTED_BOX.has(mountedSize))) return null
    return {
      sku: `${gallery ? PRODIGI_MOUNTED_BOX_PRODUCT : PRODIGI_MOUNTED_FRAME_PRODUCT}-${mountedSize}`,
      attributes: { color, mountColor: PRODIGI_MOUNT_COLOR },
    }
  }
  return { sku: `${gallery ? PRODIGI_BOX_PRODUCT : PRODIGI_FRAME_PRODUCT}-${sizeCode}`, attributes: { color } }
}
