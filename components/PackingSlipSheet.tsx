import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { PackingSlip } from '@/lib/packing-slip'
import { CONTACT_EMAIL, SITE_DOMAIN } from '@/lib/site'

// The packing slip as drawn by next/og (Satori): flexbox only, and every element with more
// than one child needs display: flex. A4 at 300 dpi, printed by Prodigi in black and white, so
// it is all line and type: black, and a mid grey a laser prints cleanly. The thank-you hangs in
// the logo's two offset frames, as a print in its mount, with a gallery wall label beneath.
// Set in Inter, as the site is, with IBM Plex Mono for the small labels.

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
// The template goes in every parcel, framed or not, so it covers both.
const TEMPLATE_CARE = [
  CARE.light,
  'A frame has an acrylic front, not glass. Dust it with a soft, dry cloth; never use glass cleaner or paper towels, which scratch it.',
  'Lift an unframed print by its edges, with clean, dry hands, and keep it flat until it is framed.',
]
const BEFORE_FRAMING = [
  CARE.edges,
  'Keep it flat in its packaging until it is framed.',
  'Ask your framer for an acid-free mount and backing, so the paper stays as it is.',
]

/**
 * The slip for one order, or with no order the one template for every order: Prodigi's
 * dashboard (Settings → Branding) takes a single packing slip file for the account.
 */
export function PackingSlipSheet({ slip }: { slip?: PackingSlip }) {
  // Left: care for what is in the parcel (the template covers framed and unframed alike).
  // Right: hanging when something is framed, else what to do until it is.
  const care = !slip
    ? TEMPLATE_CARE
    : slip.framed
      ? [CARE.acrylic, CARE.light, ...(slip.unframed ? [CARE.edges] : [])]
      : [CARE.light, 'Once it is framed, dust it only with a soft, dry cloth.']
  const right = !slip || slip.framed ? { title: 'Hanging a frame', items: HANGING } : { title: 'Before framing', items: BEFORE_FRAMING }

  const FRAME_W = 126 * MM
  const FRAME_H = 86 * MM
  const OFFSET = 4 * MM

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
        padding: `${16 * MM}px ${20 * MM}px ${13 * MM}px`,
      }}
    >
      {/* Masthead: the wordmark, and the order or the address. */}
      <div style={{ display: 'flex', flexShrink: 0, justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', fontSize: 4.2 * MM, letterSpacing: 1.9 * MM }}>Archive Nº1</div>
        {/* A parcel can hold part of an order, so the slip names the order, not its contents. */}
        <div style={{ ...label, color: INK }}>{slip ? `Order ${slip.ref}` : SITE_DOMAIN}</div>
      </div>

      {slip?.test ? (
        <div style={{ display: 'flex', flexShrink: 0, alignSelf: 'flex-start', marginTop: 5 * MM, padding: `${1.8 * MM}px ${3 * MM}px`, border: `${0.3 * MM}px solid ${INK}`, ...label, color: INK }}>
          Test order · not a sale
        </div>
      ) : null}

      {/* The thank-you, hung in the logo's two offset frames, as a print in its mount. */}
      <div style={{ display: 'flex', flexShrink: 0, position: 'relative', alignSelf: 'center', width: FRAME_W, height: FRAME_H + OFFSET, marginTop: (slip?.test ? 8 : 15) * MM }}>
        <div style={{ position: 'absolute', left: OFFSET, top: 0, width: FRAME_W - OFFSET, height: FRAME_H, border: `${0.45 * MM}px solid ${INK}` }} />
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: OFFSET,
            width: FRAME_W - OFFSET,
            height: FRAME_H,
            border: `${0.45 * MM}px solid ${INK}`,
            background: '#fff',
            display: 'flex',
            padding: 11 * MM,
          }}
        >
          {/* The mount's window, a hairline inside the frame. */}
          <div style={{ display: 'flex', flex: 1, border: `${0.18 * MM}px solid ${INK}`, alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ display: 'flex', fontSize: 17 * MM, fontWeight: 300, letterSpacing: -0.7 * MM }}>Thank you.</div>
          </div>
        </div>
      </div>

      {/* Its wall label. */}
      <div style={{ display: 'flex', flexShrink: 0, alignSelf: 'center', width: FRAME_W, marginTop: 8 * MM, justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', maxWidth: 88 * MM }}>
          <div style={{ display: 'flex', fontSize: 5 * MM, fontWeight: 500 }}>Thank you for your order</div>
          <div style={{ display: 'flex', marginTop: 1.4 * MM, fontSize: 4.1 * MM, color: GREY }}>Pigment inks on archival matte paper</div>
          <div style={{ display: 'flex', marginTop: 4.5 * MM, fontSize: 4.1 * MM, lineHeight: 1.55, color: '#222' }}>
            Every print is made to order, from the original file. We hope it finds a good wall, and stays there for a long time.
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
          <div style={label}>Archive Nº1</div>
          {slip?.date ? <div style={{ ...label, marginTop: 1.6 * MM }}>{slip.date}</div> : null}
        </div>
      </div>

      {/* Two columns of notes. */}
      <div style={{ display: 'flex', flexShrink: 0, marginTop: 14 * MM, borderTop: `${0.2 * MM}px solid ${RULE}`, paddingTop: 7 * MM }}>
        <Notes title="Care" items={care} />
        <div style={{ display: 'flex', width: 12 * MM }} />
        <Notes title={right.title} items={right.items} />
      </div>

      <div style={{ display: 'flex', flex: 1, minHeight: 6 * MM }} />

      {/* How to reach us. */}
      <div style={{ display: 'flex', flexShrink: 0, justifyContent: 'space-between', alignItems: 'flex-end', borderTop: `${0.25 * MM}px solid ${INK}`, paddingTop: 5 * MM }}>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={label}>Questions</div>
          <div style={{ display: 'flex', marginTop: 2 * MM, fontSize: 4.8 * MM }}>{CONTACT_EMAIL}</div>
          <div style={{ display: 'flex', marginTop: 1.3 * MM, fontSize: 3.6 * MM, color: GREY }}>
            {slip ? 'If anything is not right, email us and we will put it right.' : 'If anything is not right, email us with your order number and we will put it right.'}
          </div>
        </div>
        {/* The logo's mark, small, to close the page. */}
        <div style={{ display: 'flex', position: 'relative', width: 9 * MM, height: 9 * MM }}>
          <div style={{ position: 'absolute', left: 0.9 * MM, top: 0, width: 8.1 * MM, height: 8.1 * MM, border: `${0.32 * MM}px solid ${INK}` }} />
          <div style={{ position: 'absolute', left: 0, top: 0.9 * MM, width: 8.1 * MM, height: 8.1 * MM, border: `${0.32 * MM}px solid ${INK}`, background: '#fff' }} />
        </div>
      </div>
    </div>
  )
}

function Notes({ title, items }: { title: string; items: string[] }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
      <div style={label}>{title}</div>
      {items.map((item, i) => (
        <div key={i} style={{ display: 'flex', marginTop: 3.4 * MM }}>
          <div style={{ display: 'flex', width: 8.5 * MM, flexShrink: 0, fontFamily: MONO, fontSize: 3 * MM, color: GREY, paddingTop: 0.5 * MM }}>
            {String(i + 1).padStart(2, '0')}
          </div>
          <div style={{ display: 'flex', flex: 1, fontSize: 3.7 * MM, lineHeight: 1.5 }}>{item}</div>
        </div>
      ))}
    </div>
  )
}
