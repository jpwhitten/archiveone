'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import FramePreview from './FramePreview'
import { setDeliveryRegion, useDeliveryRegion } from './useDeliveryRegion'
import { usePrintChoice } from './PrintChoice'
import { useCart } from '@/components/cart/CartContext'
import { cartItemKey, variantLabel } from '@/lib/types'
import { DELIVERY_ESTIMATE } from '@/lib/site'
import { mountImageLabel, mountedFrameLabel } from '@/lib/mount'
import { FRAME_KINDS, FRAME_KIND_NAME, PRINT_SIZES as SIZES, familiesOf, frameColour, frameKind, frameStyleFor, sizeFamily, type FrameColour, type FrameKind, type SizeFamily } from '@/lib/print-options'
import { cropAxis, cropLoss, sheetRatio, usesCrop } from '@/lib/print-crop'
import type { Photo } from '@/lib/types'

interface Props {
  photo: Photo
}

const COLOURS: FrameColour[] = ['Black', 'White', 'Natural', 'Silver', 'Gold']
const SWATCH: Record<FrameColour, string> = {
  Black: '#1f1f1f',
  White: '#f6f5f2',
  Natural: '#d7ba8a',
  Silver: 'linear-gradient(135deg, #eef0f1, #a3a7ab)',
  Gold: 'linear-gradient(135deg, #f1dfa6, #b08d47)',
}

/** What the visitor is looking at, by frame kind and region (the frames are made near them). */
function frameNote(kind: FrameKind, region: 'na' | 'world'): string {
  if (kind === 'metal') return 'Slim aluminium, 1.1 cm wide. Made in the US, for delivery to North America only.'
  if (kind === 'gallery') {
    return region === 'na'
      ? 'Shown as made for North America: solid oak, 1.8 cm wide and 2.6 cm deep, with real glass.'
      : 'Shown as made for delivery outside North America: a deep box frame, 2 cm wide and 3.3 cm off the wall.'
  }
  return region === 'na'
    ? 'Shown as made for North America: a slim 1.4 cm frame.'
    : 'Shown as made for delivery outside North America: a 2 cm frame.'
}

const FAMILY_NAME: Record<SizeFamily, string> = { a: 'A sizes', square: 'Square', '3:2': '3:2' }

/** "3:2 · the whole photo" or "A sizes · about 6% trimmed top and bottom". */
function familyCaption(family: SizeFamily, imageRatio?: number) {
  const sheet = imageRatio ? sheetRatio(imageRatio, family) : undefined
  const loss = imageRatio && sheet ? cropLoss(imageRatio, sheet) : 0
  if (!imageRatio || !sheet || loss < 0.01) return `${FAMILY_NAME[family]} · the whole photo`
  const edges = cropAxis(imageRatio, sheet) === 'x' ? 'at the sides' : 'top and bottom'
  return `${FAMILY_NAME[family]} · about ${Math.round(loss * 100)}% trimmed ${edges}`
}

