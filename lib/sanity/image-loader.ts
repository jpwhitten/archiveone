import type { ImageLoaderProps } from 'next/image'

// Sanity's image CDN resizes, crops and converts by itself, so its pictures skip Next's
// optimiser (which would fetch the already-sized file and process it a second time, billed
// per image). The URL from urlFor() carries the crop; this only sets the width the browser
// asked for, scaling any fixed height with it so the shape stays the same.

const DEFAULT_QUALITY = 80

export function sanityLoader({ src, width, quality }: ImageLoaderProps): string {
  let url: URL
  try {
    url = new URL(src)
  } catch {
    return src
  }
  if (url.hostname !== 'cdn.sanity.io') return src

  const w = Number(url.searchParams.get('w'))
  const h = Number(url.searchParams.get('h'))
  // Never ask for more than the URL was made for: urlFor's width is the largest wanted.
  const target = w > 0 ? Math.min(width, w) : width
  url.searchParams.set('w', String(target))
  if (w > 0 && h > 0) url.searchParams.set('h', String(Math.round((h * target) / w)))
  url.searchParams.set('q', String(quality ?? (Number(url.searchParams.get('q')) || DEFAULT_QUALITY)))
  if (!url.searchParams.has('fm')) url.searchParams.set('auto', 'format')
  return url.toString()
}
