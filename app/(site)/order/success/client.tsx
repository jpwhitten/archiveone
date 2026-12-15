'use client'

import { useEffect } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { useCart } from '@/components/cart/CartContext'
import { isSessionId, orderStatusPath } from '@/lib/order-status'

export default function OrderSuccessClient() {
  const params = useSearchParams()
  const sessionId = params.get('session_id')
  const { clearCart } = useCart()

  useEffect(() => {
    clearCart()
  }, [clearCart])

  return (
    <div className="min-h-screen flex items-center justify-center px-6">
      <div className="max-w-md text-center">
        <div className="relative w-16 h-16 mx-auto mb-8">
          <div className="absolute inset-0 border border-ink" />
          <div className="absolute inset-2 border border-ink" />
        </div>
        <h1 className="text-2xl font-sans mb-4">Thank you</h1>
        <p className="text-sm font-mono text-ink/60 leading-relaxed mb-2">
          Your order has been received. You&apos;ll get a confirmation email shortly.
        </p>
        <p className="text-sm font-mono text-ink/60 mb-8">
          Each print is fulfilled individually — expect a shipping notification within 3–5 business days.
        </p>
        {sessionId && (
          <p className="text-xs font-mono text-ink/60 mb-8">
            Order ref: {sessionId.slice(-8).toUpperCase()}
          </p>
        )}
        <div className="flex flex-col items-center gap-5">
          {sessionId && isSessionId(sessionId) && (
            <Link
              href={orderStatusPath(sessionId)}
              className="inline-block text-xs font-mono tracking-widest uppercase border border-ink px-8 py-3 hover:bg-ink hover:text-paper transition-colors"
            >
              View your order
            </Link>
          )}
          <Link
            href="/shop"
            className="text-xs font-mono tracking-widest uppercase underline underline-offset-4 hover:opacity-50 transition-opacity"
          >
            Continue browsing
          </Link>
        </div>
      </div>
    </div>
  )
}