export default function PrintSelector({ photo }: Props) {
  const { variants, size, frame, mount, variant, mountedVariant, mountExtra, setSize, setFrame, setWantsMount } = usePrintChoice()
  const { addItem, openCart, items } = useCart()
  const region = useDeliveryRegion()

  const isSoldOut = photo.editionSize != null && photo.editionSold >= photo.editionSize
  const inCart = items.some(i => cartItemKey(i) === cartItemKey({ photoId: photo._id, size, frame, mount }))

  const sizes = photo.variants?.map(v => v.size)
  const trim = usesCrop(size, photo.imageAspectRatio, sizes) ? photo.printTrim : undefined
  const availableSizes = SIZES.filter(s => variants.some(v => v.size === s))
  // A photo sold in more than one family (a 3:2 photo in 3:2 and A sizes) shows each as its own row.
  const sizeGroups = familiesOf(sizes)
    .map(family => ({ family, sizes: availableSizes.filter(s => sizeFamily(s) === family) }))
    .filter(group => group.sizes.length > 0)
  // The frame is picked as a kind, then a colour; both offer only what is sold at this size here.
  const atSize = variants.filter(v => v.size === size)
  const kind = frameKind(frame)
  const kinds = FRAME_KINDS.filter(k => atSize.some(v => frameKind(v.frame) === k))
  const colours = COLOURS.filter(c => atSize.some(v => frameKind(v.frame) === kind && frameColour(v.frame) === c))
  const pickKind = (k: FrameKind) =>
    setFrame(frameStyleFor(k, frameColour(frame)) ?? atSize.find(v => frameKind(v.frame) === k)?.frame ?? frame)

  // On small screens the Add to cart button starts well below the first screen, so until it
  // scrolls into view a slim bar at the foot of the window offers the same thing.
  const options = useRef<HTMLDivElement>(null)
  const buyButton = useRef<HTMLButtonElement>(null)
  const [buttonBelow, setButtonBelow] = useState(false)
  useEffect(() => {
    let frame = 0
    // Measured rather than observed: a jump straight from the foot of the page to the top
    // never passes "in view", so an intersection observer would miss it.
    const measure = () => {
      const button = buyButton.current
      if (button) setButtonBelow(button.getBoundingClientRect().top >= window.innerHeight)
    }
    const schedule = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(measure)
    }
    schedule()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [])

  function handleAddToCart() {
    if (!variant) return
    addItem({
      photoId: photo._id,
      photoTitle: photo.title,
      photoSlug: photo.slug.current,
      photoImage: photo.image,
      size,
      frame,
      ...(mount ? { mount: true } : {}),
      price: variant.price,
      stripePriceId: variant.stripePriceId,
      quantity: 1,
    })
    openCart()
  }

  return (
    <div ref={options} className="scroll-mt-24 space-y-8">
      {/* On small screens this preview lives in the picture area at the top of the page. */}
      <div className="hidden md:block">
        <FramePreview image={photo.image} size={size} frame={frame} mount={mount} aspectRatio={photo.imageAspectRatio} trim={trim} />
      </div>

      <div>
        <p className="text-xs font-mono tracking-widest uppercase text-ink/60 mb-3">Size</p>
        <div className="space-y-4">
          {sizeGroups.map(group => (
            <div key={group.family}>
              {sizeGroups.length > 1 && (
                <p className="text-xs font-mono text-ink/60 mb-2">{familyCaption(group.family, photo.imageAspectRatio)}</p>
              )}
              <div className="flex gap-2 flex-wrap">
                {group.sizes.map(s => (
                  <button
                    key={s}
                    onClick={() => setSize(s)}
                    className={`px-4 py-2 text-sm font-mono border transition-colors ${
                      size === s ? 'border-ink bg-ink text-paper' : 'border-ink/20 hover:border-ink'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <p className="text-xs font-mono tracking-widest uppercase text-ink/60 mb-3">Frame</p>
        <div className="flex gap-2 flex-wrap">
          {kinds.map(k => (
            <button
              key={k}
              onClick={() => pickKind(k)}
              className={`px-4 py-2 text-sm font-mono border transition-colors ${
                kind === k ? 'border-ink bg-ink text-paper' : 'border-ink/20 hover:border-ink'
              }`}
            >
              {FRAME_KIND_NAME[k]}
            </button>
          ))}
        </div>
        {kind !== 'unframed' && colours.length > 0 && (
          <div className="flex gap-2 flex-wrap mt-3" role="group" aria-label="Frame colour">
            {colours.map(c => (
              <button
                key={c}
                onClick={() => setFrame(frameStyleFor(kind, c) ?? frame)}
                aria-pressed={frameColour(frame) === c}
                className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-mono border transition-colors ${
                  frameColour(frame) === c ? 'border-ink' : 'border-ink/20 hover:border-ink'
                }`}
              >
                <span aria-hidden className="h-3 w-3 rounded-full border border-ink/20" style={{ background: SWATCH[c] }} />
                {c}
              </button>
            ))}
          </div>
        )}
        {/* Frames are made near the customer, and North America's maker uses a slimmer moulding.
            The region is a guess from the visitor's location, so it can be changed here or in the footer. */}
        {kind !== 'unframed' && (
          <p className="text-xs font-mono text-ink/60 mt-3 leading-relaxed">
            {frameNote(kind, region)}{' '}
            <button
              type="button"
              onClick={() => setDeliveryRegion(region === 'na' ? 'world' : 'na')}
              className="underline underline-offset-4 hover:opacity-50 transition-opacity"
            >
              {region === 'na' ? 'Delivering elsewhere?' : 'Delivering to North America?'}
            </button>
          </p>
        )}
      </div>

      {mountedVariant && (
        <div>
          <p className="text-xs font-mono tracking-widest uppercase text-ink/60 mb-3">Mount</p>
          <div className="flex gap-2 flex-wrap">
            {[false, true].map(option => (
              <button
                key={String(option)}
                onClick={() => setWantsMount(option)}
                aria-pressed={mount === option}
                className={`px-4 py-2 text-sm font-mono border transition-colors ${
                  mount === option ? 'border-ink bg-ink text-paper' : 'border-ink/20 hover:border-ink'
                }`}
              >
                {option
                  ? `White mount${mountExtra > 0 ? ` +£${(mountExtra / 100).toFixed(mountExtra % 100 === 0 ? 0 : 2)}` : ''}`
                  : 'No mount'}
              </button>
            ))}
          </div>
          <p className="text-xs font-mono text-ink/60 mt-3 leading-relaxed">
            {mount
              ? mountedFrameLabel(size, region)
                ? `The picture stays ${size} cm, nothing cropped; the white mount takes the frame to ${mountedFrameLabel(size, region)}.`
                : `The frame stays ${sizeFamily(size) === 'a' ? size : `${size} cm`}; the image shows at about ${mountImageLabel(size)} inside a white mount.`
              : 'The print fills the frame, edge to edge.'}
          </p>
        </div>
      )}

      <div>
        {variant && (
          <p className="text-2xl font-mono">£{(variant.price / 100).toFixed(2)}</p>
        )}
        <p className="text-xs font-mono text-ink/60 mt-1">
          {photo.editionSize
            ? `Edition ${photo.editionSold + 1} of ${photo.editionSize}`
            : 'Open edition'}
        </p>
      </div>

      <div>
        <button
          ref={buyButton}
          onClick={handleAddToCart}
          disabled={!variant || isSoldOut}
          className="w-full py-4 text-sm font-mono tracking-widest uppercase bg-ink text-paper hover:bg-ink/80 disabled:bg-ink/20 disabled:cursor-not-allowed transition-colors"
        >
          {isSoldOut ? 'Sold Out' : inCart ? 'Add Another' : 'Add to Cart'}
        </button>
        <p className="mt-3 text-center text-xs text-ink/60">
          Free delivery · most orders arrive within {DELIVERY_ESTIMATE}.{' '}
          <Link href="/delivery" className="underline underline-offset-4 hover:opacity-50 transition-opacity">
            Details
          </Link>
        </p>
      </div>

      {/* In <body>, so it is pinned to the window rather than to the page's entry animation */}
      {buttonBelow && variant && !isSoldOut &&
        createPortal(
          <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-4 border-t border-ink/10 bg-paper px-6 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">
            <button
              type="button"
              onClick={() => options.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              className="min-w-0 flex-1 text-left"
              aria-label={`${variantLabel({ size, frame, mount })}, £${(variant.price / 100).toFixed(2)}. Change size or frame`}
            >
              <span className="block font-mono text-base leading-tight">£{(variant.price / 100).toFixed(2)}</span>
              <span className="block truncate text-xs text-ink/60">
                {variantLabel({ size, frame, mount })} · <span className="underline underline-offset-2">Change</span>
              </span>
            </button>
            <button
              type="button"
              onClick={handleAddToCart}
              className="shrink-0 bg-ink px-6 py-3 text-xs font-mono tracking-widest uppercase text-paper"
            >
              {inCart ? 'Add another' : 'Add to cart'}
            </button>
          </div>,
          document.body
        )}
    </div>
  )
}
