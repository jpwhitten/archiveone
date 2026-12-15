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
  // Only the photos still saved, in the order they were saved: removing one shows at once,
  // without waiting for a fetch.
  const shown = ids.map(id => photos.find(p => p._id === id)).filter((p): p is Photo => Boolean(p))

  useEffect(() => {
    if (ids.length === 0) return
    let current = true
    sanityClient
      .fetch<Photo[]>(
        groq`*[_type == "photo" && _id in $ids] {
          _id, title, slug, image, alt, location, forSale,
          editionSize, editionSold, variants, maxSize,
          "collections": collections[]->{ _id, title, slug }
        }`,
        { ids }
      )
      .then(found => { if (current) setPhotos(found.map(withSellableVariants)) })
      .catch(() => {})
    return () => { current = false }
  }, [ids])

  return (
    <div className="pb-16">
      <PageHeader title="Wishlist" meta={`${ids.length} saved`} />
      {shown.length === 0 ? (
        <p className="px-6 text-sm font-mono text-ink/60">Nothing saved yet. Heart a photo to save it.</p>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-x-6 gap-y-10 px-6">
          {shown.map(p => <ProductCard key={p._id} photo={p} />)}
        </div>
      )}
    </div>
  )
}
