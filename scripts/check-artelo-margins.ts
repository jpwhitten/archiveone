/**
 * What is left of each sale Artelo makes for us: every variant sold in North America is priced
 * with Artelo's price check (orders/price-check, which creates nothing) for delivery to the US,
 * Canada and Mexico, and set against its retail price.
 *
 * Artelo charges in US dollars, so its costs are turned into pounds at --gbp-per-usd. The
 * default, 0.80, is on the cautious side; pass today's rate for a closer answer.
 *
 * Usage:
 *   npm run check-artelo
 *   npm run check-artelo -- --gbp-per-usd 0.76 --country US
 *
 * Needs ARTELO_API_KEY, and NEXT_PUBLIC_SANITY_PROJECT_ID for a real print file to price with.
 */

import { availableIn } from '../lib/frame-availability'
import { arteloOrderBody } from '../lib/fulfillment/artelo'
import { arteloSpecFor } from '../lib/fulfillment/artelo-catalog'
import type { FulfilmentOrder } from '../lib/fulfillment/types'
import type { PrintVariant } from '../lib/types'
import { RATIO_3_2_SIZES, RATIO_3_4_SIZES, RATIO_4_5_SIZES, SIZES, SQUARE_SIZES, variantsFor } from './pricing-matrix.mjs'
import { gbp, inPool, loadEnv, stripeFee } from './margins'

loadEnv()

const arg = (name: string) => {
  const i = process.argv.indexOf(name)
  return i > -1 ? process.argv[i + 1] : undefined
}
const gbpPerUsd = Number(arg('--gbp-per-usd') ?? 0.8)
const countries = arg('--country') ? [arg('--country')!.toUpperCase()] : ['US', 'CA', 'MX']

const apiKey = process.env.ARTELO_API_KEY
if (!apiKey) {
  console.error('✗ ARTELO_API_KEY is not set')
  process.exit(1)
}

// A real address in each country: Artelo prices shipping and tax from it.
const ADDRESS: Record<string, { street1: string; city: string; state: string; zipcode: string }> = {
  US: { street1: '1842 Larkin St', city: 'San Francisco', state: 'CA', zipcode: '94109' },
  CA: { street1: '200 Front St W', city: 'Toronto', state: 'ON', zipcode: 'M5V 3K2' },
  MX: { street1: 'Av. Paseo de la Reforma 222', city: 'Ciudad de México', state: 'CDMX', zipcode: '06600' },
}

interface Sold { size: PrintVariant['size']; frame: PrintVariant['frame']; mount: boolean; price: number }

async function priceCheck(body: unknown, attempt = 0): Promise<{ status: number; total?: number; text: string }> {
  const res = await fetch('https://www.artelo.com/api/open/orders/price-check', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (res.status === 429 && attempt < 5) {
    await new Promise(r => setTimeout(r, 3000 * (attempt + 1)))
    return priceCheck(body, attempt + 1)
  }
  const text = await res.text()
  try {
    return { status: res.status, total: (JSON.parse(text) as { orderCosts?: { total?: number } }).orderCosts?.total, text }
  } catch {
    return { status: res.status, text }
  }
}

async function main() {
  // Imported here, after loadEnv, because the client reads its settings when it loads.
  const { sanityClient } = await import('../lib/sanity/client')
  const printFileUrl = await sanityClient.fetch<string | null>(`*[_type == "photo" && defined(printFile)][0].printFile.asset->url`)
  if (!printFileUrl) throw new Error('No photo with a print file to price with')

  const offered = ([...SIZES, ...SQUARE_SIZES, ...RATIO_3_2_SIZES, ...RATIO_4_5_SIZES, ...RATIO_3_4_SIZES].flatMap(size => variantsFor(size)) as Sold[]).filter(v =>
    availableIn(v, 'na')
  )
  // Sold in North America but placed by hand, as Artelo has no matching product (a mounted A size).
  const byHand = offered.filter(v => !arteloSpecFor(v.size, v.frame, v.mount))
  const sold = offered.filter(v => arteloSpecFor(v.size, v.frame, v.mount))
  const label = (v: Sold) => `${v.size} · ${v.frame}${v.mount ? ' + mount' : ''}`
  console.log(`\nArtelo price check · ${sold.length} variants · $1 = ${gbp(Math.round(gbpPerUsd * 100))}`)
  if (byHand.length) console.log(`  Not priced: ${byHand.length} variants Artelo has no product for, placed by hand (${[...new Set(byHand.map(v => v.size))].join(', ')} with a mount)`)
  console.log('')
  console.log(`  ${'Country'.padEnd(8)} ${'Quoted'.padStart(6)} ${'Losses'.padStart(6)} ${'Under 20%'.padStart(9)}  Thinnest`)

  const losses: string[] = []
  const thin: string[] = []
  let problems = 0
  for (const country of countries) {
    const address = ADDRESS[country]
    if (!address) throw new Error(`No test address for ${country}`)
    let worst: { v: Sold; left: number } | undefined
    let lost = 0
    let under = 0
    const results = await inPool(sold, 3, v => {
      const order: FulfilmentOrder = {
        sessionId: `cs_test_margincheck_${country}_${v.size}_${v.frame}_${v.mount ? 'm' : ''}`.replace(/[^A-Za-z0-9_]/g, ''),
        region: 'US',
        country,
        currency: 'GBP',
        customerName: 'Margin Check',
        customerEmail: 'check@example.com',
        shippingAddress: '',
        addressLines: [address.street1],
        ...address,
        total: v.price,
        lines: [{ photoId: 'check', photoTitle: 'Margin check', size: v.size, frame: v.frame, mount: v.mount, qty: 1, printFileUrl, orientation: 'Vertical', unitPrice: v.price }],
      }
      return priceCheck(arteloOrderBody(order))
    })
    results.forEach((r, i) => {
      const v = sold[i]
      if (r.status !== 200 || r.total == null) {
        problems++
        losses.push(`  ${country}  ${label(v).padEnd(28)} ⚠ no price (${r.status}: ${r.text.slice(0, 100)})`)
        return
      }
      const left = v.price - Math.round(r.total * gbpPerUsd * 100) - stripeFee(v.price, country)
      if (!worst || left < worst.left) worst = { v, left }
      const row = `  ${country}  ${label(v).padEnd(28)} ${gbp(v.price).padStart(8)} → ${gbp(left)}  ($${r.total.toFixed(2)} to Artelo)`
      if (left <= 0) {
        lost++
        losses.push(row)
      } else if (left < v.price * 0.2) {
        under++
        thin.push(row)
      }
    })
    problems += lost
    console.log(`  ${country.padEnd(8)} ${String(results.length).padStart(6)} ${String(lost).padStart(6)} ${String(under).padStart(9)}  ${worst ? `${gbp(worst.left)} on ${label(worst.v)} (${gbp(worst.v.price)})` : '—'}`)
  }

  console.log(`\n  Left = retail − Artelo's total (print, shipping, tax) in pounds − Stripe's card fee (3.25% + 20p).`)
  if (losses.length) console.log(`\n  Would lose money, or could not be priced:\n${losses.join('\n')}`)
  if (thin.length) console.log(`\n  Under 20% of the price left:\n${thin.join('\n')}`)
  if (problems > 0) {
    console.log(`\n✗ ${problems} problem(s).\n`)
    process.exit(1)
  }
  console.log(`\n✓ All ${sold.length} variants make money in ${countries.join(', ')}.\n`)
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
