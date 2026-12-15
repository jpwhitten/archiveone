/**
 * Check our Prodigi catalogue against a real Prodigi account, and show what each print costs.
 *
 * For every size/frame we sell this:
 *   1. looks the SKU up in Prodigi's catalogue (does it exist? is our frame colour offered?
 *      does it need an option we don't send?), and
 *   2. asks Prodigi for a quote to one country, and prints it next to our retail price.
 *
 * Read-only: it never creates an order. Run it before setting PRODIGI_ENABLED=true, and
 * again whenever lib/fulfillment/prodigi-catalog.ts or the retail prices change.
 *
 * Usage:
 *   npm run check-prodigi                 (quotes delivery to GB)
 *   npm run check-prodigi -- --country AU
 *
 * Needs PRODIGI_API_KEY in .env.local. With PRODIGI_SANDBOX=true it uses the sandbox
 * (and so must be given the sandbox key).
 */

import { readFileSync } from 'node:fs'
import { prodigiSpecFor } from '../lib/fulfillment/prodigi-catalog'
import { availableIn } from '../lib/frame-availability'
import { prodigiBaseUrl, prodigiIsSandbox, prodigiShippingMethod } from '../lib/fulfillment/prodigi'
import type { PrintVariant } from '../lib/types'
import { RATIO_3_2_SIZES, RATIO_3_4_SIZES, RATIO_4_5_SIZES, SIZES, SQUARE_SIZES, variantsFor } from './pricing-matrix.mjs'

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

const countryArg = process.argv.indexOf('--country')
const country = (countryArg > -1 ? process.argv[countryArg + 1] : undefined)?.toUpperCase() ?? 'GB'

const apiKey = process.env.PRODIGI_API_KEY
if (!apiKey) {
  console.error('✗ PRODIGI_API_KEY is not set in .env.local')
  process.exit(1)
}

interface Product {
  description?: string
  attributes?: Record<string, string[]>
  variants?: { shipsTo?: string[] }[]
}
interface Cost { amount: string; currency: string }
interface Quote {
  costSummary?: { items?: Cost; shipping?: Cost; totalTax?: Cost }
  shipments?: { fulfillmentLocation?: { countryCode?: string } }[]
}

