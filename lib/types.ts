export interface SanityImage {
  _type: 'image'
  asset: { _ref: string; _type: 'reference' }
  hotspot?: { x: number; y: number }
}

export interface PrintVariant {
  _key: string
  size: 'A4' | 'A3' | 'A2' | 'A1' | '20×20' | '30×30' | '40×40' | '50×50'
  frame: 'Unframed' | 'Black' | 'White' | 'Natural'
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
  description?: string
  location?: string
  collections?: Collection[]
  featured: boolean
  forSale: boolean
  editionSize?: number
  editionSold: number
  variants?: PrintVariant[]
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

export function cartItemKey(item: Pick<CartItem, 'photoId' | 'size' | 'frame' | 'mount'>): string {
  return `${item.photoId}-${item.size}-${item.frame}${item.mount ? '-mount' : ''}`
}

/** "A3 · Black · Mount" — how a variant is written in the cart, emails and order records. */
export function variantLabel(v: { size?: string; frame?: string; mount?: boolean }): string {
  return [v.size, v.frame, v.mount ? 'Mount' : ''].filter(Boolean).join(' · ')
}
