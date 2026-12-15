'use client'

import { useState } from 'react'
import Image from 'next/image'
import SanityPicture from '@/components/ui/SanityImage'
import { urlFor } from '@/lib/sanity/image'
import { MOUNTED_FRAME_CM, MOUNT_IMAGE_CM, PAPER_CM, mountImageLabel, mountedFrameLabel } from '@/lib/mount'
import { visibleRect, type CropRect } from '@/lib/print-crop'
import { ROOMS, hangPosition, type LightFrom, type Room } from './rooms'
import { useDeliveryRegion } from './useDeliveryRegion'
import type { DeliveryRegion } from '@/lib/delivery-region'
import { frameColour, frameKind, type FrameColour, type FrameKind } from '@/lib/print-options'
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
// photo at true scale, and the frame, mount and shadows keep their real proportions.
const cm = (n: number) => `calc(${n} * var(--cm))`

const PANEL_RATIO = 8 / 7 // width / height of the preview panel, unless the page asks for another

// The moulding each supplier uses, in cm: its face, the rebate the paper's edge sits under,
// how deep it is inside, and how far it stands off the wall.
interface Profile {
  face: number
  rebate: number
  rebateDepth: number
  depth: number
}
type FramedKind = Exclude<FrameKind, 'unframed'>
const PROFILE: Record<DeliveryRegion, Record<FramedKind, Profile>> = {
  world: {
    // Prodigi's classic frame, from its product page: 20 mm face, 5 mm rebate, 17 mm deep
    // inside, 22 mm off the wall.
    classic: { face: 2, rebate: 0.5, rebateDepth: 1.7, depth: 2.2 },
    // Prodigi's box frame: the same face, an 8 mm rebate, 30 mm deep inside, 33 mm off the wall.
    gallery: { face: 2, rebate: 0.8, rebateDepth: 3.0, depth: 3.3 },
    // Not made outside North America; drawn as Artelo's if ever asked for.
    metal: { face: 1.1, rebate: 0.5, rebateDepth: 1.1, depth: 1.6 },
  },
  na: {
    // Artelo's frames, from its framing page: standard oak 14 × 16 mm, premium oak 18 × 26 mm,
    // standard metal 11 × 16 mm. Rebates are not published; they are taken to match Prodigi's.
    classic: { face: 1.4, rebate: 0.5, rebateDepth: 1.1, depth: 1.6 },
    gallery: { face: 1.8, rebate: 0.5, rebateDepth: 2.1, depth: 2.6 },
    metal: { face: 1.1, rebate: 0.5, rebateDepth: 1.1, depth: 1.6 },
  },
}
// Mounts are 2.4 mm board, cut with a 45° bevel.
const BEVEL_CM = 0.24

const SIZE_LABEL: Record<PrintVariant['size'], string> = {
  A4: 'A4 · 21 × 30 cm',
  A3: 'A3 · 30 × 42 cm',
  A2: 'A2 · 42 × 59 cm',
  A1: 'A1 · 59 × 84 cm',
  '20×20': '20 × 20 cm',
  '30×30': '30 × 30 cm',
  '40×40': '40 × 40 cm',
  '50×50': '50 × 50 cm',
  '20×30': '20 × 30 cm',
  '30×45': '30 × 45 cm',
  '40×60': '40 × 60 cm',
  '50×75': '50 × 75 cm',
  '20×25': '20 × 25 cm',
  '40×50': '40 × 50 cm',
  '60×75': '60 × 75 cm',
  '30×40': '30 × 40 cm',
  '45×60': '45 × 60 cm',
  '60×80': '60 × 80 cm',
}

type Side = 'top' | 'right' | 'bottom' | 'left'
type WoodColour = 'Black' | 'White' | 'Natural'
const SIDES: Side[] = ['top', 'right', 'bottom', 'left']

/** Direction the light travels across the picture: x to the right, y downwards. */
interface Light {
  x: number
  y: number
}
const LIGHT: Record<LightFrom, Light> = {
  left: { x: 1, y: 0.5 },
  right: { x: -1, y: 0.5 },
  top: { x: 0, y: 1 },
}

