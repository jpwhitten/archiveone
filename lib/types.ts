import type { CropRect } from './print-crop'
import type { FrameStyle, PrintSize } from './print-options'

export interface SanityImage {
  _type: 'image'
  asset: { _ref: string; _type: 'reference' }
  hotspot?: { x: number; y: number }
}

export interface PrintVariant {
  _key: string
  size: PrintSize
  frame: FrameStyle
  mount?: boolean // framed only: white mount (mat) around a smaller image
  price: number
  stripePriceId: string
}

export interface Collection {
  _id: string
  title: string
  slug: { current: string }
  description?: string
  coverPhoto?: Photo
}

export interface Photo {
  _id: string
  title: string
  slug: { current: string }
  image: SanityImage
  /** What the photograph shows, for screen readers. */
  alt?: string
  description?: string
  location?: string
  collections?: Collection[]
  featured: boolean
  forSale: boolean
  editionSize?: number
  editionSold: number
  variants?: PrintVariant[]
  /** Largest size this photo may be printed at. Queries already drop larger variants. */
  maxSize?: PrintSize
  /** The part of the photo the print file holds, when its crop has been moved off centre. */
  printTrim?: CropRect
  mockupImages?: SanityImage[]
  imageAspectRatio?: number
  lqip?: string
}

export interface CartItem {
  photoId: string
  photoTitle: string
  photoSlug: string
  photoImage: SanityImage
  size: PrintVariant['size']
  frame: PrintVariant['frame']
  mount?: boolean
  price: number
  stripePriceId: string
  quantity: number
}

/** The text alternative for a photo: its description of what it shows, or else its title. */
export function photoAlt(photo: Pick<Photo, 'title' | 'alt'>): string {
  return photo.alt?.trim() || photo.title
}

export function cartItemKey(item: Pick<CartItem, 'photoId' | 'size' | 'frame' | 'mount'>): string {
  return `${item.photoId}-${item.size}-${item.frame}${item.mount ? '-mount' : ''}`
}

/** "A3 · Black · Mount" — how a variant is written in the cart, emails and order records. */
export function variantLabel(v: { size?: string; frame?: string; mount?: boolean }): string {
  return [v.size, v.frame, v.mount ? 'Mount' : ''].filter(Boolean).join(' · ')
}
