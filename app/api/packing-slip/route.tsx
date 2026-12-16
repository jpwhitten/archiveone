import { ImageResponse } from 'next/og'
import { getOrderForStatus } from '@/lib/sanity/orders'
import { isSessionId } from '@/lib/order-status'
import { packingSlipFor, verifyPackingSlip, type PackingSlip } from '@/lib/packing-slip'
import { CONTACT_EMAIL, SITE_DOMAIN } from '@/lib/site'

export const dynamic = 'force-dynamic'

// An A4 sheet at 300 dpi, printed by Prodigi in black and white (see lib/packing-slip.ts).
const MM = 2480 / 210
const W = 2480
const H = 3508
const INK = '#000'
const GREY = '#555'

export async function GET(req: Request) {
  const url = new URL(req.url)
  const ref = url.searchParams.get('ref')
  if (!ref || !isSessionId(ref) || !verifyPackingSlip(ref, url.searchParams.get('sig'))) {
    return new Response('Not found', { status: 404 })
  }
  const order = await getOrderForStatus(ref)
  if (!order) return new Response('Not found', { status: 404 })

  return new ImageResponse(<Slip slip={packingSlipFor(order)} />, {
    width: W,
    height: H,
    headers: { 'Cache-Control': 'private, no-store' },
  })
}

function Slip({ slip }: { slip: PackingSlip }) {
  const label = { fontSize: 3.4 * MM, letterSpacing: 0.9 * MM, color: GREY, textTransform: 'uppercase' as const }
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        background: '#fff',
        color: INK,
        padding: `${20 * MM}px ${20 * MM}px ${16 * MM}px`,
        fontSize: 4.6 * MM,
      }}
    >
      {/* Header: the logo, drawn rather than loaded so it stays sharp. */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <div style={{ display: 'flex', position: 'relative', width: 17 * MM, height: 17 * MM }}>
            <div style={{ position: 'absolute', left: 0, top: 1.6 * MM, width: 15.4 * MM, height: 15.4 * MM, border: `${0.55 * MM}px solid ${INK}` }} />
            <div style={{ position: 'absolute', left: 1.6 * MM, top: 0, width: 15.4 * MM, height: 15.4 * MM, border: `${0.55 * MM}px solid ${INK}` }} />
          </div>
          <div style={{ marginLeft: 8 * MM, fontSize: 6.4 * MM, letterSpacing: 2.6 * MM }}>Archive Nº1</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
          <div style={label}>Packing slip</div>
          <div style={{ marginTop: 2.5 * MM, fontSize: 5.2 * MM }}>{`Order ${slip.ref}`}</div>
          {slip.date ? <div style={{ marginTop: 1.2 * MM, color: GREY }}>{slip.date}</div> : null}
        </div>
      </div>

      {slip.test ? (
        <div style={{ display: 'flex', marginTop: 10 * MM, padding: `${3 * MM}px ${4 * MM}px`, border: `${0.4 * MM}px solid ${INK}`, fontSize: 4 * MM }}>
          Test order: paid with a test card, not a sale.
        </div>
      ) : null}

      <div style={{ display: 'flex', marginTop: 22 * MM, ...label }}>In this order</div>
      <div style={{ display: 'flex', marginTop: 4 * MM, borderTop: `${0.35 * MM}px solid ${INK}` }} />
      {slip.lines.map((line, i) => (
        <div
          key={i}
          style={{ display: 'flex', alignItems: 'baseline', padding: `${4.5 * MM}px 0`, borderBottom: `${0.2 * MM}px solid #bbb` }}
        >
          <div style={{ width: 16 * MM, color: GREY }}>{`${line.qty} ×`}</div>
          <div style={{ flex: 1, fontSize: 5.2 * MM }}>{line.title}</div>
          <div style={{ color: GREY }}>{line.option}</div>
        </div>
      ))}
      <div style={{ display: 'flex', marginTop: 4 * MM, fontSize: 3.8 * MM, color: GREY }}>
        A larger order can arrive in more than one parcel. Anything not in this one follows separately.
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', marginTop: 24 * MM, maxWidth: 140 * MM }}>
        <div style={{ fontSize: 6 * MM }}>Thank you.</div>
        <div style={{ marginTop: 5 * MM, lineHeight: 1.5 }}>
          Every print is made to order, on archival paper, from the original file. We hope it finds a good wall.
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', marginTop: 16 * MM, maxWidth: 140 * MM }}>
        <div style={label}>Looking after your print</div>
        <div style={{ marginTop: 4 * MM, lineHeight: 1.5, fontSize: 4.2 * MM }}>
          Lift an unframed print by its edges, with dry hands. Keep it out of strong direct sunlight and away from damp.
        </div>
      </div>

      <div style={{ display: 'flex', flex: 1 }} />
      <div style={{ display: 'flex', borderTop: `${0.2 * MM}px solid #bbb`, paddingTop: 5 * MM, justifyContent: 'space-between', fontSize: 3.8 * MM, color: GREY }}>
        <div>{`Something not right? Email ${CONTACT_EMAIL} and we will put it right.`}</div>
        <div>{SITE_DOMAIN}</div>
      </div>
    </div>
  )
}
