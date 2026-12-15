'use client'

import { useState } from 'react'
import Image from 'next/image'
import { urlFor } from '@/lib/sanity/image'
import { MOUNT_IMAGE_CM, PAPER_CM, mountImageLabel } from '@/lib/mount'
import { visibleRect, type CropRect } from '@/lib/print-crop'
import type { SanityImage, PrintVariant } from '@/lib/types'

interface Props {
  image: SanityImage
  size: PrintVariant['size']
  frame: PrintVariant['frame']
  mount?: boolean
  aspectRatio?: number
  /** The part of the photo the print file holds, when its crop has been moved off centre. */
  trim?: CropRect
  /** Show one view and hide the switch, for when the page provides its own. */
  view?: View
  /** Width / height of the panel. */
  panelRatio?: number
}

type View = 'close' | 'room'

// Everything in the preview is drawn in real centimetres. Each scene sets --cm (how wide
// one centimetre is on screen), so the same frame drawing serves a close-up and a room
// drawn to scale, and the frame, mount and shadows keep their true proportions at any size.
const cm = (n: number) => `calc(${n} * var(--cm))`

const PANEL_RATIO = 8 / 7 // width / height of the preview panel, unless the page asks for another
const FACE_CM = 2 // width of the frame moulding, seen from the front
const REBATE_CM = 0.5 // how much of each paper edge sits hidden behind the moulding

const SIZE_LABEL: Record<PrintVariant['size'], string> = {
  A4: 'A4 · 21 × 30 cm',
  A3: 'A3 · 30 × 42 cm',
  A2: 'A2 · 42 × 59 cm',
  A1: 'A1 · 59 × 84 cm',
  '20×20': '20 × 20 cm',
  '30×30': '30 × 30 cm',
  '40×40': '40 × 40 cm',
  '50×50': '50 × 50 cm',
}

type Side = 'top' | 'right' | 'bottom' | 'left'
type FrameColour = Exclude<PrintVariant['frame'], 'Unframed'>

// The moulding is four mitred lengths. Light comes from the upper left, so the top and
// left lengths are lighter than the right and bottom. Each pair is [outer edge, inner edge].
const MOULDING: Record<FrameColour, Record<Side, [string, string]>> = {
  Black: {
    top: ['#3b3b3b', '#1f1f1f'],
    left: ['#303030', '#191919'],
    right: ['#1c1c1c', '#0e0e0e'],
    bottom: ['#171717', '#090909'],
  },
  White: {
    top: ['#ffffff', '#f3f2ef'],
    left: ['#fcfbf9', '#eeede9'],
    right: ['#efede9', '#dfddd8'],
    bottom: ['#e9e7e2', '#d8d5cf'],
  },
  Natural: {
    top: ['#e6cda3', '#d7ba8a'],
    left: ['#dfc497', '#cfb080'],
    right: ['#cdb081', '#bc9c6a'],
    bottom: ['#c6a876', '#b39260'],
  },
}

function sideStyle(colour: FrameColour, side: Side): React.CSSProperties {
  const [outer, inner] = MOULDING[colour][side]
  const across = { top: '180deg', right: '270deg', bottom: '0deg', left: '90deg' }[side]
  const horizontal = side === 'top' || side === 'bottom'
  // A fine line where the face turns into the rebate, then wood grain along the length.
  const layers = [`linear-gradient(${across}, ${outer} 0%, ${inner} 88%, rgba(0,0,0,0.28) 100%)`]
  if (colour === 'Natural') {
    layers.unshift(
      `repeating-linear-gradient(${horizontal ? '0deg' : '90deg'}, rgba(105,70,25,0.13) 0px, rgba(105,70,25,0) 1px, rgba(105,70,25,0) 3px, rgba(105,70,25,0.07) 4px, rgba(105,70,25,0) 6px)`
    )
  }
  const f = cm(FACE_CM)
  const far = `calc(100% - ${f})`
  const shape: Record<Side, React.CSSProperties> = {
    top: { top: 0, left: 0, width: '100%', height: f, clipPath: `polygon(0 0, 100% 0, ${far} 100%, ${f} 100%)` },
    bottom: { bottom: 0, left: 0, width: '100%', height: f, clipPath: `polygon(${f} 0, ${far} 0, 100% 100%, 0 100%)` },
    left: { top: 0, left: 0, width: f, height: '100%', clipPath: `polygon(0 0, 100% ${f}, 100% ${far}, 0 100%)` },
    right: { top: 0, right: 0, width: f, height: '100%', clipPath: `polygon(0 ${f}, 100% 0, 100% 100%, 0 ${far})` },
  }
  return { position: 'absolute', background: layers.join(', '), ...shape[side] }
}

