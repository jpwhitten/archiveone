'use client'

import { useEffect, useRef, useState } from 'react'
import { useCart } from '@/components/cart/CartContext'
import CartItem from '@/components/cart/CartItem'
import { useDialog } from '@/components/ui/useDialog'
import { isSoldOut } from '@/lib/sold-out'
import { formatPrice } from '@/lib/price'
import LocalPrice from '@/components/shop/LocalPrice'
import { cartItemKey } from '@/lib/types'

export default function CartDrawer() {
  const { items, isOpen, closeCart, total, count, setPrices } = useCart()
  const soldOut = isSoldOut()
  const [checkoutError, setCheckoutError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const panel = useRef<HTMLDivElement>(null)

  useDialog(isOpen, closeCart, panel)

  // Coming back from Stripe with the Back button can restore this page exactly as it was left,
  // button still busy. Let it be pressed again.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) setPending(false) }
    window.addEventListener('pageshow', onShow)
    return () => window.removeEventListener('pageshow', onShow)
  }, [])

  async function handleCheckout() {
    if (soldOut || pending) return
    setCheckoutError(null)
    setPending(true)
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map(i => ({ photoId: i.photoId, stripePriceId: i.stripePriceId, quantity: i.quantity, price: i.price })),
          returnPath: window.location.pathname,
          attemptId: crypto.randomUUID(),
        }),
      })
      const { url, error, prices } = await res.json()
      if (url) {
        window.location.assign(url) // Stripe is another site: a full page load, not a client route
        return
      }
      if (Array.isArray(prices)) setPrices(prices)
      setCheckoutError(error || 'Checkout could not be started. Please try again.')
    } catch {
      setCheckoutError('Checkout could not be started. Please try again.')
    }
    setPending(false)
  }

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-ink/30 z-40 backdrop-blur-sm"
          onClick={closeCart}
          aria-hidden="true"
        />
      )}

      {/* The shadow belongs to the open drawer only: left on while closed, it spills back onto
          the right edge of every page. Closed, the drawer is also taken out of the tab order. */}
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-title"
        tabIndex={-1}
        inert={!isOpen}
        className={`fixed top-0 right-0 h-full w-full max-w-sm bg-paper z-50 flex flex-col transition-transform duration-300 outline-none ${isOpen ? 'translate-x-0 shadow-2xl' : 'translate-x-full'}`}
      >
        <div className="flex items-center justify-between px-6 py-5 border-b border-ink/10">
          <h2 id="cart-title" className="text-xs font-mono tracking-widest uppercase">Cart ({count})</h2>
          <button onClick={closeCart} className="text-ink/60 hover:text-ink transition-colors text-xs font-mono" aria-label="Close cart">✕ Close</button>
        </div>

        <div className="flex-1 overflow-y-auto px-6">
          {items.length === 0 ? (
            <p className="text-sm font-mono text-ink/60 text-center py-12">Your cart is empty</p>
          ) : (
            items.map(item => (
              <CartItem key={cartItemKey(item)} item={item} />
            ))
          )}
        </div>

        {items.length > 0 && (
          <div className="px-6 py-6 border-t border-ink/10">
            <div className="flex justify-between mb-4">
              <span className="text-sm font-mono">Total</span>
              <span className="text-right text-sm font-mono">
                {formatPrice(total)}
                <LocalPrice pence={total} explain className="block text-[11px] text-ink" />
              </span>
            </div>
            {checkoutError && (
              <p role="alert" className="mb-4 text-xs leading-relaxed text-red-700">{checkoutError}</p>
            )}
            <button
              onClick={handleCheckout}
              disabled={soldOut || pending}
              aria-busy={pending}
              className="w-full py-4 bg-ink text-paper text-xs font-mono tracking-widest uppercase hover:bg-ink/80 transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-ink"
            >
              {soldOut ? 'Sold out' : pending ? 'Opening checkout…' : 'Checkout'}
            </button>
            <p className="text-xs font-mono text-ink/60 text-center mt-3">
              {soldOut ? 'Sold out — checkout is disabled.' : 'Free delivery · Secure checkout via Stripe'}
            </p>
          </div>
        )}
      </div>
    </>
  )
}
