'use client'

import { useEffect, useRef, useState } from 'react'
import FramePreview from './FramePreview'
import ZoomableImage from './ZoomableImage'
import { usePrintChoice } from './PrintChoice'
import WishlistButton from '@/components/wishlist/WishlistButton'
import { usesCrop } from '@/lib/print-crop'
import { photoAlt, type Photo } from '@/lib/types'

interface Props {
  photo: Photo
  src: string
  fullSrc: string
  /** Adds the framed previews; a photo that isn't sold as a print shows on its own. */
  forSale: boolean
}

const VIEWS = ['Photo', 'Print', 'In a room']

// The picture area of a print's page. On wide screens it is the photo alone, sized so the
// whole of it fits the window, and the framed preview sits beside the options. On small
// screens there is no room for both, so the photo and the previews share one strip that is
// swiped, or turned with the labels beneath it.
export default function ProductGallery({ photo, src, fullSrc, forSale }: Props) {
  const { size, frame, mount } = usePrintChoice()
  const track = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(0)

  const ratio = photo.imageAspectRatio ?? 0.8
  // The strip keeps one shape for every view, chosen to suit the photo.
  const panelRatio = ratio > 1.1 ? 8 / 7 : ratio > 0.9 ? 1 : 4 / 5

  function show(index: number) {
    const el = track.current
    el?.scrollTo({ left: index * el.clientWidth, behavior: 'smooth' })
  }

  // Picking a size, frame or mount while the bare photo is showing turns to the print,
  // so the choice can be seen. (Only where the strip scrolls, i.e. on small screens.)
  const choice = `${size}/${frame}/${mount}`
  const lastChoice = useRef(choice)
  useEffect(() => {
    if (lastChoice.current === choice) return
    lastChoice.current = choice
    const el = track.current
    if (el && el.scrollWidth > el.clientWidth && el.scrollLeft < el.clientWidth / 2) {
      el.scrollTo({ left: el.clientWidth, behavior: 'smooth' })
    }
  }, [choice])

  const preview = { image: photo.image, size, frame, mount, aspectRatio: photo.imageAspectRatio, trim: usesCrop(size, photo.imageAspectRatio, photo.variants?.map(v => v.size)) ? photo.printTrim : undefined, panelRatio }

  return (
    <div className="mx-auto w-full max-w-lg md:sticky md:top-28 md:max-w-none">
      <div
        ref={track}
        onScroll={e => setActive(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:block md:overflow-visible"
      >
        <div
          className="w-full shrink-0 snap-center [container-type:size] [--pad:3rem] aspect-[var(--panel)] md:aspect-auto md:h-[calc(100svh-7rem)] md:min-h-[26rem] md:[--pad:4rem] lg:[--pad:6rem]"
          style={{ ['--panel' as string]: panelRatio }}
        >
          <div className="flex h-full items-center justify-center">
            {/* As large as fits the panel in both directions, so the whole photo always shows */}
            <div
              className="relative"
              style={{ width: `min(100cqw - var(--pad), (100cqh - var(--pad)) * ${ratio})` }}
            >
              <ZoomableImage src={src} fullSrc={fullSrc} alt={photoAlt(photo)} blurDataURL={photo.lqip} />
              <div className="absolute top-3 right-3 lg:top-4 lg:right-4">
                <WishlistButton photoId={photo._id} photoSlug={photo.slug.current} />
              </div>
            </div>
          </div>
        </div>

        {forSale && (
          <>
            <div className="w-full shrink-0 snap-center md:hidden">
              <FramePreview {...preview} view="close" />
            </div>
            <div className="w-full shrink-0 snap-center md:hidden">
              <FramePreview {...preview} view="room" />
            </div>
          </>
        )}
      </div>

      {forSale && (
        <div className="flex justify-center gap-6 py-3 text-[11px] font-mono tracking-widest uppercase md:hidden">
          {VIEWS.map((label, i) => (
            <button
              key={label}
              type="button"
              onClick={() => show(i)}
              aria-pressed={active === i}
              className={`border-b pb-0.5 transition-colors ${
                active === i ? 'border-ink text-ink' : 'border-transparent text-ink/60'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
