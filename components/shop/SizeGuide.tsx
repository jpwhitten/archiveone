'use client'

import { useState } from 'react'
import type { SizeFamily } from '@/lib/print-options'

// Visual size comparison. Nested, bottom-left aligned rectangles drawn to a
// fixed real-world scale, with a human silhouette (~170cm) for reference.

interface SizeRow {
  name: string
  w: number // mm
  h: number // mm
  cm: string
}

const A_SIZES: SizeRow[] = [
  { name: 'A1', w: 594, h: 841, cm: '59.4 × 84.1 cm' },
  { name: 'A2', w: 420, h: 594, cm: '42.0 × 59.4 cm' },
  { name: 'A3', w: 297, h: 420, cm: '29.7 × 42.0 cm' },
  { name: 'A4', w: 210, h: 297, cm: '21.0 × 29.7 cm' },
]

const SQUARE_SIZES: SizeRow[] = [
  { name: '50×50', w: 500, h: 500, cm: '50 × 50 cm' },
  { name: '40×40', w: 400, h: 400, cm: '40 × 40 cm' },
  { name: '30×30', w: 300, h: 300, cm: '30 × 30 cm' },
  { name: '20×20', w: 200, h: 200, cm: '20 × 20 cm' },
]

const RATIO_3_2_SIZES: SizeRow[] = [
  { name: '50×75', w: 500, h: 750, cm: '50 × 75 cm' },
  { name: '40×60', w: 400, h: 600, cm: '40 × 60 cm' },
  { name: '30×45', w: 300, h: 450, cm: '30 × 45 cm' },
  { name: '20×30', w: 200, h: 300, cm: '20 × 30 cm' },
]

const RATIO_4_5_SIZES: SizeRow[] = [
  { name: '60×75', w: 600, h: 750, cm: '60 × 75 cm' },
  { name: '40×50', w: 400, h: 500, cm: '40 × 50 cm' },
  { name: '20×25', w: 200, h: 250, cm: '20 × 25 cm' },
]

const RATIO_3_4_SIZES: SizeRow[] = [
  { name: '60×80', w: 600, h: 800, cm: '60 × 80 cm' },
  { name: '45×60', w: 450, h: 600, cm: '45 × 60 cm' },
  { name: '30×40', w: 300, h: 400, cm: '30 × 40 cm' },
]

const FAMILIES: Record<SizeFamily, SizeRow[]> = {
  a: A_SIZES,
  square: SQUARE_SIZES,
  '3:2': RATIO_3_2_SIZES,
  '4:5': RATIO_4_5_SIZES,
  '3:4': RATIO_3_4_SIZES,
}

const HUMAN_CM = 170
const PX_PER_MM = 280 / 841 // fixed: A1's 841mm height = 280px
const humanH = HUMAN_CM * 10 * PX_PER_MM

const FAMILY_NAME: Record<SizeFamily, string> = { a: 'A sizes', square: 'Square', '3:2': '3:2', '4:5': '4:5', '3:4': '3:4' }

interface Props {
  /** The families the photo is sold in; the first is drawn first. */
  families?: SizeFamily[]
  /** Sizes this photo is sold in. Others are left out of the guide. Omit to show them all. */
  available?: string[]
}

export default function SizeGuide({ families = ['a'], available }: Props) {
  // Two nested sets of near-equal sizes (A2 and 40×60) would print over each other, so a
  // photo sold in more than one family shows one at a time.
  const [shown, setShown] = useState(families[0])
  const familyName = families.includes(shown) ? shown : families[0]
  const family = FAMILIES[familyName]
  const offered = available ? family.filter(s => available.includes(s.name)) : family
  const sizes = offered.length > 0 ? offered : family
  const boxW = sizes[0].w * PX_PER_MM
  const boxH = sizes[0].h * PX_PER_MM

  return (
    <div className="bg-mist p-6">
      {families.length > 1 && (
        <div className="flex gap-4 mb-6 text-xs font-mono" role="group" aria-label="Size family">
          {families.map(f => (
            <button
              key={f}
              type="button"
              onClick={() => setShown(f)}
              aria-pressed={f === familyName}
              className={`pb-1 border-b transition-colors ${f === familyName ? 'border-ink text-ink' : 'border-transparent text-ink/60 hover:text-ink'}`}
            >
              {FAMILY_NAME[f]}
            </button>
          ))}
        </div>
      )}
      <div className="flex items-end justify-center gap-8" style={{ height: humanH + 24 }}>
        {/* Human silhouette for scale */}
        <div className="flex flex-col items-center justify-end h-full">
          <div className="w-6 bg-ink/15 rounded-t-full" style={{ height: humanH }} aria-hidden />
          <span className="mt-2 text-[10px] font-mono text-ink/60">1.7m</span>
        </div>

        {/* Nested print sizes */}
        <div className="relative self-end" style={{ width: boxW, height: boxH }}>
          {sizes.map((s, i) => (
            <div
              key={s.name}
              className="absolute bottom-0 left-0 border border-ink/40 flex items-start justify-center"
              style={{
                width: s.w * PX_PER_MM,
                height: s.h * PX_PER_MM,
                background: `rgba(10,10,10,${0.03 + i * 0.03})`,
              }}
            >
              <span className="mt-1 text-[10px] font-mono text-ink/60">{s.name}</span>
            </div>
          ))}
        </div>
      </div>

      <table className="w-full mt-6 text-xs font-mono text-ink/60">
        <tbody>
          {sizes.slice().reverse().map(s => (
            <tr key={s.name} className="border-t border-ink/10">
              <td className="py-2 text-ink/80">{s.name}</td>
              <td className="py-2 text-right">{s.cm}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
