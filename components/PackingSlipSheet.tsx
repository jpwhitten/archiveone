import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { PackingSlip } from '@/lib/packing-slip'
import { CONTACT_EMAIL, SITE_DOMAIN } from '@/lib/site'

// The packing slip as drawn by next/og (Satori): flexbox only, and every element with more
// than one child needs display: flex. A4 at 300 dpi, printed by Prodigi in black and white, so
// everything is black or a mid grey that a laser prints cleanly. Set in Inter, as the site is,
// with IBM Plex Mono for the small labels the site sets in monospace.

export const SLIP_WIDTH = 2480
export const SLIP_HEIGHT = 3508
const MM = SLIP_WIDTH / 210
const INK = '#000'
const GREY = '#5a5a5a'
const RULE = '#9a9a9a'
const SANS = 'Inter'
const MONO = 'Plex Mono'

/** The fonts the slip is set in, for ImageResponse's `fonts` (files in assets/fonts). */
export async function packingSlipFonts() {
  const font = (file: string) => readFile(join(process.cwd(), 'assets/fonts', file))
  const [light, regular, medium, mono] = await Promise.all([
    font('Inter-300.ttf'),
    font('Inter-400.ttf'),
    font('Inter-500.ttf'),
    font('IBMPlexMono-400.ttf'),
  ])
  return [
    { name: SANS, data: light, weight: 300 as const, style: 'normal' as const },
    { name: SANS, data: regular, weight: 400 as const, style: 'normal' as const },
    { name: SANS, data: medium, weight: 500 as const, style: 'normal' as const },
    { name: MONO, data: mono, weight: 400 as const, style: 'normal' as const },
  ]
}

const label = {
  fontFamily: MONO,
  fontSize: 2.9 * MM,
  letterSpacing: 0.55 * MM,
  textTransform: 'uppercase' as const,
  color: GREY,
}

const CARE = {
  light: 'Keep it out of strong direct sunlight, and away from damp rooms and radiators.',
  acrylic: 'The front is acrylic, not glass. Dust it with a soft, dry cloth; never use glass cleaner or paper towels, which scratch it.',
  edges: 'Lift an unframed print by its edges, with clean, dry hands.',
}
const HANGING = [
  'Hang it with the centre about 145 cm from the floor, around eye level.',
  'Use a hook or screw rated for its weight. Two hooks keep a larger frame level.',
  'Felt pads on the bottom corners stop it marking the wall or tilting.',
]
const BEFORE_FRAMING = [
  CARE.edges,
  'Keep it flat in its packaging until it is framed.',
  'Ask your framer for an acid-free mount and backing, so the paper stays as it is.',
]

