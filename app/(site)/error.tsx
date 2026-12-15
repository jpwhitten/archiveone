'use client' // Error boundaries must be Client Components

import { useEffect } from 'react'
import Link from 'next/link'

// Shown inside the site's header and footer when a page fails to load, most often because
// Sanity did not answer. The cart and wishlist keep working around it.
export default function ErrorPage({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string }
  unstable_retry: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-6 py-20">
      <div className="max-w-md text-center">
        <div className="relative mx-auto mb-10 h-14 w-14" aria-hidden="true">
          <div className="absolute inset-0 border border-ink" />
          <div className="absolute inset-2 border border-ink/30" />
        </div>
        <p className="text-xs font-mono tracking-widest uppercase text-ink/60">Something went wrong</p>
        <h1 className="mt-4 mb-3 text-2xl font-sans">This page didn’t develop</h1>
        <p className="mb-10 text-sm font-mono leading-relaxed text-ink/60">
          It couldn’t be loaded just now. Try again in a moment — your cart is safe.
        </p>
        <div className="flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => unstable_retry()}
            className="border border-ink px-7 py-3 text-xs font-mono tracking-widest uppercase transition-colors hover:bg-ink hover:text-paper"
          >
            Try again
          </button>
          <Link href="/" className="px-7 py-3 text-xs font-mono tracking-widest uppercase transition-opacity hover:opacity-50">
            Home
          </Link>
        </div>
        {error.digest && <p className="mt-10 text-[10px] font-mono text-ink/40">Ref {error.digest}</p>}
      </div>
    </div>
  )
}
