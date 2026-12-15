import type { MetadataRoute } from 'next'
import { groq } from 'next-sanity'
import { sanityClient } from '@/lib/sanity/client'
import { absoluteUrl, POLICIES_UPDATED } from '@/lib/site'

export const revalidate = 3600

interface Entry {
  slug: string
  updated: string
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // When each page last really changed, so search engines recrawl what is new, not everything.
  const { photos, collections, latest } = await sanityClient.fetch<{
    photos: Entry[]
    collections: Entry[]
    latest?: string
  }>(groq`{
    "photos": *[_type == "photo" && forSale == true && defined(slug.current)]{ "slug": slug.current, "updated": _updatedAt },
    "collections": *[_type == "collection" && defined(slug.current)]{
      "slug": slug.current,
      "updated": coalesce(*[_type == "photo" && references(^._id)] | order(_updatedAt desc)[0]._updatedAt, _updatedAt)
    },
    "latest": *[_type in ["photo", "collection"]] | order(_updatedAt desc)[0]._updatedAt
  }`)

  const content = latest ? new Date(latest) : undefined
  const policies = new Date(POLICIES_UPDATED)

  const staticRoutes: MetadataRoute.Sitemap = [
    { path: '', changed: content, priority: 1 },
    { path: '/archive', changed: content, priority: 0.7 },
    { path: '/shop', changed: content, priority: 0.9 },
    { path: '/about', priority: 0.5 },
    ...['/delivery', '/returns', '/privacy', '/terms'].map(path => ({ path, changed: policies, priority: 0.3 })),
  ].map(({ path, changed, priority }) => ({
    url: absoluteUrl(path || '/'),
    ...(changed && !Number.isNaN(changed.getTime()) ? { lastModified: changed } : {}),
    priority,
  }))

  const photoRoutes: MetadataRoute.Sitemap = photos.map(p => ({
    url: absoluteUrl(`/shop/${p.slug}`),
    lastModified: new Date(p.updated),
    priority: 0.8,
  }))

  const collectionRoutes: MetadataRoute.Sitemap = collections.map(c => ({
    url: absoluteUrl(`/archive/${c.slug}`),
    lastModified: new Date(c.updated),
    priority: 0.6,
  }))

  return [...staticRoutes, ...photoRoutes, ...collectionRoutes]
}
