/**
 * Set up print pricing for a photo.
 *
 * For one photo, this creates a Stripe product + a price for every size/frame
 * variant (framed sizes twice: without and with a mount), then writes those variants into the Sanity photo and flips `forSale`
 * on — so the photo becomes purchasable in one command.
 *
 * Usage:
 *   node scripts/setup-print-pricing.mjs <photo-slug>
 *   node scripts/setup-print-pricing.mjs <photo-slug> --dry   (preview only, no changes)
 *
 * Safety:
 *   - Refuses to run unless STRIPE_SECRET_KEY is a TEST key (sk_test_...).
 *   - Idempotent: re-running reuses existing Stripe prices (by lookup key) and
 *     replaces the photo's variants cleanly, so it's safe to run again.
 *
 * Retail prices live in ./pricing-matrix.mjs.
 */

import Stripe from 'stripe'
import { createClient } from '@sanity/client'
import { readFileSync } from 'node:fs'
import { SIZES, FRAMES, SQUARE_SIZES, sizesUpTo, variantsFor } from './pricing-matrix.mjs'

// ---- Load .env.local (this is a standalone script, not run by Next.js) ----
function loadEnv() {
  try {
    const content = readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
    for (const line of content.split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
      if (m && process.env[m[1]] === undefined) {
        process.env[m[1]] = m[2].replace(/^["']|["']$/g, '').trim()
      }
    }
  } catch {
    /* no .env.local — rely on real environment */
  }
}
loadEnv()

const slug = process.argv[2]
const dryRun = process.argv.includes('--dry')

if (!slug || slug.startsWith('--')) {
  console.error('Usage: node scripts/setup-print-pricing.mjs <photo-slug> [--dry]')
  process.exit(1)
}

const stripeKey = process.env.STRIPE_SECRET_KEY
if (!stripeKey) {
  console.error('✗ STRIPE_SECRET_KEY is not set in .env.local')
  process.exit(1)
}
if (!stripeKey.startsWith('sk_test_')) {
  console.error('✗ Refusing to run: STRIPE_SECRET_KEY is not a TEST key (must start with sk_test_).')
  console.error('  This is a safety guard so the script never touches live/real money.')
  process.exit(1)
}

const stripe = new Stripe(stripeKey)
const sanity = createClient({
  projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID,
  dataset: process.env.NEXT_PUBLIC_SANITY_DATASET ?? 'production',
  apiVersion: '2024-01-01',
  token: process.env.SANITY_API_TOKEN,
  useCdn: false,
})

const gbp = pence => `£${(pence / 100).toFixed(2)}`

async function main() {
  // 1. Find the photo in Sanity
  const photo = await sanity.fetch(
    `*[_type == "photo" && slug.current == $slug][0]{ _id, title, maxSize, "slug": slug.current, "aspectRatio": image.asset->metadata.dimensions.aspectRatio }`,
    { slug }
  )
  if (!photo) {
    console.error(`✗ No photo found in Sanity with slug "${slug}".`)
    process.exit(1)
  }

  console.log(`\nPhoto: ${photo.title}  (${photo.slug})`)
  console.log(dryRun ? '(dry run — no changes will be made)\n' : '')
  const isSquare = photo.aspectRatio != null && Math.abs(photo.aspectRatio - 1) <= 0.06
  // The photo's "Largest print size" in the Studio caps which sizes are priced.
  const allSizes = isSquare ? SQUARE_SIZES : SIZES
  const sizes = sizesUpTo(allSizes, photo.maxSize)
  const label = v => `${v.size} · ${(v.frame + (v.mount ? ' + mount' : '')).padEnd(15)}`
  console.log(`Format: ${isSquare ? 'square' : 'A-series'}`)
  console.log(
    sizes.length < allSizes.length
      ? `Largest print size: ${photo.maxSize} — skipping ${allSizes.slice(sizes.length).join(', ')}\n`
      : ''
  )

  if (dryRun) {
    for (const size of sizes) {
      for (const v of variantsFor(size)) {
        console.log(`  ${label(v)} → ${gbp(v.price)}`)
      }
    }
    console.log('\nRun without --dry to create Stripe prices and update Sanity.')
    return
  }

  // 2. Find or create the Stripe product for this photo.
  // Prefer deriving the product from an existing price (reliable + immediate);
  // fall back to product search; otherwise create one.
  let product
  const firstKey = `${slug}-${SIZES[0]}-${FRAMES[0]}`.toLowerCase().replace(/[^a-z0-9-]/g, '')
  const seedPrice = await stripe.prices.list({ lookup_keys: [firstKey], limit: 1 })
  if (seedPrice.data[0]) {
    product = await stripe.products.retrieve(seedPrice.data[0].product)
  } else {
    const found = await stripe.products.search({ query: `metadata['photoSlug']:'${slug}'` })
    product = found.data[0]
  }
  if (!product) {
    product = await stripe.products.create({
      name: photo.title,
      metadata: { photoSlug: slug },
    })
    console.log(`  created Stripe product ${product.id}`)
  } else {
    console.log(`  reusing Stripe product ${product.id}`)
  }

  // 3. Create/reuse a price per variant
  const variants = []
  for (const size of sizes) {
    for (const v of variantsFor(size)) {
      const { frame, mount } = v
      const amount = v.price
      // Unmounted keys are unchanged from before mounts existed, so existing prices are reused.
      const lookupKey = `${slug}-${size}-${frame}${mount ? '-mount' : ''}`.toLowerCase().replace(/[^a-z0-9-]/g, '')
      const metadata = { size, frame, ...(mount ? { mount: 'true' } : {}) }

      const existing = await stripe.prices.list({ lookup_keys: [lookupKey], limit: 1 })
      let price = existing.data[0]

      if (price && price.unit_amount !== amount) {
        // price changed — create a new one and move the lookup key over
        price = await stripe.prices.create({
          product: product.id,
          currency: 'gbp',
          unit_amount: amount,
          lookup_key: lookupKey,
          transfer_lookup_key: true,
          metadata,
        })
      } else if (!price) {
        price = await stripe.prices.create({
          product: product.id,
          currency: 'gbp',
          unit_amount: amount,
          lookup_key: lookupKey,
          metadata,
        })
      }

      variants.push({
        _key: lookupKey,
        size,
        frame,
        ...(mount ? { mount: true } : {}),
        price: amount,
        stripePriceId: price.id,
      })
      console.log(`  ${label(v)} ${gbp(amount).padStart(8)}  ${price.id}`)
    }
  }

  // 4. Write variants into the photo and mark it for sale
  await sanity.patch(photo._id).set({ variants, forSale: true }).commit()

  console.log(`\n✓ Wrote ${variants.length} variants to "${photo.title}" and set forSale = true.`)
  console.log('  It should appear in the shop within ~60s (ISR revalidation).')
}

main().catch(err => {
  console.error('\n✗ Error:', err.message)
  process.exit(1)
})
