import Link from 'next/link'
import { getFeaturedPhotos } from '@/lib/sanity/queries'
import { pageMetadata, SITE_DESCRIPTION } from '@/lib/seo'
import MasonryGrid from '@/components/archive/MasonryGrid'

export const revalidate = 60

export function generateMetadata() {
  return pageMetadata({ description: SITE_DESCRIPTION, path: '/' })
}

export default async function HomePage() {
  const photos = await getFeaturedPhotos()

  return (
    <>
      <div className="flex flex-col gap-4 px-6 pt-8 pb-8 md:flex-row md:items-end md:justify-between md:gap-12 md:pt-12 md:pb-10">
        <h1 className="max-w-2xl text-balance text-xl font-sans leading-snug tracking-tight md:text-2xl">
          A curated collection of photographic works, available as{' '}
          <span className="whitespace-nowrap">fine-art prints.</span>
        </h1>
        <Link
          href="/shop"
          className="self-start whitespace-nowrap border-b border-ink pb-0.5 text-xs font-mono tracking-widest uppercase transition-opacity hover:opacity-50 md:self-auto"
        >
          Shop the prints →
        </Link>
      </div>
      <MasonryGrid photos={photos} linkPrefix="/shop" />
    </>
  )
}
