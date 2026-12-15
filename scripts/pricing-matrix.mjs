// Retail prices (what the customer pays) in GBP pence, INCLUDING a shipping buffer
// (we sell with free shipping). 3500 = £35.00. Edit to taste — each price must clear:
// provider base cost + shipping + Stripe fee (~1.5% + 25p) + your margin.
// `npm run check-prodigi` shows Prodigi's cost next to each of these.

// Classic frames are priced in the tables below. Gallery frames (deeper; real glass in North
// America) and metal frames (North America only) cost the classic price plus PREMIUM.
export const CLASSIC_FRAMES = ['Unframed', 'Black', 'White', 'Natural']
export const GALLERY_FRAMES = ['Gallery Black', 'Gallery White', 'Gallery Natural']
export const METAL_FRAMES = ['Metal Black', 'Metal White', 'Metal Silver', 'Metal Gold']
export const FRAMES = [...CLASSIC_FRAMES, ...GALLERY_FRAMES, ...METAL_FRAMES]

export const SIZES = ['A4', 'A3', 'A2', 'A1']
export const PRICING = {
  A4: { Unframed: 3500, Black: 6500, White: 6500, Natural: 7000 },
  A3: { Unframed: 5500, Black: 9000, White: 9000, Natural: 9500 },
  A2: { Unframed: 8000, Black: 13000, White: 13000, Natural: 14000 },
  A1: { Unframed: 12000, Black: 18500, White: 18500, Natural: 20000 },
}

// Square photos sell these instead of A-series.
export const SQUARE_SIZES = ['20×20', '30×30', '40×40', '50×50']
export const SQUARE_PRICING = {
  '20×20': { Unframed: 4500, Black: 9000, White: 9000, Natural: 9500 },
  '30×30': { Unframed: 5500, Black: 10500, White: 10500, Natural: 11000 },
  '40×40': { Unframed: 7500, Black: 14500, White: 14500, Natural: 15000 },
  '50×50': { Unframed: 9500, Black: 18000, White: 18000, Natural: 18500 },
}

// Photos shot 3:2 (most camera frames) sell these instead, so nothing is cropped. Each is
// priced as the A size it replaces; Prodigi's and Artelo's costs are within a few pounds.
export const RATIO_3_2_SIZES = ['20×30', '30×45', '40×60', '50×75']
export const RATIO_3_2_PRICING = {
  '20×30': { Unframed: 3500, Black: 6500, White: 6500, Natural: 7000 },
  '30×45': { Unframed: 5500, Black: 9000, White: 9000, Natural: 9500 },
  '40×60': { Unframed: 8000, Black: 13000, White: 13000, Natural: 14000 },
  '50×75': { Unframed: 12000, Black: 18500, White: 18500, Natural: 20000 },
}

// Extra charged for a white mount on a framed print, by size (GBP pence). Prodigi's own extra
// cost is £0 at A4/A3 rising to £10 at A1 (before VAT). Unframed prints have no mount option.
export const MOUNT_SURCHARGE = {
  A4: 1000,
  A3: 1000,
  A2: 1500,
  A1: 2000,
  '20×20': 1000,
  '30×30': 1000,
  '40×40': 1500,
  '50×50': 1500,
  // A mounted 3:2 print goes in a bigger frame (30×40, 50×70 and A1 at Prodigi), which costs
  // £8–26 more than the same print unmounted. 30×45 has no 3:2 mount, so no mounted variant.
  '20×30': 1500,
  '40×60': 3000,
  '50×75': 3000,
}

// What a gallery or metal frame adds to the classic frame's price, by size. Prodigi's box frame
// costs what its classic frame does; Artelo's premium oak $6–13 more than its standard oak, and
// its metal the same as standard oak.
export const PREMIUM_SURCHARGE = {
  A4: 1500, '20×20': 1500, '20×30': 1500,
  A3: 2000, '30×30': 2000, '30×45': 2000,
  A2: 3000, '40×40': 3000, '40×60': 3000,
  A1: 4000, '50×50': 4000, '50×75': 4000,
}

// Artelo makes metal frames in these of our sizes (none in A sizes or 20×30), and with a mat
// only at 50×75 among sizes we also sell unmounted in metal. Must match
// lib/fulfillment/artelo-catalog.ts; a test checks.
export const METAL_SIZES = ['30×45', '40×60', '50×75', '20×20', '30×30', '40×40', '50×50']
export const METAL_MOUNT_SIZES = ['50×75']

/** Every variant sold at a size: each frame, and each framed option again with a mount. */
export function variantsFor(size) {
  const base = PRICING[size] ?? SQUARE_PRICING[size] ?? RATIO_3_2_PRICING[size]
  const out = []
  for (const frame of FRAMES) {
    const metal = METAL_FRAMES.includes(frame)
    if (metal && !METAL_SIZES.includes(size)) continue
    const classic = frame.replace(/^(Gallery|Metal) /, '')
    // Silver and gold metal are priced as black.
    const price = CLASSIC_FRAMES.includes(frame) ? base[frame] : (base[classic] ?? base.Black) + PREMIUM_SURCHARGE[size]
    out.push({ size, frame, mount: false, price })
    const mountable = frame !== 'Unframed' && MOUNT_SURCHARGE[size] != null && (!metal || METAL_MOUNT_SIZES.includes(size))
    if (mountable) out.push({ size, frame, mount: true, price: price + MOUNT_SURCHARGE[size] })
  }
  return out
}

/**
 * The sizes from `sizes` (smallest first) that are no larger than `maxSize`.
 * No limit, or one this script does not know, means all of them. The limit is compared by
 * position, so "A2" on a square photo allows up to 40×40 — the same rule the site applies
 * (lib/print-options.ts); a test checks the two agree.
 */
export function sizesUpTo(sizes, maxSize) {
  if (!maxSize) return sizes
  const rank = Math.max(SIZES.indexOf(maxSize), SQUARE_SIZES.indexOf(maxSize), RATIO_3_2_SIZES.indexOf(maxSize))
  return rank < 0 ? sizes : sizes.slice(0, rank + 1)
}