async function api<T>(path: string, body?: unknown): Promise<{ status: number; data: T | null; text: string }> {
  const res = await fetch(`${prodigiBaseUrl()}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'X-API-Key': apiKey!, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  let data: T | null = null
  try { data = JSON.parse(text) as T } catch { /* non-JSON error body */ }
  return { status: res.status, data, text }
}

const gbp = (pence: number) => `£${(pence / 100).toFixed(2)}`
const toPence = (c?: Cost) => (c ? Math.round(parseFloat(c.amount) * 100) : NaN)

async function main() {
  const method = prodigiShippingMethod()
  console.log(`\nProdigi ${prodigiIsSandbox() ? 'SANDBOX' : 'LIVE'} · quoting ${method} delivery to ${country}\n`)

  interface Sold { size: PrintVariant['size']; frame: PrintVariant['frame']; mount: boolean; price: number }
  // Only what Prodigi makes: metal frames are Artelo's, for North America.
  const sold = ([...SIZES, ...SQUARE_SIZES, ...RATIO_3_2_SIZES, ...RATIO_4_5_SIZES, ...RATIO_3_4_SIZES].flatMap(size => variantsFor(size)) as Sold[]).filter(v =>
    availableIn(v, 'world')
  )

  // 1. Catalogue: one lookup per distinct SKU.
  const products = new Map<string, Product | null>()
  for (const v of sold) {
    const sku = prodigiSpecFor(v.size, v.frame, v.mount)?.sku
    if (!sku || products.has(sku)) continue
    const { status, data, text } = await api<{ product?: Product }>(`/products/${encodeURIComponent(sku)}`)
    if (status === 401 || status === 403) {
      console.error(`✗ Prodigi rejected the API key (${status}). Sandbox and live keys are different —`)
      console.error(`  PRODIGI_SANDBOX is ${prodigiIsSandbox() ? 'true, so this needs the sandbox key' : 'not true, so this needs the live key'}.`)
      process.exit(1)
    }
    products.set(sku, status === 200 ? data?.product ?? null : null)
    if (status === 200 && data?.product) console.log(`  ✓ ${sku.padEnd(18)} ${data.product.description ?? ''}`)
    else console.log(`  ✗ ${sku.padEnd(18)} not in Prodigi's catalogue (${status}${status === 404 ? '' : `: ${text.slice(0, 120)}`})`)
  }

  // 2. Each variant: attribute check + quote.
  console.log(`\n  ${'Variant'.padEnd(26)} ${'Retail'.padStart(8)} ${'Print'.padStart(8)} ${'Ship'.padStart(7)} ${'Tax'.padStart(7)} ${'Left'.padStart(8)}  Made in`)
  let problems = 0
  for (const v of sold) {
    const { size, frame } = v
    const label = `${size} · ${frame}${v.mount ? ' + mount' : ''}`.padEnd(26)
    const spec = prodigiSpecFor(size, frame, v.mount)
    const product = spec ? products.get(spec.sku) : null
    if (!spec || !product) {
      problems++
      console.log(`  ${label} ✗ ${spec ? `${spec.sku} not found` : 'no mapping'}`)
      continue
    }

    const issues: string[] = []
    const offered = product.attributes ?? {}
    for (const [name, value] of Object.entries(spec.attributes)) {
      if (!offered[name]) issues.push(`Prodigi has no "${name}" option on ${spec.sku}`)
      else if (!offered[name].includes(value)) issues.push(`${name} "${value}" not offered (choices: ${offered[name].join(', ')})`)
    }
    for (const [name, values] of Object.entries(offered)) {
      if (!(name in spec.attributes) && values.length > 1) issues.push(`we don't set "${name}" (choices: ${values.join(', ')})`)
    }
    const shipsTo = (product.variants ?? []).flatMap(v => v.shipsTo ?? [])
    if (shipsTo.length > 0 && !shipsTo.includes(country)) issues.push(`does not ship to ${country}`)

    const quote = await api<{ quotes?: Quote[] }>('/quotes', {
      shippingMethod: method,
      destinationCountryCode: country,
      currencyCode: 'GBP',
      items: [{ sku: spec.sku, copies: 1, attributes: spec.attributes, assets: [{ printArea: 'default' }] }],
    })
    const q = quote.data?.quotes?.[0]
    const print = toPence(q?.costSummary?.items)
    const ship = toPence(q?.costSummary?.shipping)
    const tax = toPence(q?.costSummary?.totalTax) || 0 // VAT/sales tax Prodigi adds on top
    const retail = v.price
    if (quote.status !== 200 || !q || Number.isNaN(print) || Number.isNaN(ship)) {
      issues.push(`no quote (${quote.status}: ${quote.text.slice(0, 120)})`)
      console.log(`  ${label} ${gbp(retail).padStart(8)}`)
    } else {
      const stripeFee = Math.round(retail * 0.015) + 25
      const left = retail - print - ship - tax - stripeFee
      const labs = [...new Set((q.shipments ?? []).map(s => s.fulfillmentLocation?.countryCode).filter(Boolean))].join(', ')
      console.log(`  ${label} ${gbp(retail).padStart(8)} ${gbp(print).padStart(8)} ${gbp(ship).padStart(7)} ${gbp(tax).padStart(7)} ${gbp(left).padStart(8)}  ${labs}`)
      if (left <= 0) issues.push('sells at a loss')
    }
    for (const issue of issues) console.log(`  ${''.padEnd(26)} ⚠ ${issue}`)
    if (issues.length > 0) problems++
  }

  console.log(`\n  "Left" = retail − print − shipping − tax Prodigi charges − Stripe fee (~1.5% + 25p).`)
  if (problems > 0) {
    console.log(`\n✗ ${problems} variant(s) need attention — fix lib/fulfillment/prodigi-catalog.ts (or the prices) before enabling Prodigi.\n`)
    process.exit(1)
  }
  console.log(`\n✓ All ${sold.length} variants exist in Prodigi's catalogue and quote to ${country}.\n`)
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
