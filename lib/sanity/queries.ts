import { groq } from 'next-sanity'
import { sanityClient } from './client'
import { sellableVariants } from '@/lib/print-options'
import { usesCrop } from '@/lib/print-crop'
import type { Photo, Collection, SanityImage } from '@/lib/types'

// A moved crop counts only while the print file it was cut from is still the photo's master;
// replace the master and the photo goes back to a centred crop until the crop is re-applied.
const appliedCrop = 'defined(printCrop.file.asset) && printCrop.source == printFile.asset._ref'

const photoFields = groq`
  _id, title, slug, image, alt, description, location,
  featured, forSale, editionSize, editionSold,
  variants, maxSize, mockupImages,
  "printTrim": select(${appliedCrop} => printCrop.rect),
  "imageAspectRatio": image.asset->metadata.dimensions.aspectRatio,
  "lqip": image.asset->metadata.lqip,
  "collections": collections[]->{ _id, title, slug }
`

/** Drops variants larger than the photo's largest print size, so no page can offer them. */
export function withSellableVariants<T extends Pick<Photo, 'variants' | 'maxSize'>>(photo: T): T {
  return photo.maxSize ? { ...photo, variants: sellableVariants(photo.variants, photo.maxSize) } : photo
}

async function fetchPhotos(query: string, params: Record<string, unknown> = {}): Promise<Photo[]> {
  const photos = await sanityClient.fetch<Photo[]>(query, params)
  return photos.map(withSellableVariants)
}

export async function getFeaturedPhotos(): Promise<Photo[]> {
  return fetchPhotos(
    groq`*[_type == "photo" && featured == true] | order(orderRank) [0...20] { ${photoFields} }`
  )
}

export async function getAllPhotos(): Promise<Photo[]> {
  return fetchPhotos(
    groq`*[_type == "photo"] | order(orderRank) { ${photoFields} }`
  )
}

export async function getPhotosByCollection(collectionSlug: string): Promise<Photo[]> {
  return fetchPhotos(
    groq`*[_type == "photo" && $slug in collections[]->slug.current] | order(orderRank) { ${photoFields} }`,
    { slug: collectionSlug }
  )
}

export async function getShopPhotos(): Promise<Photo[]> {
  return fetchPhotos(
    groq`*[_type == "photo" && forSale == true] | order(orderRank) { ${photoFields} }`
  )
}

export async function getPhotoBySlug(slug: string): Promise<Photo | null> {
  const photo = await sanityClient.fetch<Photo | null>(
    groq`*[_type == "photo" && slug.current == $slug][0] { ${photoFields} }`,
    { slug }
  )
  return photo ? withSellableVariants(photo) : null
}

export async function getRelatedPhotos(currentId: string, collectionSlugs: string[]): Promise<Photo[]> {
  if (!collectionSlugs.length) return []
  return fetchPhotos(
    groq`*[_type == "photo" && forSale == true && _id != $currentId &&
      count(collections[@->slug.current in $slugs]) > 0]
      | order(orderRank) [0...4] { ${photoFields} }`,
    { currentId, slugs: collectionSlugs }
  )
}

export async function getAllCollections(): Promise<Collection[]> {
  return sanityClient.fetch(
    groq`*[_type == "collection"] | order(title asc) {
      _id, title, slug, description,
      coverPhoto->{ _id, title, slug, image }
    }`
  )
}

export interface ArchiveCollection {
  _id: string
  title: string
  slug: { current: string }
  description?: string
  cover?: SanityImage
  count: number
}

export async function getArchiveCollections(): Promise<ArchiveCollection[]> {
  return sanityClient.fetch(
    groq`*[_type == "collection"]{
      _id, title, slug, description,
      "cover": coalesce(coverPhoto->image, *[_type == "photo" && ^._id in collections[]._ref][0].image),
      "count": count(*[_type == "photo" && ^._id in collections[]._ref])
    } | order(count desc, title asc)`
  )
}

export async function getCollectionBySlug(slug: string): Promise<Collection | null> {
  return sanityClient.fetch(
    groq`*[_type == "collection" && slug.current == $slug][0] {
      _id, title, slug, description,
      coverPhoto->{ _id, title, slug, image }
    }`,
    { slug }
  )
}

/**
 * The file a variant prints from: the photo's moved crop when the variant is in the family the
 * crop was cut for, otherwise the whole master (a 3:2 print of a 3:2 photo needs no cut).
 */
export async function getPrintFileUrlByPriceId(priceId: string): Promise<string | undefined> {
  const res = await sanityClient.fetch<{
    master?: string
    crop?: string
    size?: string
    sizes?: string[]
    ratio?: number
  } | null>(
    groq`*[_type == "photo" && $priceId in variants[].stripePriceId][0]{
      "master": printFile.asset->url,
      "crop": select(${appliedCrop} => printCrop.file.asset->url),
      "size": variants[stripePriceId == $priceId][0].size,
      "sizes": variants[].size,
      "ratio": image.asset->metadata.dimensions.aspectRatio
    }`,
    { priceId }
  )
  if (!res) return undefined
  if (res.crop && res.size && usesCrop(res.size, res.ratio, res.sizes)) return res.crop
  return res.master ?? undefined
}
