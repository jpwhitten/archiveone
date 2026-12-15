import type { Metadata } from 'next'
import { groq } from 'next-sanity'
import { sanityClient } from '@/lib/sanity/client'
import { urlFor } from '@/lib/sanity/image'
import { SHIPPING_COUNTRIES } from '@/lib/shipping-countries'
import type { SanityImage } from '@/lib/types'

export const SITE_NAME = 'Archive Nº1'
export const SITE_DESCRIPTION = `Curated photographic works, available as fine-art prints. Made to order and delivered free to ${SHIPPING_COUNTRIES.length} countries.`

/** A photo cut to the shape link previews use. A plain JPG, which every preview reader accepts. */
export function shareImage(image: SanityImage) {
  return { url: urlFor(image).width(1200).height(630).fit('crop').quality(90).url(), width: 1200, height: 630 }
}

/** The picture for pages that have none of their own: the first photo on the home page. */
export async function defaultShareImage() {
  try {
    const image = await sanityClient.fetch<SanityImage | null>(
      groq`*[_type == "photo" && featured == true] | order(orderRank) [0].image`
    )
    return image ? shareImage(image) : undefined
  } catch {
    return undefined // a preview without a picture beats a page that fails to build
  }
}

interface PageMeta {
  /** Without the site name: the layout's title template adds it. Omit for the home page. */
  title?: string
  description: string
  /** Path of the page, e.g. "/shop". */
  path: string
  image?: SanityImage | null
}

/**
 * Title, description and link preview for a page. Next replaces `openGraph` wholesale
 * rather than merging it with the layout's, so every page that sets one must set all of it.
 */
export async function pageMetadata({ title, description, path, image }: PageMeta): Promise<Metadata> {
  const picture = image ? shareImage(image) : await defaultShareImage()
  return {
    ...(title ? { title } : {}),
    description,
    alternates: { canonical: path },
    openGraph: {
      title: title ? `${title} — ${SITE_NAME}` : SITE_NAME,
      description,
      url: path,
      siteName: SITE_NAME,
      type: 'website',
      ...(picture ? { images: [picture] } : {}),
    },
  }
}
