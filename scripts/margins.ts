// Shared by the check scripts (check-prodigi, check-artelo): settings, Stripe fees, a request pool.

import { readFileSync } from 'node:fs'

/** Reads .env.local into process.env (these scripts run outside Next.js). Real env vars win. */
export function loadEnv() {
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

/** EEA countries we deliver to. Stripe charges a UK account more for their cards than for UK ones. */
const EEA = new Set(['AT', 'BE', 'DK', 'FI', 'FR', 'DE', 'IE', 'IT', 'NL', 'NO', 'PL', 'PT', 'ES', 'SE'])

/**
 * Stripe's fee on a card payment to a UK account, in pence, taking the card to come from the
 * delivery country: 1.5% for UK cards, 2.5% for EEA cards, 3.25% for any other, plus 20p.
 * Approximate: Stripe's published standard rates, which can change.
 */
export function stripeFee(pence: number, country: string): number {
  const rate = country === 'GB' ? 0.015 : EEA.has(country) ? 0.025 : 0.0325
  return Math.round(pence * rate) + 20
}

/** Runs fn over items, at most `limit` at a time, keeping their order. */
export async function inPool<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length)
  let next = 0
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++
        out[i] = await fn(items[i])
      }
    })
  )
  return out
}

export const gbp = (pence: number) => `${pence < 0 ? '-' : ''}£${(Math.abs(pence) / 100).toFixed(2)}`
