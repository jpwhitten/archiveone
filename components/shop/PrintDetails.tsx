import Link from 'next/link'
import { SHIPPING_COUNTRIES } from '@/lib/shipping-countries'

interface Props {
  limitedEdition?: boolean
}

interface Spec {
  label: string
  value: string
}

const SPECS: Spec[] = [
  { label: 'Paper', value: 'Giclée archival matte fine-art paper' },
  { label: 'Printing', value: 'Pigment inks, made to order' },
  { label: 'Frames', value: 'Wood, classic or deep gallery; aluminium for North America' },
  { label: 'Delivery', value: `Free to ${SHIPPING_COUNTRIES.length} countries` },
  { label: 'Returns', value: 'Replaced if damaged or faulty' },
]

export default function PrintDetails({ limitedEdition = false }: Props) {
  const specs = limitedEdition
    ? [...SPECS, { label: 'Certificate', value: 'Signed, numbered certificate' }]
    : SPECS

  return (
    <section className="mt-8 border-t border-ink/10 pt-6">
      <h2 className="text-xs font-mono tracking-widest uppercase text-ink/60 mb-5">
        About this print
      </h2>
      <dl className="space-y-3">
        {specs.map(spec => (
          <div key={spec.label} className="flex gap-4">
            <dt className="w-24 shrink-0 text-xs font-mono tracking-widest uppercase text-ink/60 pt-0.5">
              {spec.label}
            </dt>
            <dd className="text-sm text-ink/70">{spec.value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-5 text-xs text-ink/60 leading-relaxed">
        Each print is made to order by a specialist fine-art lab and inspected before it ships.
        See{' '}
        <Link href="/delivery" className="underline underline-offset-4 hover:opacity-50 transition-opacity">
          delivery
        </Link>{' '}
        and{' '}
        <Link href="/returns" className="underline underline-offset-4 hover:opacity-50 transition-opacity">
          returns
        </Link>
        .
      </p>
    </section>
  )
}
