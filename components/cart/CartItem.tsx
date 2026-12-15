'use client'

import SanityImage from '@/components/ui/SanityImage'
import { urlFor } from '@/lib/sanity/image'
import { cartItemKey, variantLabel } from '@/lib/types'
import { useCart } from './CartContext'
import { MAX_QUANTITY } from '@/lib/checkout'
import { formatPrice } from '@/lib/price'
import type { CartItem as CartItemType } from '@/lib/types'

export default function CartItem({ item }: { item: CartItemType }) {
  const { setQuantity, removeItem } = useCart()
  const src = urlFor(item.photoImage).width(120).height(120).fit('crop').url()
  const key = cartItemKey(item)
  const lineTotal = item.price * item.quantity

  return (
    <div className="flex gap-4 py-4 border-b border-ink/10">
      <div className="relative w-16 h-16 flex-shrink-0 bg-mist">
        <SanityImage src={src} alt="" fill className="object-cover" sizes="64px" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-sans truncate">{item.photoTitle}</p>
        <p className="text-xs font-mono text-ink/60 mt-0.5">{variantLabel(item)}</p>

        <div className="flex items-center gap-3 mt-2">
          <div className="flex items-center border border-ink/15">
            <button
              onClick={() => setQuantity(key, item.quantity - 1)}
              className="w-6 h-6 flex items-center justify-center text-ink/60 hover:text-ink transition-colors"
              aria-label={`Decrease quantity of ${item.photoTitle}`}
            >
              −
            </button>
            <span className="w-6 text-center text-xs font-mono">{item.quantity}</span>
            <button
              onClick={() => setQuantity(key, item.quantity + 1)}
              disabled={item.quantity >= MAX_QUANTITY}
              className="w-6 h-6 flex items-center justify-center text-ink/60 hover:text-ink transition-colors disabled:opacity-30 disabled:hover:text-ink/60"
              aria-label={`Increase quantity of ${item.photoTitle}`}
            >
              +
            </button>
          </div>
          <span className="text-xs font-mono">{formatPrice(lineTotal)}</span>
        </div>
      </div>
      <button
        onClick={() => removeItem(key)}
        className="text-ink/60 hover:text-ink transition-colors text-xs font-mono self-start"
        aria-label={`Remove ${item.photoTitle} from cart`}
      >
        ✕
      </button>
    </div>
  )
}
