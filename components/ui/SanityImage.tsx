'use client'

import Image, { type ImageProps } from 'next/image'
import { sanityLoader } from '@/lib/sanity/image-loader'

/**
 * next/image for pictures from Sanity, sized by Sanity's CDN. A client component because the
 * loader is a function, which server components cannot hand to next/image themselves.
 */
export default function SanityImage(props: Omit<ImageProps, 'loader'>) {
  // eslint-disable-next-line jsx-a11y/alt-text -- alt is passed through in props
  return <Image {...props} loader={sanityLoader} />
}