// The moulding is four mitred lengths. Each pair is [outer edge, inner edge], for a length
// facing the light ('lit'), facing away ('shade'), or side-on to it ('side').
type Tones = Record<'lit' | 'side' | 'shade', [string, string]>
const MOULDING: Record<WoodColour, Tones> = {
  Black: {
    lit: ['#3d3d3c', '#1f1f1f'],
    side: ['#2a2a2a', '#161616'],
    shade: ['#191919', '#0b0b0b'],
  },
  White: {
    lit: ['#ffffff', '#f2f1ee'],
    side: ['#f6f5f2', '#e8e6e1'],
    shade: ['#ebe9e4', '#d9d6d0'],
  },
  Natural: {
    lit: ['#e6cda3', '#d7ba8a'],
    side: ['#d9bd8f', '#c9aa79'],
    shade: ['#c6a876', '#b39260'],
  },
}

// Aluminium: no photographs, so drawn, with a brushed sheen along each length.
const METAL_MOULDING: Record<FrameColour, Tones> = {
  Black: { lit: ['#4a4a4a', '#262626'], side: ['#333333', '#1c1c1c'], shade: ['#222222', '#111111'] },
  White: { lit: ['#ffffff', '#efefed'], side: ['#f5f5f3', '#e4e4e1'], shade: ['#e6e6e3', '#d3d3cf'] },
  Silver: { lit: ['#eef0f1', '#b9bdc0'], side: ['#d6d9db', '#a3a7ab'], shade: ['#b5b9bc', '#878b8f'] },
  Gold: { lit: ['#f1dfa6', '#c4a25a'], side: ['#dcc283', '#b08d47'], shade: ['#c2a666', '#957538'] },
  Natural: { lit: ['#e6cda3', '#d7ba8a'], side: ['#d9bd8f', '#c9aa79'], shade: ['#c6a876', '#b39260'] },
}

/** The tones of a frame's moulding. */
function tones(frame: PrintVariant['frame']): Tones {
  const colour = frameColour(frame) ?? 'Black'
  return frameKind(frame) === 'metal' ? METAL_MOULDING[colour] : MOULDING[colour as WoodColour] ?? MOULDING.Black
}

// Photographs of each moulding, one strip per side (cut from a photo of a frame corner and
// made to repeat seamlessly). A colour without photos uses the drawn moulding.
const photoStrips = (name: string): Record<Side, string> => ({
  top: `/frames/${name}-top.webp`,
  right: `/frames/${name}-right.webp`,
  bottom: `/frames/${name}-bottom.webp`,
  left: `/frames/${name}-left.webp`,
})
const MOULDING_PHOTO: Partial<Record<WoodColour, Record<Side, string>>> = {
  Black: photoStrips('black'),
  White: photoStrips('white'),
  Natural: photoStrips('natural'),
}
// The photos are lit evenly from the front; these washes turn each length towards or away
// from the room's light. Pale wood shows a shadow less than black does, so it gets a lighter one.
const PHOTO_LIGHT = { lit: 'rgba(255,255,255,0.07)', side: 'rgba(0,0,0,0.06)', shade: 'rgba(0,0,0,0.28)' }
const PHOTO_LIGHT_PALE = { lit: 'rgba(255,255,255,0.05)', side: 'rgba(0,0,0,0.04)', shade: 'rgba(0,0,0,0.14)' }
const PHOTO_LIGHT_WHITE = { lit: 'rgba(255,255,255,0.08)', side: 'rgba(0,0,0,0.025)', shade: 'rgba(0,0,0,0.09)' }

/** How a side of something raised faces the light: towards it, away from it, or across it. */
function facing(side: Side, light: Light): 'lit' | 'side' | 'shade' {
  // Outward direction of each side; it faces the light when that points back at the source.
  const out = { top: [0, -1], bottom: [0, 1], left: [-1, 0], right: [1, 0] }[side]
  const d = -(out[0] * light.x + out[1] * light.y)
  return d > 0.3 ? 'lit' : d < -0.3 ? 'shade' : 'side'
}

// Fine grain for paper, mount board and painted wood.
const GRAIN = `url("data:image/svg+xml,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.45 0 0 0 0 0.42 0 0 0 0 0.38 0 0 0 0.1 0'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>"
)}")`

