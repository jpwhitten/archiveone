import { withinMaxSize } from '@/lib/print-options'

// Checking a basket before it goes to Stripe. The browser sends what is in its cart, but
// nothing it sends is trusted: every line is matched against the photo as it is in Sanity now.

/** The most of one print anyone can buy in one go. */
export const MAX_QUANTITY = 10
/** The most separate lines in one basket. */
export const MAX_LINES = 20

export interface CheckoutLine {
  photoId: string
  stripePriceId: string
  quantity: number
  /** Pence, as the cart showed it. */
  price?: number
}

export interface CheckoutRequest {
  lines: CheckoutLine[]
  /** Where to send the shopper if they leave Stripe without paying. */
  returnPath: string
  /** One per press of the checkout button, so a repeated request makes no second session. */
  attemptId?: string
}

/** The photo as Sanity has it, with only what the checks need. */
export interface PhotoForCheckout {
  _id: string
  title: string
  forSale?: boolean
  editionSize?: number | null
  editionSold?: number | null
  maxSize?: string | null
  variants?: { stripePriceId?: string; size: string; frame?: string; mount?: boolean; price: number }[] | null
}

export type CheckoutProblem =
  | { kind: 'invalid'; message: string }
  | { kind: 'unavailable'; message: string }
  | { kind: 'prices-changed'; message: string; prices: { stripePriceId: string; price: number }[] }

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

/** A same-site path, never another site's address ("//evil.example" included). */
export function safeReturnPath(value: unknown): string {
  return typeof value === 'string' && /^\/(?![/\\])[^\s]*$/.test(value) && value.length <= 300 ? value : '/shop'
}

/** Reads the request body, or says what is wrong with it. */
export function parseCheckoutRequest(body: unknown): CheckoutRequest | CheckoutProblem {
  const invalid = (message: string): CheckoutProblem => ({ kind: 'invalid', message })
  if (!isRecord(body) || !Array.isArray(body.items)) return invalid('No items')
  if (body.items.length === 0) return invalid('No items')
  if (body.items.length > MAX_LINES) return invalid(`A basket can hold at most ${MAX_LINES} different prints.`)

  const lines: CheckoutLine[] = []
  for (const raw of body.items) {
    if (!isRecord(raw) || typeof raw.photoId !== 'string' || typeof raw.stripePriceId !== 'string' || !raw.stripePriceId) {
      return invalid('Your cart could not be read. Please remove the items and add them again.')
    }
    const quantity = typeof raw.quantity === 'number' && Number.isInteger(raw.quantity) ? raw.quantity : 1
    if (quantity < 1 || quantity > MAX_QUANTITY) {
      return invalid(`You can buy up to ${MAX_QUANTITY} of each print at a time.`)
    }
    lines.push({
      photoId: raw.photoId,
      stripePriceId: raw.stripePriceId,
      quantity,
      ...(typeof raw.price === 'number' ? { price: raw.price } : {}),
    })
  }

  const attemptId = typeof body.attemptId === 'string' && /^[A-Za-z0-9-]{8,64}$/.test(body.attemptId) ? body.attemptId : undefined
  return { lines, returnPath: safeReturnPath(body.returnPath), ...(attemptId ? { attemptId } : {}) }
}

/**
 * Checks every line against its photo: that the price belongs to that photo, that the photo
 * is for sale at that size, and that a limited edition has enough copies left for the whole
 * basket. Returns null when the basket can be bought as it is.
 */
export function checkBasket(lines: CheckoutLine[], photos: PhotoForCheckout[]): CheckoutProblem | null {
  const byId = new Map(photos.map(p => [p._id, p]))
  const wanted = new Map<string, number>()
  const changed: { stripePriceId: string; price: number }[] = []

  for (const line of lines) {
    const photo = byId.get(line.photoId)
    const variant = photo?.variants?.find(v => v.stripePriceId === line.stripePriceId)
    if (!photo || !photo.forSale || !variant) {
      return { kind: 'unavailable', message: `${photo?.title ?? 'A print in your cart'} is no longer available in that option. Remove it from your cart and choose again.` }
    }
    if (!withinMaxSize(variant.size, photo.maxSize)) {
      return { kind: 'unavailable', message: `${photo.title} is no longer available at ${variant.size}. Remove it from your cart and choose another size.` }
    }
    if (line.price != null && line.price !== variant.price) {
      changed.push({ stripePriceId: line.stripePriceId, price: variant.price })
    }
    wanted.set(photo._id, (wanted.get(photo._id) ?? 0) + line.quantity)
  }

  for (const [id, quantity] of wanted) {
    const photo = byId.get(id)!
    if (photo.editionSize == null) continue
    const left = photo.editionSize - (photo.editionSold ?? 0)
    if (left <= 0) return { kind: 'unavailable', message: `${photo.title} is sold out.` }
    if (quantity > left) {
      return { kind: 'unavailable', message: `Only ${left} ${left === 1 ? 'copy' : 'copies'} of ${photo.title} ${left === 1 ? 'is' : 'are'} left. Lower the quantity in your cart and try again.` }
    }
  }

  if (changed.length) {
    return {
      kind: 'prices-changed',
      message: 'A price has changed since you added it to your cart. Your cart now shows the current price — check it and continue.',
      prices: changed,
    }
  }
  return null
}
