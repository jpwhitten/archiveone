'use client'

import { useWishlist } from '@/components/wishlist/WishlistContext'
import { useEffect, useState } from 'react'
import { sanityClient } from '@/lib/sanity/client'
import { withSellableVariants } from '@/lib/sanity/queries'
import { groq } from 'next-sanity'
import PageHeader from '@/components/layout/PageHeader'
import ProductCard from '@/components/shop/ProductCard'
import type { Photo } from '@/lib/types'

export default function WishlistPage() {
  const { ids } = useWishlist()
  const [photos, setPhotos] = useState<Photo[]>([])

  useEffect(() => {
    if (ids.length === 0) { setPhotos([]); return }
    sanityClient
      .fetch<Photo[]>(
        groq`*[_type == "photo" && _id in $ids] {
          _id, title, slug, image, location, forSale,
          editionSize, editionSold, variants, maxSize,
          "collections": collections[]->{ _id, title, slug }
        }`,
        { ids }
      )
      .then(found => setPhotos(found.map(withSellableVariants)))
  }, [ids])

  return (
    <div className="pb-16">
      <PageHeader title="Wishlist" meta={`${ids.length} saved`} />
      {photos.length === 0 ? (
        <p className="px-6 text-sm font-mono text-ink/60">Nothing saved yet. Heart a photo to save it.</p>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-x-6 gap-y-10 px-6">
          {photos.map(p => <ProductCard key={p._id} photo={p} />)}
        </div>
      )}
    </div>
  )
}
