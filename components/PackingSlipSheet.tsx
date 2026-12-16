import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { PackingSlip } from '@/lib/packing-slip'
import { CONTACT_EMAIL, SITE_DOMAIN } from '@/lib/site'

// The packing slip as drawn by next/og (Satori): flexbox only, and every element with more
// than one child needs display: flex. A4 at 300 dpi, printed by Prodigi in black and white, so
// it is all line and type: black, and a mid grey a laser prints cleanly.
//
// Laid out like good stationery: centred, with a great deal of white, small widely spaced type,
// and one accent: "Thank you" in a light italic serif, hung in the logo's two offset frames as
// a print in its mount. Inter as on the site, IBM Plex Mono for the labels, Cormorant Garamond
// for the accent.

export const SLIP_WIDTH = 2480
export const SLIP_HEIGHT = 3508
const MM = SLIP_WIDTH / 210
const INK = '#000'
const GREY = '#606060'
const RULE = '#a8a8a8'
const SANS = 'Inter'
const MONO = 'Plex Mono'
const SERIF = 'Cormorant'

/** The fonts the slip is set in, for ImageResponse's `fonts` (files in assets/fonts). */
export async function packingSlipFonts() {
  const font = (file: string) => readFile(join(process.cwd(), 'assets/fonts', file))
  const [light, regular, medium, mono, serif] = await Promise.all([
    font('Inter-300.ttf'),
    font('Inter-400.ttf'),
    font('Inter-500.ttf'),
    font('IBMPlexMono-400.ttf'),
    font('CormorantGaramond-300Italic.ttf'),
  ])
  return [
    { name: SANS, data: light, weight: 300 as const, style: 'normal' as const },
    { name: SANS, data: regular, weight: 400 as const, style: 'normal' as const },
    { name: SANS, data: medium, weight: 500 as const, style: 'normal' as const },
    { name: MONO, data: mono, weight: 400 as const, style: 'normal' as const },
    { name: SERIF, data: serif, weight: 300 as const, style: 'italic' as const },
  ]
}

/** Small capitals, spaced wide: the labels. */
const caps = (size = 2.6, spacing = 0.75) => ({
  fontFamily: MONO,
  fontSize: size * MM,
  letterSpacing: spacing * MM,
  textTransform: 'uppercase' as const,
  color: GREY,
})

const CARE = {
  light: 'Keep it out of strong direct sunlight, and away from damp rooms and radiators.',
  acrylic: 'The front is acrylic, not glass. Dust it with a soft, dry cloth; never glass cleaner or paper towels, which scratch it.',
  edges: 'Lift an unframed print by its edges, with clean, dry hands, and keep it flat until it is framed.',
}
const HANGING = [
  'Hang it with the centre about 145 cm from the floor, around eye level.',
  'Use a hook or screw rated for its weight; two hooks keep a larger frame level.',
  'Felt pads on the bottom corners stop it marking the wall or tilting.',
]
const BEFORE_FRAMING = [
  CARE.edges,
  'Ask your framer for an acid-free mount and backing, so the paper stays as it is.',
  'Once it is framed, dust it only with a soft, dry cloth.',
]
// The template goes in every parcel, framed or not, so it covers both.
const TEMPLATE_CARE = [CARE.light, 'A frame has an acrylic front, not glass. Dust it with a soft, dry cloth; never glass cleaner or paper towels, which scratch it.', CARE.edges]

/** The logo's mark: two offset squares, the front one solid white over the back. */
function Mark({ size, line }: { size: number; line: number }) {
  const step = size * 0.1
  return (
    <div style={{ display: 'flex', position: 'relative', width: size, height: size }}>
      <div style={{ position: 'absolute', left: step, top: 0, width: size - step, height: size - step, border: `${line}px solid ${INK}` }} />
      <div style={{ position: 'absolute', left: 0, top: step, width: size - step, height: size - step, border: `${line}px solid ${INK}`, background: '#fff' }} />
    </div>
  )
}

/**
 * The slip for one order, or with no order the one template for every order: Prodigi's
 * dashboard (Settings → Branding) takes a single packing slip file for the account.
 */