function mitre(side: Side, width: string): React.CSSProperties {
  const far = `calc(100% - ${width})`
  return {
    top: { top: 0, left: 0, width: '100%', height: width, clipPath: `polygon(0 0, 100% 0, ${far} 100%, ${width} 100%)` },
    bottom: { bottom: 0, left: 0, width: '100%', height: width, clipPath: `polygon(${width} 0, ${far} 0, 100% 100%, 0 100%)` },
    left: { top: 0, left: 0, width, height: '100%', clipPath: `polygon(0 0, 100% ${width}, 100% ${far}, 0 100%)` },
    right: { top: 0, right: 0, width, height: '100%', clipPath: `polygon(0 ${width}, 100% 0, 100% 100%, 0 ${far})` },
  }[side]
}

function mouldingStyle(frame: PrintVariant['frame'], side: Side, light: Light, face: number): React.CSSProperties {
  const lit = facing(side, light)
  const [outer, inner] = tones(frame)[lit]
  const colour = frameColour(frame)
  const metal = frameKind(frame) === 'metal'
  const across = { top: '180deg', right: '270deg', bottom: '0deg', left: '90deg' }[side]
  const horizontal = side === 'top' || side === 'bottom'
  const photo = metal ? undefined : MOULDING_PHOTO[colour as WoodColour]?.[side]
  const layers: string[] = []
  if (photo) {
    const wash = (colour === 'Black' ? PHOTO_LIGHT : colour === 'White' ? PHOTO_LIGHT_WHITE : PHOTO_LIGHT_PALE)[lit]
    layers.push(
      `linear-gradient(${wash}, ${wash})`,
      `url(${photo}) 0 0 / ${horizontal ? 'auto 100%' : '100% auto'} ${horizontal ? 'repeat-x' : 'repeat-y'}`
    )
  } else {
    // Rounded over at the outer edge, flat across the face, then a dark line where it drops
    // into the rebate.
    layers.push(
      `linear-gradient(${across}, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0) 18%, rgba(0,0,0,0) 80%, rgba(0,0,0,0.30) 100%)`
    )
    if (metal) {
      // Fine lengthwise brushing, and a bright edge where the profile turns.
      layers.push(
        `repeating-linear-gradient(${horizontal ? '0deg' : '90deg'}, rgba(255,255,255,0.05) 0px, rgba(255,255,255,0) 1px, rgba(0,0,0,0.04) 2px, rgba(255,255,255,0) 3px)`,
        `linear-gradient(${across}, rgba(255,255,255,0) 30%, rgba(255,255,255,${colour === 'Black' ? 0.06 : 0.22}) 45%, rgba(255,255,255,0) 60%)`
      )
      layers.push(`linear-gradient(${across}, ${outer} 0%, ${inner} 92%)`)
      return { position: 'absolute', background: layers.join(', '), ...mitre(side, cm(face)) }
    }
    if (colour === 'Natural') {
      layers.push(
        `repeating-linear-gradient(${horizontal ? '0deg' : '90deg'}, rgba(105,70,25,0.13) 0px, rgba(105,70,25,0) 1px, rgba(105,70,25,0) 3px, rgba(105,70,25,0.07) 4px, rgba(105,70,25,0) 6px)`
      )
    }
    layers.push(GRAIN, `linear-gradient(${across}, ${outer} 0%, ${inner} 88%)`)
  }
  return { position: 'absolute', background: layers.join(', '), ...mitre(side, cm(face)) }
}

/** The bevelled edge of the mount's window: white board core, lit or shaded by side. */
function bevelStyle(side: Side, light: Light): React.CSSProperties {
  // The bevel slopes down into the window, so it faces the opposite way to the side it's on.
  const opposite = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' }[side] as Side
  const tone = { lit: '#fffefb', side: '#f1eee8', shade: '#dcd8cf' }[facing(opposite, light)]
  return { position: 'absolute', background: tone, ...mitre(side, cm(BEVEL_CM)) }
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
  profile: Profile
}