interface Geometry {
  outerW: number
  outerH: number
  sheetW: number
  sheetH: number
  windowW: number
  windowH: number
  framed: boolean
  mounted: boolean
}

function geometry(size: PrintVariant['size'], frame: PrintVariant['frame'], mount: boolean, aspectRatio?: number): Geometry {
  const paper = PAPER_CM[size]
  // The print fills the paper, so the preview takes the paper's shape (cropping the photo
  // exactly as the print will be) and turns the paper to match a landscape photo.
  const landscape = paper.w !== paper.h && aspectRatio != null && aspectRatio > 1
  const sheetW = landscape ? paper.h : paper.w
  const sheetH = landscape ? paper.w : paper.h
  const framed = frame !== 'Unframed'
  const mounted = framed && mount
  const apertureW = sheetW - 2 * REBATE_CM
  const apertureH = sheetH - 2 * REBATE_CM
  const image = MOUNT_IMAGE_CM[size]
  return {
    sheetW,
    sheetH,
    framed,
    mounted,
    outerW: framed ? apertureW + 2 * FACE_CM : sheetW,
    outerH: framed ? apertureH + 2 * FACE_CM : sheetH,
    windowW: mounted ? (landscape ? image.h : image.w) : framed ? apertureW : sheetW,
    windowH: mounted ? (landscape ? image.w : image.h) : framed ? apertureH : sheetH,
  }
}

interface PrintProps {
  src: string
  g: Geometry
  frame: PrintVariant['frame']
  sizes: string
  aspectRatio?: number
  trim?: CropRect
}

