import Link from 'next/link'
import SanityImage from '@/components/ui/SanityImage'
import { urlFor } from '@/lib/sanity/image'
import { isSoldOut as soldOutMode } from '@/lib/sold-out'
import { formatPrice, lowestPrice } from '@/lib/price'
import { photoAlt, type Photo } from '@/lib/types'

interface Props {
  photo: Photo
  priority?: boolean
}

export default function ProductCard({ photo, priority = false }: Props) {
  // The whole photograph, uncropped, on a tile that is the same shape for every print.
  const src = urlFor(photo.image).width(1200).url()
  const from = lowestPrice(photo.variants)
  const isSoldOut = soldOutMode() || (photo.editionSize != null && photo.editionSold >= photo.editionSize)

  return (
    <Link href={`/shop/${photo.slug.current}`} className="group block">
      <div className="relative aspect-[4/5] overflow-hidden bg-mist">
        <SanityImage
          src={src}
          alt={photoAlt(photo)}
          fill
          quality={85}
          sizes="(max-width: 768px) 50vw, 33vw"
          className="object-contain p-[9%] transition-transform duration-500 group-hover:scale-[1.03]"
          preload={priority}
        />
        {isSoldOut && (
          <div className="absolute inset-0 bg-paper/70 flex items-center justify-center">
            <span className="text-xs font-mono tracking-widest uppercase">Sold Out</span>
          </div>
        )}
      </div>
      <div className="mt-3">
        <p className="text-sm font-sans">{photo.title}</p>
        <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-xs font-mono">
          <p className="whitespace-nowrap text-ink/60">
            {photo.editionSize ? `Edition of ${photo.editionSize}` : 'Open edition'}
          </p>
          {from != null && <p className="whitespace-nowrap">From {formatPrice(from)}</p>}
        </div>
      </div>
    </Link>
  )
}