function geometry(
  size: PrintVariant['size'],
  frame: PrintVariant['frame'],
  mount: boolean,
  aspectRatio: number | undefined,
  region: DeliveryRegion
): Geometry {
  const kind = frameKind(frame)
  const framed = kind !== 'unframed'
  const profile = PROFILE[region][kind === 'unframed' ? 'classic' : kind]
  const mounted = framed && mount
  // A mounted 3:2 print keeps its size and goes in a bigger frame; other mounts sit inside
  // a frame of the chosen size and the picture shrinks.
  const bigger = mounted ? MOUNTED_FRAME_CM[size]?.[region] : undefined
  const paper = bigger?.frame ?? PAPER_CM[size]
  // The print fills the paper, so the preview takes the paper's shape (cropping the photo
  // exactly as the print will be) and turns the paper to match a landscape photo.
  const landscape = paper.w !== paper.h && aspectRatio != null && aspectRatio > 1
  const sheetW = landscape ? paper.h : paper.w
  const sheetH = landscape ? paper.w : paper.h
  const apertureW = sheetW - 2 * profile.rebate
  const apertureH = sheetH - 2 * profile.rebate
  const image = bigger?.image ?? MOUNT_IMAGE_CM[size]
  return {
    sheetW,
    sheetH,
    framed,
    mounted,
    outerW: framed ? apertureW + 2 * profile.face : sheetW,
    outerH: framed ? apertureH + 2 * profile.face : sheetH,
    windowW: mounted ? (landscape ? image.h : image.w) : framed ? apertureW : sheetW,
    windowH: mounted ? (landscape ? image.w : image.h) : framed ? apertureH : sheetH,
    profile,
  }
}

interface PrintProps {
  src: string
  g: Geometry
  frame: PrintVariant['frame']
  sizes: string
  light: Light
  /** The room's light colour across the picture, left to right. */
  tint?: [string, string]
  aspectRatio?: number
  trim?: CropRect
}

function Print({ src, g, frame, sizes, light, tint, aspectRatio, trim }: PrintProps) {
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
        <SanityPicture src={src} alt="" fill quality={85} className="object-cover" sizes={sizes} />
      </div>
    </div>
  ) : (
    <SanityPicture src={src} alt="" fill quality={85} className="object-cover" sizes={sizes} />
  )

  // Shadows fall away from the light: a soft one from the frame standing off the wall,
  // and a tight, darker one where it meets the wall.
  const away = (depth: number, drop: number) => `${cm(light.x * depth)} ${cm(drop + light.y * depth * 0.5)}`
  const roomLight = tint && (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 mix-blend-multiply"
      // A white frame should still read as white against a warm wall, so it takes less of the room's colour.
      style={{ background: `linear-gradient(90deg, ${tint[0]}, ${tint[1]})`, opacity: frameColour(frame) === 'White' ? 0.4 : 1 }}
    />
  )

  if (!g.framed) {
    return (
      <div
        className="relative bg-paper"
        style={{
          width: cm(g.sheetW),
          height: cm(g.sheetH),
          boxShadow: `${away(0.4, 0.5)} ${cm(1.4)} ${cm(-0.3)} rgba(40,30,15,0.28), 0 ${cm(0.1)} ${cm(0.25)} rgba(0,0,0,0.16)`,
        }}
      >
        {picture}
        <div className="absolute inset-0" style={{ background: GRAIN, boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.05)' }} />
        {roomLight}
      </div>
    )
  }

  const colour = frameColour(frame)
  // The moulding's inner lip shades the recessed mount or print on the side away from the light.
  const lip = `inset ${cm(light.x * g.profile.rebateDepth * 0.26)} ${cm(g.profile.rebateDepth * (0.15 + light.y * 0.24))} ${cm(0.8)} rgba(0,0,0,0.26), inset 0 0 ${cm(0.35)} rgba(0,0,0,0.10)`
  return (
    <div
      className="relative"
      style={{
        width: cm(g.outerW),
        height: cm(g.outerH),
        // Under the moulding, so the mitre seams show wood rather than the wall.
        background: tones(frame).side[1],
        boxShadow: [
          `${away(g.profile.depth * 0.55, 1.0)} ${cm(g.profile.depth * 1.5)} ${cm(-0.6)} rgba(40,30,15,0.40)`,
          `${away(0.15, 0.25)} ${cm(0.45)} ${cm(-0.05)} rgba(0,0,0,0.30)`,
          ...(colour === 'White' ? ['0 0 0 1px rgba(60,50,40,0.10)'] : []),
        ].join(', '),
      }}
    >
      {/* What shows through the frame: the mount, or the print itself */}
      <div
        className="absolute flex items-center justify-center overflow-hidden"
        // This runs a pixel under the moulding, which is drawn on top: two edges meeting between
        // pixels would otherwise let the wall show through as a pale hairline. Like the rebate
        // of a real frame, the moulding covers the very edge of what is inside.
        style={{ inset: `calc(${cm(g.profile.face)} - 1px)`, background: g.mounted ? `${GRAIN}, #fbfaf6` : '#24211d' }}
      >
        {g.mounted ? (
          <div className="relative" style={{ width: cm(g.windowW + 2 * BEVEL_CM), height: cm(g.windowH + 2 * BEVEL_CM) }}>
            {SIDES.map(side => (
              <div key={side} style={bevelStyle(side, light)} />
            ))}
            <div className="absolute" style={{ inset: cm(BEVEL_CM) }}>
              {picture}
            </div>
          </div>
        ) : (
          <div className="absolute inset-0">{picture}</div>
        )}

        {/* The rebate's walls shade the inside, then the glazing: a faint reflection of the
            bright side of the room and a soft sheen. */}
        <div className="absolute inset-0" style={{ boxShadow: `${lip}, inset 0 0 0 1px rgba(0,0,0,0.12)` }} />
        <div
          className="absolute inset-0"
          style={{
            background: [
              `linear-gradient(${light.x < 0 ? 242 : 118}deg, rgba(255,255,255,0) 18%, rgba(255,255,255,0.10) 26%, rgba(255,255,255,0.03) 34%, rgba(255,255,255,0) 44%)`,
              `linear-gradient(${light.x < 0 ? 242 : 118}deg, rgba(255,255,255,0.09) 0%, rgba(255,255,255,0) 16%, rgba(255,255,255,0) 80%, rgba(255,255,255,0.04) 100%)`,
            ].join(', '),
          }}
        />
      </div>
      {SIDES.map(side => (
        <div key={side} style={mouldingStyle(frame, side, light, g.profile.face)} />
      ))}
      {roomLight}
    </div>
  )
}

