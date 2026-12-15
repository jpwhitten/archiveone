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
 *   node scripts/setup-print-pricing.mjs --all                (every photo that already has print options)
 *   node scripts/setup-print-pricing.mjs --all --dry
 *
 * --all refreshes the options of photos that already have some — for example to add newly
 * introduced variants such as mounts. It never prices a photo that has none, and it leaves
 * each photo's forSale setting exactly as it was.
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
import { SIZES, FRAMES, SQUARE_SIZES, RATIO_3_2_SIZES, RATIO_4_5_SIZES, RATIO_3_4_SIZES, sizesUpTo, variantsFor } from './pricing-matrix.mjs'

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

const args = process.argv.slice(2)
const dryRun = args.includes('--dry')
const all = args.includes('--all')
const slugArg = args.find(a => !a.startsWith('--'))

if (all ? Boolean(slugArg) : !slugArg) {
  console.error('Usage: node scripts/setup-print-pricing.mjs <photo-slug> [--dry]')
  console.error('       node scripts/setup-print-pricing.mjs --all [--dry]')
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

// The fetch-based client follows the machine's proxy settings; Stripe's default one does not.
const stripe = new Stripe(stripeKey, { httpClient: Stripe.createFetchHttpClient() })
const sanity = createClient({
  projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID,
  dataset: process.env.NEXT_PUBLIC_SANITY_DATASET ?? 'production',
  apiVersion: '2024-01-01',
  token: process.env.SANITY_API_TOKEN,
  useCdn: false,
})

const gbp = pence => `£${(pence / 100).toFixed(2)}`

/** Prices one photo. `markForSale` is off for --all, which must not change what is on sale. */
async function pricePhoto(slug, { markForSale }) {
  // 1. Find the photo in Sanity
  const photo = await sanity.fetch(
    `*[_type == "photo" && slug.current == $slug][0]{ _id, title, maxSize, "slug": slug.current, "aspectRatio": image.asset->metadata.dimensions.aspectRatio }`,
    { slug }
  )
  if (!photo) throw new Error(`No photo found in Sanity with slug "${slug}".`)

  console.log(`\nPhoto: ${photo.title}  (${photo.slug})`)
  console.log(dryRun ? '(dry run — no changes will be made)\n' : '')
  // The photo's shape picks the size family: square, 3:2, 4:5 or 3:4 (either way up), or A-series
  // for the rest.
  const long = photo.aspectRatio == null ? null : Math.max(photo.aspectRatio, 1 / photo.aspectRatio)
  const near = ratio => long != null && Math.abs(long - ratio) <= 0.03
  const format = long == null ? 'A-series' : long <= 1.06 ? 'square' : near(1.5) ? '3:2' : near(1.25) ? '4:5' : near(4 / 3) ? '3:4' : 'A-series'
  // 3:2, 4:5 and 3:4 photos are sold in their own shape (the whole photo) and in A sizes too; their
  // own shape comes first, so it is what the page opens on. The photo's "Largest print size" in
  // the Studio caps each family.
  const OWN = { '3:2': RATIO_3_2_SIZES, '4:5': RATIO_4_5_SIZES, '3:4': RATIO_3_4_SIZES }
  const families = format === 'square' ? [SQUARE_SIZES] : OWN[format] ? [OWN[format], SIZES] : [SIZES]
  const allSizes = families.flat()
  const sizes = families.flatMap(family => sizesUpTo(family, photo.maxSize))
  const label = v => `${v.size} · ${(v.frame + (v.mount ? ' + mount' : '')).padEnd(15)}`
  console.log(`Format: ${format}${OWN[format] ? ' (also A sizes)' : ''}`)
  const skipped = allSizes.filter(s => !sizes.includes(s))
  console.log(skipped.length ? `Largest print size: ${photo.maxSize} — skipping ${skipped.join(', ')}\n` : '')

  if (dryRun) {
    for (const size of sizes) {
      for (const v of variantsFor(size)) {
        console.log(`  ${label(v)} → ${gbp(v.price)}`)
      }
    }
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

  // 4. Write variants into the photo and, for a single photo, mark it for sale
  await sanity.patch(photo._id).set(markForSale ? { variants, forSale: true } : { variants }).commit()

  console.log(
    `\n✓ Wrote ${variants.length} variants to "${photo.title}"${markForSale ? ' and set forSale = true' : ''}.`
  )
}

async function main() {
  if (!all) {
    await pricePhoto(slugArg, { markForSale: true })
    console.log(
      dryRun
        ? '\nRun without --dry to create Stripe prices and update Sanity.'
        : '  It should appear in the shop within ~60s (ISR revalidation).'
    )
    return
  }

  const found = await sanity.fetch(
    `*[_type == "photo" && count(variants) > 0 && defined(slug.current)] | order(title asc){ "slug": slug.current }`
  )
  const slugs = found.map(p => p.slug)
  console.log(`${slugs.length} photo(s) already have print options.`)
  const failed = []
  for (const slug of slugs) {
    try {
      await pricePhoto(slug, { markForSale: false })
    } catch (err) {
      failed.push(slug)
      console.error(`\n✗ ${slug}: ${err.message}`)
    }
  }
  console.log(`\n${dryRun ? 'Previewed' : 'Updated'} ${slugs.length - failed.length} of ${slugs.length} photo(s).`)
  if (dryRun) console.log('Run without --dry to create Stripe prices and update Sanity.')
  if (failed.length > 0) {
    console.error(`Failed: ${failed.join(', ')}`)
    process.exit(1)
  }
}

main().catch(err => {
  console.error('\n✗ Error:', err.message)
  process.exit(1)
})