function Print({ src, g, frame, sizes, aspectRatio, trim }: PrintProps) {
  // The opening the photo shows through, and the part of the photo the lab will put there:
  // it fills the opening from the centre of the print file, which `trim` describes.
  const opening = g.windowW / g.windowH
  const shown = aspectRatio ? visibleRect(aspectRatio, trim, opening) : null
  const picture = shown ? (
    <div className="absolute inset-0 overflow-hidden">
      <div
        className="absolute"
        style={{
          width: `${100 / shown.width}%`,
          height: `${100 / shown.height}%`,
          left: `${(-100 * shown.left) / shown.width}%`,
          top: `${(-100 * shown.top) / shown.height}%`,
        }}
      >
        <Image src={src} alt="Print preview" fill className="object-cover" sizes={sizes} />
      </div>
    </div>
  ) : (
    <Image src={src} alt="Print preview" fill className="object-cover" sizes={sizes} />
  )

  if (!g.framed) {
    return (
      <div
        className="relative bg-paper"
        style={{
          width: cm(g.sheetW),
          height: cm(g.sheetH),
          boxShadow: `${cm(0.3)} ${cm(0.7)} ${cm(1.6)} ${cm(-0.3)} rgba(40,30,15,0.28), 0 ${cm(0.1)} ${cm(0.25)} rgba(0,0,0,0.16)`,
        }}
      >
        {picture}
        {/* Paper edge */}
        <div className="absolute inset-0" style={{ boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.05)' }} />
      </div>
    )
  }

  const colour = frame as FrameColour
  return (
    <div
      className="relative"
      style={{
        width: cm(g.outerW),
        height: cm(g.outerH),
        // The frame stands a couple of centimetres off the wall and casts a soft shadow.
        boxShadow: `${cm(0.9)} ${cm(1.8)} ${cm(3.2)} ${cm(-0.8)} rgba(40,30,15,0.42), ${cm(0.2)} ${cm(0.5)} ${cm(0.9)} ${cm(-0.1)} rgba(0,0,0,0.26)${colour === 'White' ? ', 0 0 0 1px rgba(60,50,40,0.10)' : ''}`,
      }}
    >
      {(['top', 'right', 'bottom', 'left'] as Side[]).map(side => (
        <div key={side} style={sideStyle(colour, side)} />
      ))}

      {/* What shows through the frame: the mount, or the print itself */}
      <div
        className="absolute flex items-center justify-center overflow-hidden"
        style={{ inset: cm(FACE_CM), background: '#fbfaf7' }}
      >
        <div
          className="relative"
          style={{
            width: g.mounted ? cm(g.windowW) : '100%',
            height: g.mounted ? cm(g.windowH) : '100%',
            // The cut edge of the mount board, catching the light.
            boxShadow: g.mounted ? `0 0 0 ${cm(0.14)} #efece6, 0 0 0 ${cm(0.18)} rgba(0,0,0,0.10)` : undefined,
          }}
        >
          {picture}
          {g.mounted && (
            <div
              className="absolute inset-0"
              style={{ boxShadow: `inset ${cm(0.08)} ${cm(0.16)} ${cm(0.3)} rgba(0,0,0,0.30)` }}
            />
          )}
        </div>

        {/* The moulding's shadow falling onto the recessed print, then the glazing's sheen */}
        <div
          className="absolute inset-0"
          style={{ boxShadow: `inset ${cm(0.25)} ${cm(0.5)} ${cm(0.9)} rgba(0,0,0,0.24), inset 0 0 0 1px rgba(0,0,0,0.10)` }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(118deg, rgba(255,255,255,0.13) 0%, rgba(255,255,255,0.04) 22%, rgba(255,255,255,0) 40%, rgba(255,255,255,0) 72%, rgba(255,255,255,0.06) 100%)',
          }}
        />
      </div>
    </div>
  )
}

const WALL = 'linear-gradient(180deg, #f5f3ef 0%, #efece7 100%)'
// Daylight falling across the wall from the upper left.
const WALL_LIGHT = 'radial-gradient(120% 90% at 18% 8%, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 60%)'

// Room scene, in centimetres.
const ROOM_W = 270
const NARROW_ROOM_W = 230 // a taller panel shows a narrower stretch of wall, so the ceiling stays in reach
const FLOOR_CM = 30 // depth of floor visible at the bottom
const SOFA_W = 200
const HANG_CENTRE_CM = 145 // centre of the picture above the floor

function Sofa({ roomW }: { roomW: number }) {
  const left = (roomW - SOFA_W) / 2
  const base = FLOOR_CM - 5 // feet stand a little way onto the floor
  const body = '#cdc6bb'
  const part = (style: React.CSSProperties) => <div className="absolute" style={style} />
  return (
    <>
      {part({ left: cm(left + 8), bottom: cm(base - 2), width: cm(SOFA_W - 16), height: cm(6), background: 'rgba(60,45,25,0.20)', filter: `blur(${cm(3)})` })}
      {[left + 10, left + SOFA_W - 14].map(x => (
        <div key={x} className="absolute" style={{ left: cm(x), bottom: cm(base), width: cm(4), height: cm(13), background: '#6f6558' }} />
      ))}
      {/* Back, arms, then the seat in front */}
      {part({ left: cm(left + 6), bottom: cm(base + 12), width: cm(SOFA_W - 12), height: cm(70), background: `linear-gradient(180deg, #d6d0c6, ${body})`, borderRadius: `${cm(7)} ${cm(7)} 0 0` })}
      {part({ left: cm(left), bottom: cm(base + 12), width: cm(20), height: cm(50), background: 'linear-gradient(90deg, #d3ccc1, #c5bdb1)', borderRadius: `${cm(8)} ${cm(8)} ${cm(2)} ${cm(2)}` })}
      {part({ left: cm(left + SOFA_W - 20), bottom: cm(base + 12), width: cm(20), height: cm(50), background: 'linear-gradient(90deg, #c8c0b4, #bbb2a5)', borderRadius: `${cm(8)} ${cm(8)} ${cm(2)} ${cm(2)}` })}
      {[0, 1].map(i => (
        <div
          key={i}
          className="absolute"
          style={{
            left: cm(left + 20 + i * 80.5),
            bottom: cm(base + 12),
            width: cm(79.5),
            height: cm(32),
            background: 'linear-gradient(180deg, #dbd5cb 0%, #cfc8bd 55%, #c4bcb0 100%)',
            borderRadius: `${cm(4)} ${cm(4)} ${cm(1.5)} ${cm(1.5)}`,
          }}
        />
      ))}
    </>
  )
}

