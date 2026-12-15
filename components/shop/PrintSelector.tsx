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
import { formatPrice } from '@/lib/price'
import LocalPrice from './LocalPrice'
import { PAPER_CM, mountImageLabel, mountedFrameLabel } from '@/lib/mount'
import { frameAt, resolveChoice } from '@/lib/print-choice'
import {
  FRAME_KINDS,
  FRAME_KIND_NAME,
  PRINT_SIZES as SIZES,
  familiesOf,
  frameColour,
  frameKind,
  frameStyleFor,
  sizeFamily,
  type FrameColour,
  type FrameKind,
  type FrameStyle,
  type PrintSize,
  type SizeFamily,
} from '@/lib/print-options'
import type { DeliveryRegion } from '@/lib/delivery-region'
import { cropAxis, cropLoss, sheetRatio, usesCrop } from '@/lib/print-crop'
import type { Photo } from '@/lib/types'

interface Props {
  photo: Photo
}

const FAMILY_NAME: Record<SizeFamily, string> = { a: 'A sizes', square: 'Square', '3:2': '3:2', '4:5': '4:5', '3:4': '3:4' }

/** "3:2 · the whole photo" or "A sizes · about 6% trimmed top and bottom". */
function familyCaption(family: SizeFamily, imageRatio?: number) {
  const sheet = imageRatio ? sheetRatio(imageRatio, family) : undefined
  const loss = imageRatio && sheet ? cropLoss(imageRatio, sheet) : 0
  if (!imageRatio || !sheet || loss < 0.01) return `${FAMILY_NAME[family]} · the whole photo`
  const edges = cropAxis(imageRatio, sheet) === 'x' ? 'at the sides' : 'top and bottom'
  return `${FAMILY_NAME[family]} · about ${Math.round(loss * 100)}% trimmed ${edges}`
}

/** "£35" or "£35.50". */
function pounds(pence: number) {
  return `£${(pence / 100).toFixed(pence % 100 === 0 ? 0 : 2)}`
}

/** "A4 · 21 × 29.7 cm" or "20 × 30 cm". */
function sizeDimensions(size: PrintSize) {
  const { w, h } = PAPER_CM[size]
  const cm = `${w} × ${h} cm`
  return sizeFamily(size) === 'a' ? `${size} · ${cm}` : cm
}

function OptionHeading({ id, label, value }: { id: string; label: string; value: string }) {
  return (
    <p id={id} className="text-xs font-mono tracking-widest uppercase text-ink/60 mb-3">
      {label}
      <span className="sr-only">:</span>
      <span className="normal-case tracking-normal text-ink"> · {value}</span>
    </p>
  )
}

function Option({
  selected,
  onSelect,
  detail,
  children,
}: {
  selected: boolean
  onSelect: () => void
  detail?: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`flex min-w-0 flex-col items-center justify-center gap-0.5 border px-2 py-2.5 font-mono transition-colors ${
        selected ? 'border-ink bg-ink text-paper' : 'border-ink/20 hover:border-ink'
      }`}
    >
      <span className="text-sm leading-tight">{children}</span>
      {detail && <span className={`text-[11px] leading-tight ${selected ? 'text-paper/70' : 'text-ink/50'}`}>{detail}</span>}
    </button>
  )
}

// Matches the mouldings drawn in FramePreview.
const COLOURS: FrameColour[] = ['Black', 'White', 'Natural', 'Silver', 'Gold']
const SWATCH: Record<FrameColour, string> = {
  Black: '#1f1f1f',
  White: '#ffffff',
  Natural: '#d7ba8a',
  Silver: 'linear-gradient(135deg, #eef0f1, #a3a7ab)',
  Gold: 'linear-gradient(135deg, #f1dfa6, #b08d47)',
}

function Swatch({ colour }: { colour: FrameColour | null }) {
  if (!colour) {
    return <span aria-hidden className="size-3 shrink-0 border border-dashed border-current opacity-60" />
  }
  return <span aria-hidden className="size-3 shrink-0 border border-ink/30" style={{ background: SWATCH[colour] }} />
}

