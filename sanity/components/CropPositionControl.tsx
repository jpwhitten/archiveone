'use client'

import { CENTRED, cropAxis, cropLoss, sheetWindow } from '../../lib/print-crop'

interface Props {
  imageUrl?: string
  /** Width / height of the photo. */
  imageRatio?: number
  /** Width / height of the paper, turned to match the photo. */
  sheet?: number
  /** 0–100, or undefined for centred. */
  value?: number
  onChange: (value: number | undefined) => void
  readOnly?: boolean
  /** Whether the print file and shop already use this position. */
  status?: 'applied' | 'pending' | 'no-master'
}

// A mid grey reads as "not printed" over dark and light photos alike.
const SHADE = 'rgba(128, 128, 128, 0.8)'
const NOTE: React.CSSProperties = { margin: 0, fontSize: 13, lineHeight: 1.5, opacity: 0.75 }

// Shows the photo with the parts the paper cuts off shaded, and a slider that moves the
// crop. Kept free of Studio hooks so it can be rendered and checked on its own.
export default function CropPositionControl({ imageUrl, imageRatio, sheet, value, onChange, readOnly, status }: Props) {
  if (!imageUrl || !imageRatio || !sheet) {
    return <p style={NOTE}>Add the photo first; the crop can be set once it is uploaded.</p>
  }

  const axis = cropAxis(imageRatio, sheet)
  if (!axis) {
    return <p style={NOTE}>This photo is the same shape as the paper, so nothing is cropped.</p>
  }

  const position = value ?? CENTRED
  const window = sheetWindow(imageRatio, sheet, position)
  const pct = (n: number) => `${(n * 100).toFixed(2)}%`
  const sides = axis === 'x'
  const loss = Math.round(cropLoss(imageRatio, sheet) * 100)

  return (
    <div style={{ display: 'grid', gap: 12, maxWidth: 420 }}>
      <p style={NOTE}>
        The paper is a different shape from this photo, so about {loss}% is cut off the{' '}
        {sides ? 'sides' : 'top and bottom'}. The shaded parts are not printed. Move the slider to choose
        which part to keep.
      </p>

      <div
        style={{
          position: 'relative',
          width: imageRatio >= 1 ? '100%' : `${Math.round(320 * imageRatio)}px`,
          maxWidth: '100%',
          aspectRatio: String(imageRatio),
          overflow: 'hidden',
          background: '#ddd',
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imageUrl} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }} />
        {sides ? (
          <>
            <div data-shade style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: pct(window.left), background: SHADE }} />
            <div data-shade style={{ position: 'absolute', top: 0, bottom: 0, right: 0, width: pct(1 - window.left - window.width), background: SHADE }} />
          </>
        ) : (
          <>
            <div data-shade style={{ position: 'absolute', left: 0, right: 0, top: 0, height: pct(window.top), background: SHADE }} />
            <div data-shade style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: pct(1 - window.top - window.height), background: SHADE }} />
          </>
        )}
        <div
          data-window
          style={{
            position: 'absolute',
            left: pct(window.left),
            top: pct(window.top),
            width: pct(window.width),
            height: pct(window.height),
            boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.9)',
          }}
        />
      </div>

      <div style={{ display: 'grid', gap: 4 }}>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={position}
          disabled={readOnly}
          aria-label="Print crop position"
          onChange={e => {
            const next = Number(e.target.value)
            onChange(next === CENTRED ? undefined : next)
          }}
          style={{ width: '100%' }}
        />
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, opacity: 0.75 }}>
          <span>{sides ? 'Keep the left' : 'Keep the top'}</span>
          <button
            type="button"
            disabled={readOnly || position === CENTRED}
            onClick={() => onChange(undefined)}
            style={{ font: 'inherit', color: 'inherit', background: 'none', border: 0, padding: 0, textDecoration: 'underline', cursor: 'pointer', opacity: position === CENTRED ? 0.4 : 1 }}
          >
            Centre
          </button>
          <span>{sides ? 'Keep the right' : 'Keep the bottom'}</span>
        </div>
      </div>

      <p style={NOTE}>A framed print with a white mount shows a little less on every side, centred on the same spot.</p>

      {status === 'pending' && (
        <p role="status" style={{ ...NOTE, opacity: 1, padding: '8px 10px', border: '1px solid currentColor', borderRadius: 3 }}>
          <strong>Not applied yet.</strong> The shop keeps showing and printing the previous crop until the print
          file is re-cut. Publish this change, then run <code>npm run apply-crops</code>.
        </p>
      )}
      {status === 'applied' && position !== CENTRED && (
        <p role="status" style={NOTE}>Applied: the shop preview and the print both use this crop.</p>
      )}
      {status === 'no-master' && (
        <p role="status" style={NOTE}>
          This photo has no print master yet, so there is no print file to crop. The position is kept and can be
          applied once a master is uploaded.
        </p>
      )}
    </div>
  )
}
