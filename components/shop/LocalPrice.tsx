'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { approxPrice, currencyForCountry, VISITOR_COUNTRY_COOKIE, type Rates } from '@/lib/currency'

// The visitor's own currency, from the cookie the proxy sets. Pages render without it on the
// server (they are the same for everyone), and the estimate appears once the page is live.
function readCurrency(): string | null {
  const match = document.cookie.match(new RegExp(`(?:^|; )${VISITOR_COUNTRY_COOKIE}=([^;]*)`))
  return currencyForCountry(match?.[1])
}
const noSubscribe = () => () => {}

export function useVisitorCurrency(): string | null {
  return useSyncExternalStore(noSubscribe, readCurrency, () => null)
}

// One request per page load, shared by every price on the page.
let ratesRequest: Promise<Rates | null> | undefined
function loadRates(): Promise<Rates | null> {
  ratesRequest ??= fetch('/api/rates')
    .then(res => (res.ok ? res.json() : null))
    .then((data: Rates | null) => (data?.date ? data : null))
    .catch(() => null)
  return ratesRequest
}

function useRates(wanted: boolean): Rates | null {
  const [rates, setRates] = useState<Rates | null>(null)
  useEffect(() => {
    if (!wanted) return
    let current = true
    loadRates().then(r => { if (current) setRates(r) })
    return () => { current = false }
  }, [wanted])
  return rates
}

interface Props {
  /** Pence. */
  pence: number
  className?: string
  /** Adds "· charged in GBP", for the places a visitor decides to pay. */
  explain?: boolean
}

/** "≈ $121" beside a price in pounds, for visitors from elsewhere. Nothing for UK visitors. */
export default function LocalPrice({ pence, className, explain = false }: Props) {
  const currency = useVisitorCurrency()
  const rates = useRates(currency != null)
  const text = currency ? approxPrice(pence, currency, rates) : null
  if (!text) return null
  return (
    <span
      className={className}
      title={`An estimate at today’s exchange rate (${rates?.date}). You pay in pounds; your card provider sets the final amount.`}
    >
      {text}
      {explain && <span className="text-ink/60"> · charged in GBP</span>}
    </span>
  )
}
