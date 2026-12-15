import Link from 'next/link'
import Image from 'next/image'
import { urlFor } from '@/lib/sanity/image'
import { formatPrice, lowestPrice } from '@/lib/price'
import type { Photo } from '@/lib/types'

interface Props {
  photo: Photo
  href: string
  priority?: boolean
}

export default function PhotoCard({ photo, href, priority = false }: Props) {
  const src = urlFor(photo.image).width(1400).quality(90).auto('format').url()
  const from = photo.forSale ? lowestPrice(photo.variants) : undefined

  return (
    <Link href={href} className="group mb-8 block break-inside-avoid md:mb-12">
      <div className="overflow-hidden bg-mist">
        <Image
          src={src}
          alt={photo.title}
          width={1400}
          height={Math.round(1400 / (photo.imageAspectRatio ?? 1))}
          quality={95}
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