export default function FramePreview({ image, size, frame, mount = false, aspectRatio, trim, view: fixedView, panelRatio = PANEL_RATIO }: Props) {
  const [chosenView, setView] = useState<View>('close')
  const view = fixedView ?? chosenView
  const src = urlFor(image).width(1200).quality(90).auto('format').url()
  const g = geometry(size, frame, mount, aspectRatio)

  // Close-up: the scene is sized around the picture, so every size fills the panel.
  const closeH = Math.max(g.outerH / 0.64, g.outerW / 0.7 / panelRatio)
  const closeW = closeH * panelRatio
  const room = view === 'room'
  const roomW = panelRatio < 1 ? NARROW_ROOM_W : ROOM_W

  const caption = room
    ? `To scale · the sofa is ${SOFA_W / 100} m wide`
    : `${SIZE_LABEL[size]}${g.mounted ? ` · image ${mountImageLabel(size)}` : ''}`

  return (
    <div
      className="relative w-full overflow-hidden"
      style={{ aspectRatio: `${panelRatio}`, containerType: 'inline-size', background: WALL }}
    >
      <div className="absolute inset-0" style={{ background: WALL_LIGHT }} />

      {room ? (
        <div className="absolute inset-0" style={{ ['--cm' as string]: `calc(100cqw / ${roomW})` }}>
          {/* Floor and skirting board */}
          <div className="absolute inset-x-0 bottom-0" style={{ height: cm(FLOOR_CM), background: 'linear-gradient(180deg, #d9d0c3, #e2dbd0)' }} />
          <div
            className="absolute inset-x-0"
            style={{ bottom: cm(FLOOR_CM), height: cm(9), background: 'linear-gradient(180deg, #faf9f6, #f0eee9)', boxShadow: '0 -1px 0 rgba(0,0,0,0.06), 0 1px 0 rgba(0,0,0,0.10)' }}
          />
          <Sofa roomW={roomW} />
          <div
            className="absolute left-1/2"
            style={{ bottom: cm(FLOOR_CM + HANG_CENTRE_CM - g.outerH / 2), transform: 'translateX(-50%)' }}
          >
            <Print src={src} g={g} frame={frame} aspectRatio={aspectRatio} trim={trim} sizes="(min-width: 1024px) 200px, 40vw" />
          </div>
        </div>
      ) : (
        <div
          className="absolute inset-0 flex items-center justify-center"
          style={{ ['--cm' as string]: `calc(100cqw / ${closeW.toFixed(2)})`, paddingBottom: '6%' }}
        >
          <Print src={src} g={g} frame={frame} aspectRatio={aspectRatio} trim={trim} sizes="(min-width: 1024px) 420px, 75vw" />
        </div>
      )}

      {!fixedView && (
        <div className="absolute top-3 right-4 flex gap-4 text-[10px] font-mono tracking-widest uppercase">
          {([['close', 'Close-up'], ['room', 'In a room']] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setView(key)}
              aria-pressed={view === key}
              className={`pb-0.5 border-b transition-colors ${
                view === key ? 'border-ink text-ink' : 'border-transparent text-ink/60 hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      <p className="absolute inset-x-0 bottom-3 px-4 text-center text-[11px] font-mono tracking-widest uppercase text-ink/60">
        {caption}
      </p>
    </div>
  )
}