export function PackingSlipSheet({ slip }: { slip: PackingSlip }) {
  // Left: care for everything in the parcel. Right: hanging when something is framed, else
  // what to do with an unframed print until it is.
  const care = slip.framed ? [CARE.acrylic, CARE.light, ...(slip.unframed ? [CARE.edges] : [])] : [CARE.light, 'Once it is framed, dust it only with a soft, dry cloth.']
  const right = slip.framed ? { title: 'Hanging', items: HANGING } : { title: 'Before framing', items: BEFORE_FRAMING }
  // The order is the footnote here: three lines at most, then a count.
  const shown = slip.lines.length > 3 ? slip.lines.slice(0, 2) : slip.lines
  const more = slip.lines.length - shown.length

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        background: '#fff',
        color: INK,
        fontFamily: SANS,
        fontWeight: 400,
        padding: `${17 * MM}px ${20 * MM}px ${14 * MM}px`,
      }}
    >
      {/* Logo and order: drawn rather than loaded, so it stays sharp. */}
      <div style={{ display: 'flex', flexShrink: 0, justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <div style={{ display: 'flex', position: 'relative', width: 12.5 * MM, height: 12.5 * MM }}>
            <div style={{ position: 'absolute', left: 0, top: 1.2 * MM, width: 11.3 * MM, height: 11.3 * MM, border: `${0.42 * MM}px solid ${INK}` }} />
            <div style={{ position: 'absolute', left: 1.2 * MM, top: 0, width: 11.3 * MM, height: 11.3 * MM, border: `${0.42 * MM}px solid ${INK}` }} />
          </div>
          <div style={{ marginLeft: 6.5 * MM, fontSize: 4.6 * MM, letterSpacing: 1.9 * MM }}>Archive Nº1</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
          <div style={label}>{`Order ${slip.ref}`}</div>
          {slip.date ? <div style={{ ...label, marginTop: 1.6 * MM }}>{slip.date}</div> : null}
        </div>
      </div>

      {slip.test ? (
        <div style={{ display: 'flex', flexShrink: 0, alignSelf: 'flex-start', marginTop: 8 * MM, padding: `${1.8 * MM}px ${3 * MM}px`, border: `${0.3 * MM}px solid ${INK}`, ...label, color: INK }}>
          Test order · not a sale
        </div>
      ) : null}

      {/* The note. */}
      <div style={{ display: 'flex', flexShrink: 0, ...label, marginTop: slip.test ? 10 * MM : 18 * MM }}>With thanks</div>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          flexShrink: 0,
          marginTop: 5 * MM,
          fontSize: 14 * MM,
          fontWeight: 300,
          lineHeight: 1.08,
          letterSpacing: -0.55 * MM,
        }}
      >
        <div>Thank you</div>
        <div>for your order.</div>
      </div>
      <div style={{ display: 'flex', flexShrink: 0, marginTop: 8 * MM, maxWidth: 122 * MM, fontSize: 4.5 * MM, lineHeight: 1.55, color: '#222' }}>
        Every print is made to order, from the original file, with pigment inks on archival matte paper. We hope it finds a good wall, and stays there for a long time.
      </div>

      {/* Two columns of notes. */}
      <div style={{ display: 'flex', flexShrink: 0, marginTop: 13 * MM, borderTop: `${0.25 * MM}px solid ${INK}`, paddingTop: 7 * MM }}>
        <Notes title="Care" items={care} />
        <div style={{ display: 'flex', width: 12 * MM }} />
        <Notes title={right.title} items={right.items} />
      </div>

      <div style={{ display: 'flex', flex: 1, minHeight: 8 * MM }} />

      {/* What was in the order. */}
      <div style={{ display: 'flex', flexShrink: 0, ...label }}>In this order</div>
      <div style={{ display: 'flex', flexShrink: 0, flexDirection: 'column', marginTop: 3.5 * MM, borderTop: `${0.2 * MM}px solid ${RULE}` }}>
        {shown.map((line, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'baseline', padding: `${2.6 * MM}px 0`, borderBottom: `${0.2 * MM}px solid ${RULE}` }}>
            <div style={{ display: 'flex', width: 12 * MM, fontFamily: MONO, fontSize: 3.4 * MM, color: GREY }}>{`${line.qty}×`}</div>
            <div style={{ display: 'flex', flex: 1, fontSize: 4.4 * MM, fontWeight: 500 }}>{line.title}</div>
            <div style={{ display: 'flex', fontFamily: MONO, fontSize: 3.2 * MM, color: GREY }}>{line.option}</div>
          </div>
        ))}
        {more > 0 ? (
          <div style={{ display: 'flex', padding: `${3 * MM}px 0`, fontFamily: MONO, fontSize: 3.2 * MM, color: GREY }}>{`and ${more} more`}</div>
        ) : null}
      </div>

      {/* How to reach us. */}
      <div style={{ display: 'flex', flexShrink: 0, justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 10 * MM }}>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={label}>Questions</div>
          <div style={{ display: 'flex', marginTop: 2.5 * MM, fontSize: 5 * MM }}>{CONTACT_EMAIL}</div>
          <div style={{ display: 'flex', marginTop: 1.5 * MM, fontSize: 3.8 * MM, color: GREY }}>If anything is not right, email us and we will put it right.</div>
        </div>
        <div style={{ display: 'flex', ...label, color: INK }}>{SITE_DOMAIN}</div>
      </div>
    </div>
  )
}

function Notes({ title, items }: { title: string; items: string[] }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
      <div style={label}>{title}</div>
      {items.map((item, i) => (
        <div key={i} style={{ display: 'flex', marginTop: 3.8 * MM }}>
          <div style={{ display: 'flex', width: 8.5 * MM, flexShrink: 0, fontFamily: MONO, fontSize: 3.2 * MM, color: GREY, paddingTop: 0.6 * MM }}>
            {String(i + 1).padStart(2, '0')}
          </div>
          <div style={{ display: 'flex', flex: 1, fontSize: 3.9 * MM, lineHeight: 1.5 }}>{item}</div>
        </div>
      ))}
    </div>
  )
}