export function PackingSlipSheet({ slip }: { slip?: PackingSlip }) {
  // Left: care for what is in the parcel (the template covers framed and unframed alike).
  // Right: hanging when something is framed, else what to do until it is.
  const care = !slip ? TEMPLATE_CARE : slip.framed ? [CARE.acrylic, CARE.light, ...(slip.unframed ? [CARE.edges] : [])] : [CARE.light]
  const right = !slip || slip.framed ? { title: 'Hanging', items: HANGING } : { title: 'Before framing', items: BEFORE_FRAMING }

  const FRAME_W = 98 * MM
  const FRAME_H = 66 * MM
  const OFFSET = 3.2 * MM

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        background: '#fff',
        color: INK,
        fontFamily: SANS,
        fontWeight: 400,
        padding: `${18 * MM}px ${26 * MM}px ${15 * MM}px`,
      }}
    >
      {/* Masthead: the mark and the name, centred. */}
      <div style={{ display: 'flex', flexShrink: 0 }}>
        <Mark size={9 * MM} line={0.3 * MM} />
      </div>
      <div style={{ display: 'flex', flexShrink: 0, marginTop: 5 * MM, fontSize: 3.3 * MM, letterSpacing: 2.2 * MM, paddingLeft: 2.2 * MM }}>ARCHIVE Nº1</div>

      {slip?.test ? (
        <div style={{ display: 'flex', flexShrink: 0, marginTop: 7 * MM, padding: `${1.6 * MM}px ${3 * MM}px`, border: `${0.25 * MM}px solid ${INK}`, ...caps(), color: INK }}>
          Test order · not a sale
        </div>
      ) : null}

      {/* "Thank you", hung in the logo's two offset frames, as a print in its mount. */}
      <div style={{ display: 'flex', flexShrink: 0, position: 'relative', width: FRAME_W + OFFSET, height: FRAME_H + OFFSET, marginTop: (slip?.test ? 10 : 18) * MM }}>
        <div style={{ position: 'absolute', left: OFFSET, top: 0, width: FRAME_W, height: FRAME_H, border: `${0.35 * MM}px solid ${INK}` }} />
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: OFFSET,
            width: FRAME_W,
            height: FRAME_H,
            border: `${0.35 * MM}px solid ${INK}`,
            background: '#fff',
            display: 'flex',
            padding: 10 * MM,
          }}
        >
          {/* The mount's window: a hairline. */}
          <div style={{ display: 'flex', flex: 1, border: `${0.15 * MM}px solid ${INK}`, alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ display: 'flex', fontFamily: SERIF, fontStyle: 'italic', fontWeight: 300, fontSize: 14 * MM, letterSpacing: -0.1 * MM }}>Thank you</div>
          </div>
        </div>
      </div>

      {/* The note beneath, centred like a caption. */}
      <div style={{ display: 'flex', flexShrink: 0, marginTop: 12 * MM, ...caps(2.7, 0.9), color: INK }}>For your order</div>
      <div style={{ display: 'flex', flexShrink: 0, marginTop: 5 * MM, maxWidth: 112 * MM, textAlign: 'center', fontSize: 4 * MM, fontWeight: 300, lineHeight: 1.75, color: '#1a1a1a' }}>
        Every print is made to order, from the original file, with pigment inks on archival matte paper. We hope it finds a good wall, and stays there for a long time.
      </div>
      <div style={{ display: 'flex', flexShrink: 0, marginTop: 5 * MM, fontFamily: SERIF, fontStyle: 'italic', fontWeight: 300, fontSize: 6 * MM }}>Archive Nº1</div>

      <div style={{ display: 'flex', flex: 1, minHeight: 6 * MM }} />

      {/* Care and hanging: small, below a short rule. */}
      <div style={{ display: 'flex', flexShrink: 0, width: 14 * MM, borderTop: `${0.25 * MM}px solid ${INK}` }} />
      <div style={{ display: 'flex', flexShrink: 0, width: '100%', marginTop: 8 * MM }}>
        <Notes title="Care" items={care} />
        <div style={{ display: 'flex', width: 12 * MM }} />
        <Notes title={right.title} items={right.items} />
      </div>

      {/* How to reach us, and the order when the slip is for one. */}
      <div style={{ display: 'flex', flexShrink: 0, flexDirection: 'column', alignItems: 'center', width: '100%', marginTop: 10 * MM, paddingTop: 6 * MM, borderTop: `${0.2 * MM}px solid ${RULE}` }}>
        <div style={{ display: 'flex', fontSize: 3.5 * MM, fontWeight: 300, color: GREY }}>
          {slip ? 'If anything is not right, write to us and we will put it right.' : 'If anything is not right, write to us with your order number and we will put it right.'}
        </div>
        <div style={{ display: 'flex', marginTop: 2.5 * MM, fontSize: 4.2 * MM }}>{CONTACT_EMAIL}</div>
        <div style={{ display: 'flex', marginTop: 5 * MM, ...caps(2.4, 0.9) }}>{slip ? `${SITE_DOMAIN} · Order ${slip.ref}` : SITE_DOMAIN}</div>
      </div>
    </div>
  )
}

function Notes({ title, items }: { title: string; items: string[] }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
      <div style={caps()}>{title}</div>
      {items.map((item, i) => (
        <div key={i} style={{ display: 'flex', marginTop: 3 * MM }}>
          <div style={{ display: 'flex', width: 7 * MM, flexShrink: 0, fontFamily: SERIF, fontStyle: 'italic', fontWeight: 300, fontSize: 4.2 * MM, color: GREY }}>
            {String(i + 1)}
          </div>
          <div style={{ display: 'flex', flex: 1, fontSize: 3.3 * MM, fontWeight: 300, lineHeight: 1.6, color: '#1a1a1a' }}>{item}</div>
        </div>
      ))}
    </div>
  )
}