const WALL = 'linear-gradient(180deg, #f5f3ef 0%, #efece7 100%)'
// Daylight falling across the wall from the upper left.
const WALL_LIGHT = 'radial-gradient(120% 90% at 18% 8%, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 60%)'

function RoomScene({
  room,
  g,
  shown,
  ready,
  onLoad,
  children,
}: {
  room: Room
  g: Geometry
  /** Whether this room is the one on screen; the others wait underneath, loading. */
  shown: boolean
  /** The photo has loaded; until then the picture is held back so the two appear together. */
  ready: boolean
  onLoad: () => void
  children?: React.ReactNode
}) {
  // The photo fills the panel's height and is slid sideways so the picture is centred,
  // without showing past either edge of the photo.
  const stageW = `calc(100cqh * 3 / 2)`
  const pos = hangPosition(room, g.outerW, g.outerH)
  return (
    <div
      aria-hidden={!shown}
      className={`absolute inset-0 [container-type:size] transition-opacity duration-200 ${shown ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
    >
      <div
        className="absolute top-0 h-full"
        style={{
          width: stageW,
          left: `clamp(calc(100cqw - ${stageW}), calc(50cqw - ${room.hang.x} * ${stageW}), 0px)`,
          ['--cm' as string]: `calc(${stageW} / ${room.widthCm})`,
        }}
      >
        <Image
          src={room.image}
          alt=""
          fill
          placeholder="blur"
          className="object-cover"
          sizes="(min-width: 768px) 60vw, 150vw"
          onLoad={onLoad}
        />
        {children && (
          <div
            className={`absolute transition-opacity duration-200 ${ready ? 'opacity-100' : 'opacity-0'}`}
            style={{ left: cm(pos.left), top: cm(pos.top) }}
          >
            {children}
          </div>
        )}
      </div>
    </div>
  )
}

export default function FramePreview({ image, size, frame, mount = false, aspectRatio, trim, view: fixedView, panelRatio = PANEL_RATIO }: Props) {
  const [chosenView, setView] = useState<View>('close')
  // The room asked for, and the last one whose photo was ready. A room stays on screen until
  // the next one's photo has loaded, so the picture and its room always arrive together.
  const [roomIndex, setRoomIndex] = useState(0)
  const [lastShown, setLastShown] = useState(0)
  const [loaded, setLoaded] = useState<ReadonlySet<string>>(() => new Set())
  const view = fixedView ?? chosenView
  const src = urlFor(image).width(1600).url()
  const region = useDeliveryRegion()
  const g = geometry(size, frame, mount, aspectRatio, region)
  const shownIndex = loaded.has(ROOMS[roomIndex].key) ? roomIndex : lastShown
  const room = ROOMS[shownIndex]

  // Close-up: the scene is sized around the picture, so every size fills the panel.
  const closeH = Math.max(g.outerH / 0.64, g.outerW / 0.7 / panelRatio)
  const closeW = closeH * panelRatio
  const inRoom = view === 'room'

  const turn = (step: number) => {
    setLastShown(shownIndex)
    setRoomIndex((roomIndex + step + ROOMS.length) % ROOMS.length)
  }
  const markLoaded = (key: string) => setLoaded(prev => (prev.has(key) ? prev : new Set(prev).add(key)))
  // Rooms to keep loading: the one on screen, the one asked for, and its neighbours either side,
  // so the next click is usually instant. In the close-up, just the first room, ready to go.
  const near = (i: number) => (i + ROOMS.length) % ROOMS.length
  const layers = inRoom
    ? [...new Set([shownIndex, roomIndex, near(roomIndex - 1), near(roomIndex + 1)])]
    : [0]

  return (
    <div
      className="relative w-full overflow-hidden"
      style={{ aspectRatio: `${panelRatio}`, containerType: 'inline-size', background: WALL }}
    >
      {layers.map(i => {
        const r = ROOMS[i]
        const shown = inRoom && i === shownIndex
        return (
          <RoomScene key={r.key} room={r} g={g} shown={shown} ready={loaded.has(r.key)} onLoad={() => markLoaded(r.key)}>
            {inRoom && (shown || i === roomIndex) && (
              <Print
                src={src}
                g={g}
                frame={frame}
                light={LIGHT[r.light]}
                tint={r.tint}
                aspectRatio={aspectRatio}
                trim={trim}
                sizes="(min-width: 1024px) 200px, 40vw"
              />
            )}
          </RoomScene>
        )
      })}
      {!inRoom && (
        <>
          <div className="absolute inset-0" style={{ background: WALL_LIGHT }} />
          <div
            className="absolute inset-0 flex items-center justify-center"
            style={{ ['--cm' as string]: `calc(100cqw / ${closeW.toFixed(2)})`, paddingBottom: '6%' }}
          >
            <Print
              src={src}
              g={g}
              frame={frame}
              light={LIGHT.left}
              aspectRatio={aspectRatio}
              trim={trim}
              sizes="(min-width: 1024px) 420px, 75vw"
            />
          </div>
        </>
      )}

      {!fixedView && (
        <div
          className={`absolute top-3 right-4 flex gap-4 text-[10px] font-mono tracking-widest uppercase ${
            inRoom ? 'rounded-full bg-paper/85 px-3 py-1 backdrop-blur-sm' : ''
          }`}
        >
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

      {inRoom ? (
        <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 pb-2">
          <div className="flex items-center gap-1 rounded-full bg-paper/85 px-1 py-0.5 text-[11px] font-mono tracking-widest uppercase text-ink/80 backdrop-blur-sm">
            <button type="button" onClick={() => turn(-1)} aria-label="Previous room" className="px-2 py-1 hover:text-ink">
              ‹
            </button>
            <span className="min-w-[9rem] text-center" aria-live="polite">
              {room.label} · to scale
            </span>
            <button type="button" onClick={() => turn(1)} aria-label="Next room" className="px-2 py-1 hover:text-ink">
              ›
            </button>
          </div>
        </div>
      ) : (
        <p className="absolute inset-x-0 bottom-3 px-4 text-center text-[11px] font-mono tracking-widest uppercase text-ink/60">
          {g.mounted
            ? mountedFrameLabel(size, region)
              ? `${SIZE_LABEL[size]} · in a ${mountedFrameLabel(size, region)} frame`
              : `${SIZE_LABEL[size]} · image ${mountImageLabel(size)}`
            : SIZE_LABEL[size]}
        </p>
      )}
    </div>
  )
}
