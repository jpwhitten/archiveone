import type { PackingSlip } from '@/lib/packing-slip'
import { CONTACT_EMAIL, SITE_DOMAIN } from '@/lib/site'

// The packing slip as drawn by next/og (Satori): flexbox only, and every element with more
// than one child needs display: flex. A4 at 300 dpi; see app/api/packing-slip.

export const SLIP_WIDTH = 2480
export const SLIP_HEIGHT = 3508
const MM = SLIP_WIDTH / 210
const INK = '#000'
const GREY = '#555'

export function PackingSlipSheet({ slip }: { slip: PackingSlip }) {
  const label = { fontSize: 3.4 * MM, letterSpacing: 0.9 * MM, color: GREY, textTransform: 'uppercase' as const }
  const care = [
    ...(slip.framed
      ? [
          'The front of the frame is acrylic, not glass. Dust it with a soft, dry cloth; never use glass cleaner or paper towels, which scratch it.',
        ]
      : []),
    ...(slip.unframed
      ? [
          'Lift an unframed print by its edges, with clean, dry hands, and keep it flat in its packaging until it is framed.',
        ]
      : []),
    'Keep it out of strong direct sunlight, and away from damp rooms and radiators.',
  ]
  const hanging = [
    'Hang it with the centre about 145 cm from the floor, around eye level.',
    'Use a hook or screw rated for its weight. For larger frames, two hooks keep it level.',
    'Small felt pads on the bottom corners stop it marking the wall or tilting.',
  ]
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        background: '#fff',
        color: INK,
        padding: `${22 * MM}px ${22 * MM}px ${16 * MM}px`,
        fontSize: 4.6 * MM,
      }}
    >
      {/* The logo, drawn rather than loaded so it stays sharp. */}
      <div style={{ display: 'flex', alignItems: 'center' }}>
        <div style={{ display: 'flex', position: 'relative', width: 17 * MM, height: 17 * MM }}>
          <div style={{ position: 'absolute', left: 0, top: 1.6 * MM, width: 15.4 * MM, height: 15.4 * MM, border: `${0.55 * MM}px solid ${INK}` }} />
          <div style={{ position: 'absolute', left: 1.6 * MM, top: 0, width: 15.4 * MM, height: 15.4 * MM, border: `${0.55 * MM}px solid ${INK}` }} />
        </div>
        <div style={{ marginLeft: 8 * MM, fontSize: 6.4 * MM, letterSpacing: 2.6 * MM }}>Archive Nº1</div>
      </div>

      {slip.test ? (
        <div style={{ display: 'flex', marginTop: 10 * MM, padding: `${3 * MM}px ${4 * MM}px`, border: `${0.4 * MM}px solid ${INK}`, fontSize: 4 * MM }}>
          Test order: paid with a test card, not a sale.
        </div>
      ) : null}

      <div style={{ display: 'flex', marginTop: 22 * MM, fontSize: 13 * MM, letterSpacing: -0.2 * MM, lineHeight: 1.1 }}>
        Thank you for your order.
      </div>
      <div style={{ display: 'flex', marginTop: 7 * MM, maxWidth: 150 * MM, lineHeight: 1.5, fontSize: 5 * MM }}>
        Every print is made to order, from the original file, with pigment inks on archival matte paper. We hope it finds a good wall.
      </div>

      <Section title="Looking after your print" items={care} label={label} />
      {slip.framed ? <Section title="Hanging your frame" items={hanging} label={label} /> : null}

      <div style={{ display: 'flex', flex: 1 }} />

      <div style={{ display: 'flex', flexDirection: 'column', marginTop: 12 * MM, marginBottom: 10 * MM }}>
        <div style={label}>Questions?</div>
        <div style={{ marginTop: 3 * MM, fontSize: 6 * MM }}>{CONTACT_EMAIL}</div>
        <div style={{ marginTop: 2 * MM, color: GREY }}>{`If anything is not right, email us and we will put it right.`}</div>
      </div>

      <div
        style={{ display: 'flex', borderTop: `${0.2 * MM}px solid #bbb`, paddingTop: 5 * MM, justifyContent: 'space-between', fontSize: 3.6 * MM, color: GREY }}
      >
        <div style={{ display: 'flex', maxWidth: 140 * MM }}>
          {[`Order ${slip.ref}`, slip.date, contents(slip)].filter(Boolean).join(' · ')}
        </div>
        <div>{SITE_DOMAIN}</div>
      </div>
    </div>
  )
}

/** The order's contents for the foot of the page: in full while it fits, else a count. */
function contents(slip: PackingSlip): string {
  if (slip.lines.length <= 3) return slip.lines.map(l => `${l.qty} × ${l.title}, ${l.option}`).join('; ')
  const prints = slip.lines.reduce((n, l) => n + l.qty, 0)
  return `${prints} prints`
}

function Section({ title, items, label }: { title: string; items: string[]; label: Record<string, string | number> }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', marginTop: 14 * MM, maxWidth: 166 * MM }}>
      <div style={label}>{title}</div>
      {items.map((item, i) => (
        <div key={i} style={{ display: 'flex', marginTop: 4 * MM, lineHeight: 1.5, fontSize: 4.4 * MM }}>
          <div style={{ width: 7 * MM, flexShrink: 0 }}>—</div>
          <div style={{ display: 'flex', flex: 1 }}>{item}</div>
        </div>
      ))}
    </div>
  )
}
