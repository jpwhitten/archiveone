import Link from 'next/link'
import SanityImage from '@/components/ui/SanityImage'
import { urlFor } from '@/lib/sanity/image'
import { formatPrice, lowestPrice } from '@/lib/price'
import { photoAlt, type Photo } from '@/lib/types'

interface Props {
  photo: Photo
  href: string
  priority?: boolean
}

export default function PhotoCard({ photo, href, priority = false }: Props) {
  // The largest size any screen needs; the loader picks a smaller one for each screen.
  const src = urlFor(photo.image).width(2000).url()
  const from = photo.forSale ? lowestPrice(photo.variants) : undefined

  return (
    <Link href={href} className="group mb-8 block break-inside-avoid md:mb-12">
      <div className="overflow-hidden bg-mist">
        <SanityImage
          src={src}
          alt={photoAlt(photo)}
          width={2000}
          height={Math.round(2000 / (photo.imageAspectRatio ?? 1))}
          quality={85}
          {...(photo.lqip ? { placeholder: 'blur' as const, blurDataURL: photo.lqip } : {})}
          sizes="50vw"
          className="h-auto w-full transition-transform duration-500 group-hover:scale-[1.02]"
          preload={priority}
        />
      </div>
      {/* Named and priced in plain sight, so the wall reads as work that can be bought */}
      <div className="mt-3 flex flex-col gap-x-3 gap-y-0.5 md:flex-row md:items-baseline md:justify-between">
        <p className="text-sm font-sans">{photo.title}</p>
        <p className="whitespace-nowrap text-xs font-mono text-ink/60">
          {from != null ? `From ${formatPrice(from)}` : photo.location}
        </p>
      </div>
    </Link>
  )
}
