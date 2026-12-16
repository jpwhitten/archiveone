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
 *   npm run check-prodigi -- --country all   (every country Prodigi delivers to for us: a summary
 *                                             per country and every variant that would lose money)
 *
 * Needs PRODIGI_API_KEY in .env.local. With PRODIGI_SANDBOX=true it uses the sandbox
 * (and so must be given the sandbox key).
 */

import { prodigiSpecFor } from '../lib/fulfillment/prodigi-catalog'
import { availableIn } from '../lib/frame-availability'
import { regionForCountry } from '../lib/delivery-region'
import { SHIPPING_COUNTRY_CODES } from '../lib/shipping-countries'
import { gbp, inPool, loadEnv, stripeFee } from './margins'
import { prodigiBaseUrl, prodigiIsSandbox, prodigiShippingMethod } from '../lib/fulfillment/prodigi'
import type { PrintVariant } from '../lib/types'
import { RATIO_3_2_SIZES, RATIO_3_4_SIZES, RATIO_4_5_SIZES, SIZES, SQUARE_SIZES, variantsFor } from './pricing-matrix.mjs'

loadEnv()

const countryArg = process.argv.indexOf('--country')
const countryOption = (countryArg > -1 ? process.argv[countryArg + 1] : undefined)?.toUpperCase() ?? 'GB'
// North America is Artelo's (npm run check-artelo).
const countries = countryOption === 'ALL' ? SHIPPING_COUNTRY_CODES.filter(c => regionForCountry(c) === 'world') : [countryOption]
const country = countries[0]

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

async function api<T>(path: string, body?: unknown, attempt = 0): Promise<{ status: number; data: T | null; text: string }> {
  const res = await fetch(`${prodigiBaseUrl()}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'X-API-Key': apiKey!, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (res.status === 429 && attempt < 5) {
    await new Promise(r => setTimeout(r, 2000 * (attempt + 1)))
    return api<T>(path, body, attempt + 1)
  }
  const text = await res.text()
  let data: T | null = null
  try { data = JSON.parse(text) as T } catch { /* non-JSON error body */ }
  return { status: res.status, data, text }
}

const toPence = (c?: Cost) => (c ? Math.round(parseFloat(c.amount) * 100) : NaN)

async function main() {
  const method = prodigiShippingMethod()
  console.log(`\nProdigi ${prodigiIsSandbox() ? 'SANDBOX' : 'LIVE'} · quoting ${method} delivery to ${countries.join(', ')}\n`)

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

  if (countries.length > 1) return allCountries(sold, products, method)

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
      const left = retail - print - ship - tax - stripeFee(retail, country)
      const labs = [...new Set((q.shipments ?? []).map(s => s.fulfillmentLocation?.countryCode).filter(Boolean))].join(', ')
      console.log(`  ${label} ${gbp(retail).padStart(8)} ${gbp(print).padStart(8)} ${gbp(ship).padStart(7)} ${gbp(tax).padStart(7)} ${gbp(left).padStart(8)}  ${labs}`)
      if (left <= 0) issues.push('sells at a loss')
    }
    for (const issue of issues) console.log(`  ${''.padEnd(26)} ⚠ ${issue}`)
    if (issues.length > 0) problems++
  }

  console.log(`\n  "Left" = retail − print − shipping − tax Prodigi charges − Stripe's card fee for ${country}.`)
  if (problems > 0) {
    console.log(`\n✗ ${problems} variant(s) need attention — fix lib/fulfillment/prodigi-catalog.ts (or the prices) before enabling Prodigi.\n`)
    process.exit(1)
  }
  console.log(`\n✓ All ${sold.length} variants exist in Prodigi's catalogue and quote to ${country}.\n`)
}

interface Sold { size: PrintVariant['size']; frame: PrintVariant['frame']; mount: boolean; price: number }

/** What is left of one sale to one country, or why it could not be quoted. */
async function margin(v: Sold, to: string, method: string): Promise<{ left: number } | { error: string }> {
  const spec = prodigiSpecFor(v.size, v.frame, v.mount)
  if (!spec) return { error: 'no mapping' }
  const quote = await api<{ quotes?: Quote[] }>('/quotes', {
    shippingMethod: method,
    destinationCountryCode: to,
    currencyCode: 'GBP',
    items: [{ sku: spec.sku, copies: 1, attributes: spec.attributes, assets: [{ printArea: 'default' }] }],
  })
  const q = quote.data?.quotes?.[0]
  const print = toPence(q?.costSummary?.items)
  const ship = toPence(q?.costSummary?.shipping)
  if (quote.status !== 200 || !q || Number.isNaN(print) || Number.isNaN(ship)) return { error: `no quote (${quote.status}: ${quote.text.slice(0, 100)})` }
  const tax = toPence(q.costSummary?.totalTax) || 0
  return { left: v.price - print - ship - tax - stripeFee(v.price, to) }
}

/** --country all: every variant quoted to every country, summed up per country. */
async function allCountries(sold: Sold[], products: Map<string, Product | null>, method: string) {
  const missing = sold.filter(v => !products.get(prodigiSpecFor(v.size, v.frame, v.mount)?.sku ?? ''))
  const label = (v: Sold) => `${v.size} · ${v.frame}${v.mount ? ' + mount' : ''}`
  console.log(`\n  ${'Country'.padEnd(8)} ${'Quoted'.padStart(6)} ${'Losses'.padStart(6)} ${'Under 20%'.padStart(9)}  Thinnest`)
  const losses: string[] = []
  const thin: string[] = []
  let problems = missing.length
  for (const to of countries) {
    const results = await inPool(sold, 6, v => margin(v, to, method))
    let worst: { v: Sold; left: number } | undefined
    let lost = 0
    let under = 0
    results.forEach((r, i) => {
      const v = sold[i]
      if ('error' in r) { problems++; losses.push(`  ${to}  ${label(v).padEnd(28)} ⚠ ${r.error}`); return }
      if (!worst || r.left < worst.left) worst = { v, left: r.left }
      if (r.left <= 0) { lost++; losses.push(`  ${to}  ${label(v).padEnd(28)} ${gbp(v.price).padStart(8)} → ${gbp(r.left)}`) }
      else if (r.left < v.price * 0.2) { under++; thin.push(`  ${to}  ${label(v).padEnd(28)} ${gbp(v.price).padStart(8)} → ${gbp(r.left)}`) }
    })
    problems += lost
    console.log(`  ${to.padEnd(8)} ${String(results.length).padStart(6)} ${String(lost).padStart(6)} ${String(under).padStart(9)}  ${worst ? `${gbp(worst.left)} on ${label(worst.v)} (${gbp(worst.v.price)})` : '—'}`)
  }
  console.log(`\n  Left = retail − print − shipping − tax Prodigi charges − Stripe's card fee for that country.`)
  if (missing.length) console.log(`\n  Not in Prodigi's catalogue: ${missing.map(label).join(', ')}`)
  if (losses.length) console.log(`\n  Would lose money, or could not be quoted:\n${losses.join('\n')}`)
  if (thin.length) console.log(`\n  Under 20% of the price left:\n${thin.join('\n')}`)
  if (problems > 0) {
    console.log(`\n✗ ${problems} problem(s) across ${countries.length} countries.\n`)
    process.exit(1)
  }
  console.log(`\n✓ All ${sold.length} variants make money in all ${countries.length} countries.\n`)
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
