import type { StaticImageData } from 'next/image'
import living from '@/public/rooms/living.webp'
import hallway from '@/public/rooms/hallway.webp'
import bedroom from '@/public/rooms/bedroom.webp'
import study from '@/public/rooms/study.webp'
import dining from '@/public/rooms/dining.webp'
import snug from '@/public/rooms/snug.webp'
import gallery from '@/public/rooms/gallery.webp'

/** Where a room's main light comes from, seen from the camera. */
export type LightFrom = 'left' | 'right' | 'top'

export interface Room {
  key: string
  label: string
  image: StaticImageData
  /** Real width of the wall the photo shows, in cm: sets the scale prints are drawn at. */
  widthCm: number
  /** Where pictures hang, as fractions of the photo's width and height. */
  hang: {
    x: number
    /** Preferred centre of the picture. */
    y: number
    /** Lowest the picture's bottom edge may go (above furniture), and highest its top may go. */
    maxBottom: number
    minTop: number
  }
  light: LightFrom
  /**
   * The colour of the room's light where pictures hang, on the left and right of that spot.
   * Laid over the frame and print with a multiply blend, so they take on the room's light.
   */
  tint: [string, string]
}

// Each photo is 3:2. The widths come from furniture of known size in the shot (a three-seat
// sofa ~210 cm, a console table ~140 cm, a king-size headboard ~170 cm, a desk ~140 cm).
export const ROOMS: Room[] = [
  {
    key: 'living',
    label: 'Living room',
    image: living,
    widthCm: 240,
    hang: { x: 0.506, y: 0.39, maxBottom: 0.63, minTop: 0.05 },
    light: 'left',
    tint: ['#eeedec', '#dcd9d2'],
  },
  {
    key: 'hallway',
    label: 'Hallway',
    image: hallway,
    widthCm: 192,
    hang: { x: 0.5, y: 0.38, maxBottom: 0.7, minTop: 0.04 },
    light: 'right',
    tint: ['#d6c8b8', '#e4ded8'],
  },
  {
    key: 'bedroom',
    label: 'Bedroom',
    image: bedroom,
    widthCm: 279,
    hang: { x: 0.5, y: 0.42, maxBottom: 0.66, minTop: 0.05 },
    light: 'left',
    tint: ['#ddd7d4', '#d3cac3'],
  },
  {
    key: 'study',
    label: 'Study',
    image: study,
    widthCm: 181,
    hang: { x: 0.45, y: 0.38, maxBottom: 0.62, minTop: 0.04 },
    light: 'left',
    tint: ['#eef0f5', '#d4d2d1'],
  },
  {
    key: 'dining',
    label: 'Dining room',
    image: dining,
    widthCm: 307,
    hang: { x: 0.506, y: 0.52, maxBottom: 0.72, minTop: 0.24 },
    light: 'top',
    tint: ['#dbcec1', '#d2bea7'],
  },
  {
    key: 'snug',
    label: 'Snug',
    image: snug,
    widthCm: 366,
    hang: { x: 0.566, y: 0.3, maxBottom: 0.7, minTop: 0.04 },
    light: 'right',
    tint: ['#504c39', '#716e59'],
  },
  {
    key: 'gallery',
    label: 'Gallery wall',
    image: gallery,
    widthCm: 427,
    hang: { x: 0.5, y: 0.29, maxBottom: 0.75, minTop: 0.03 },
    light: 'top',
    tint: ['#f7f6f3', '#f7f6f3'],
  },
]

const ROOM_RATIO = 3 / 2

/** Height of the wall a room's photo shows, in cm. */
export function roomHeightCm(room: Room): number {
  return room.widthCm / ROOM_RATIO
}

/**
 * Where a picture of the given outer size hangs in a room, in cm from the photo's top-left:
 * at the room's preferred height, moved up to clear furniture and down to clear the ceiling
 * (clearing furniture wins when both can't be met).
 */
export function hangPosition(room: Room, outerW: number, outerH: number): { left: number; top: number } {
  const h = roomHeightCm(room)
  let centre = room.hang.y * h
  centre = Math.min(centre, room.hang.maxBottom * h - outerH / 2)
  centre = Math.max(centre, room.hang.minTop * h + outerH / 2)
  centre = Math.min(centre, room.hang.maxBottom * h - outerH / 2)
  return { left: room.hang.x * room.widthCm - outerW / 2, top: centre - outerH / 2 }
}