/** What a kind of frame is, as made for the visitor's region. */
const FRAME_DESCRIPTION: Record<Exclude<FrameKind, 'unframed'>, Record<DeliveryRegion, string>> = {
  classic: { world: 'wood frame', na: 'wood frame' },
  gallery: { world: 'box frame', na: 'oak frame, real glass' },
  metal: { world: 'aluminium frame', na: 'aluminium frame' },
}

/** The note under the frame options: what is shown, sized as made for the visitor's region. */
function frameNote(kind: Exclude<FrameKind, 'unframed'>, region: DeliveryRegion): string {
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

export default function PrintSelector({ photo }: Props) {
  // `variants` holds only what can be delivered to the visitor's region (metal is North America's).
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
  const colour = frameColour(frame)
  const kinds = FRAME_KINDS.filter(k => atSize.some(v => frameKind(v.frame) === k))
  const colours = COLOURS.filter(c => atSize.some(v => frameKind(v.frame) === kind && frameColour(v.frame) === c))
  // A kind keeps the colour already chosen where it has it, else its first.
  const frameOfKind = (k: FrameKind) => {
    const same = frameStyleFor(k, colour)
    return same && atSize.some(v => v.frame === same) ? same : atSize.find(v => frameKind(v.frame) === k)?.frame
  }

  // What each option would cost, so the price can be read before anything is picked.
  // A size shows the full price with the frame and mount chosen (or unframed, where that
  // frame is not made at the size); a frame shows what it adds to the unframed print.
  const plainPrice = (s: PrintSize, f: FrameStyle) =>
    variants.find(v => v.size === s && v.frame === f && !v.mount)?.price
  const sizePrice = (s: PrintSize) => resolveChoice(variants, s, frameAt(variants, s, frame), mount).variant?.price
  const frameExtra = (f: FrameStyle) => {
    const framed = plainPrice(size, f)
    const unframed = plainPrice(size, 'Unframed')
    return framed != null && unframed != null ? framed - unframed : undefined
  }

  // On small screens the Add to cart button starts well below the first screen, so until it
  // scrolls into view a slim bar at the foot of the window offers the same thing.
  const options = useRef<HTMLDivElement>(null)
  const buyButton = useRef<HTMLButtonElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const [buttonBelow, setButtonBelow] = useState(false)

  // On small screens the picture is at the top of the page and the options below it, so once
  // the picture has scrolled away a small preview is pinned under the header while the options
  // are on screen, and each choice can be seen as it is made. Null until measured.
  const [headerBottom, setHeaderBottom] = useState<number | null>(null)
  const [peek, setPeek] = useState(false)
  useEffect(() => {
    let frame = 0
    // Measured rather than observed: a jump straight from the foot of the page to the top
    // never passes "in view", so an intersection observer would miss it.
    // Two thresholds, not one: on phones the window's height changes as the browser's toolbar
    // slides in and out while scrolling, so a single line near the button would flip the bar on
    // and off. It appears once the button has gone below the window, and goes only once the
    // button sits wholly above where the bar would be.
    const measure = () => {
      const button = buyButton.current
      if (!button) return
      const { top, bottom } = button.getBoundingClientRect()
      const barHeight = bar.current?.offsetHeight ?? 80
      setButtonBelow(below =>
        below ? bottom > window.innerHeight - barHeight : top >= window.innerHeight
      )

      const headerEnd = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0
      const gallery = document.getElementById('print-gallery')?.getBoundingClientRect()
      setHeaderBottom(headerEnd)
      // Shown from when the picture has gone under the header until the buy button is about to.
      setPeek(!!gallery && gallery.bottom < headerEnd + 24 && top > headerEnd + 140)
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
      <div role="group" aria-labelledby="size-heading">
        <OptionHeading id="size-heading" label="Size" value={sizeDimensions(size)} />
        <div className="space-y-4">
          {sizeGroups.map(group => (
            <div key={group.family}>
              {sizeGroups.length > 1 && (
                <p className="text-xs font-mono text-ink/60 mb-2">{familyCaption(group.family, photo.imageAspectRatio)}</p>
              )}
              <div className="grid grid-cols-4 gap-2">
                {group.sizes.map(s => {
                  const price = sizePrice(s)
                  return (
                    <Option key={s} selected={size === s} onSelect={() => setSize(s)} detail={price != null ? pounds(price) : undefined}>
                      {s}
                    </Option>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div role="group" aria-labelledby="frame-heading">
        <OptionHeading
          id="frame-heading"
          label="Frame"
          value={kind === 'unframed' ? 'Unframed print' : `${colour} ${FRAME_DESCRIPTION[kind][region]}`}
        />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {kinds.map(k => {
            const f = frameOfKind(k)
            const extra = f ? frameExtra(f) : undefined
            return (
              <Option
                key={k}
                selected={kind === k}
                onSelect={() => f && setFrame(f)}
                detail={k === 'unframed' ? 'Print only' : extra != null ? `+${pounds(extra)}` : undefined}
              >
                {FRAME_KIND_NAME[k]}
              </Option>
            )
          })}
        </div>
        {kind !== 'unframed' && colours.length > 0 && (
          <div role="group" aria-label="Frame colour" className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-2">
            {colours.map(c => {
              const f = frameStyleFor(kind, c)
              const extra = f ? frameExtra(f) : undefined
              return (
                <Option key={c} selected={colour === c} onSelect={() => f && setFrame(f)} detail={extra != null ? `+${pounds(extra)}` : undefined}>
                  <span className="inline-flex items-center gap-2">
                    <Swatch colour={c} />
                    {c}
                  </span>
                </Option>
              )
            })}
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
        <div role="group" aria-labelledby="mount-heading">
          <OptionHeading id="mount-heading" label="Mount" value={mount ? 'White mount' : 'No mount'} />
          <div className="grid grid-cols-2 gap-2">
            {[false, true].map(option => (
              <Option
                key={String(option)}
                selected={mount === option}
                onSelect={() => setWantsMount(option)}
                detail={option ? (mountExtra > 0 ? `+${pounds(mountExtra)}` : undefined) : 'Print to the edge'}
              >
                {option ? 'White mount' : 'No mount'}
              </Option>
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
          <>
            <p className="text-2xl font-mono">{formatPrice(variant.price)}</p>
            <LocalPrice pence={variant.price} explain className="mt-1 block text-xs font-mono" />
          </>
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

      {/* In <body>, so these are pinned to the window rather than to the page's entry animation */}
      {headerBottom != null && variant &&
        createPortal(
          <div
            inert={!peek}
            style={{ top: headerBottom }}
            className={`fixed inset-x-0 z-40 border-b border-ink/10 bg-paper transition-[opacity,transform] duration-200 md:hidden ${
              peek ? 'translate-y-0 opacity-100' : 'pointer-events-none -translate-y-2 opacity-0'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                const gallery = document.getElementById('print-gallery')
                if (gallery) window.scrollTo({ top: gallery.getBoundingClientRect().top + window.scrollY - headerBottom, behavior: 'smooth' })
              }}
              className="flex w-full items-center gap-4 px-6 py-2 text-left"
              aria-label={`${variantLabel({ size, frame, mount })}. See the print larger`}
            >
              {/* Drawn at a normal size and scaled down, so the frame and mount keep their proportions */}
              <span aria-hidden className="relative block size-24 shrink-0 overflow-hidden">
                <span className="absolute left-0 top-0 block w-72 origin-top-left scale-[0.3333]">
                  <FramePreview image={photo.image} size={size} frame={frame} mount={mount} aspectRatio={photo.imageAspectRatio} trim={trim} view="close" panelRatio={1} />
                </span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-mono text-sm leading-tight">{sizeDimensions(size)}</span>
                <span className="mt-1 block truncate text-xs text-ink/60">
                  {frame === 'Unframed' ? 'Unframed' : `${frame} frame`}
                  {mount ? ' · white mount' : ''} · {formatPrice(variant.price)}
                </span>
                <span className="mt-1 block text-xs text-ink/60 underline underline-offset-2">See it larger</span>
              </span>
            </button>
          </div>,
          document.body
        )}

      {buttonBelow && variant && !isSoldOut &&
        createPortal(
          <div ref={bar} className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-4 border-t border-ink/10 bg-paper px-6 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">
            <button
              type="button"
              onClick={() => options.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              className="min-w-0 flex-1 text-left"
              aria-label={`${variantLabel({ size, frame, mount })}, ${formatPrice(variant.price)}. Change size or frame`}
            >
              <span className="block font-mono text-base leading-tight">{formatPrice(variant.price)}</span>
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
