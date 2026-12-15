'use client'

import { useCallback, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import SanityImage from '@/components/ui/SanityImage'
import { useDialog } from '@/components/ui/useDialog'

interface Props {
  src: string
  fullSrc: string
  alt: string
  blurDataURL?: string
}

export default function ZoomableImage({ src, fullSrc, alt, blurDataURL }: Props) {
  const [open, setOpen] = useState(false)
  const overlayRef = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  // Escape, focus and scrolling, as for every overlay. Only ever open after a click, so the
  // portal below never renders on the server.
  useDialog(open, close, overlayRef)

  // Rendered via a portal to <body> so `position: fixed` is relative to the
  // viewport, not the transformed PageTransition wrapper it's nested inside.
  const overlay = (
    <div
      className="fixed inset-0 z-[70] bg-ink/95 flex items-center justify-center p-4 sm:p-10 cursor-zoom-out"
      ref={overlayRef}
      onClick={() => setOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label={alt}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={fullSrc}
        alt={alt}
        className="max-w-full max-h-full object-contain select-none"
        onClick={e => e.stopPropagation()}
      />
      <button
        type="button"
        onClick={() => setOpen(false)}
        className="absolute top-5 right-6 text-paper text-xs font-mono tracking-widest uppercase hover:opacity-60 transition-opacity"
      >
        ✕ Close
      </button>
    </div>
  )

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="block w-full cursor-zoom-in"
        aria-label={`Expand ${alt}`}
      >
        <SanityImage
          src={src}
          alt={alt}
          width={2400}
          height={0}
          quality={90}
          priority
          sizes="(max-width: 1024px) 100vw, 50vw"
          className="w-full h-auto"
          style={{ height: 'auto' }}
          {...(blurDataURL ? { placeholder: 'blur' as const, blurDataURL } : {})}
        />
      </button>

      {open && createPortal(overlay, document.body)}
    </>
  )
}
