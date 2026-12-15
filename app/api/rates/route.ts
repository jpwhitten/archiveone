import { parseRates } from '@/lib/currency'

// What a pound is worth in each currency we show estimates in. European Central Bank rates
// via Frankfurter (free, no key), which change once a working day. Cached for six hours, so
// the browser's request never waits on Frankfurter. If it can't be reached, prices simply
// show in pounds alone until the next refresh.
export const revalidate = 21600

const SOURCE = 'https://api.frankfurter.dev/v1/latest?base=GBP'

export async function GET() {
  let rates = null
  try {
    const res = await fetch(SOURCE, { signal: AbortSignal.timeout(5000) })
    if (res.ok) rates = parseRates(await res.json())
    else console.error(`Exchange rates: Frankfurter answered ${res.status}`)
  } catch (err) {
    console.error('Exchange rates could not be fetched:', err)
  }
  return Response.json(rates ?? { date: null, rates: {} }, {
    headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=21600, stale-while-revalidate=86400' },
  })
}
