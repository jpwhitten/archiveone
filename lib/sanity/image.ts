import { createImageUrlBuilder } from '@sanity/image-url'
import type { SanityImage } from '@/lib/types'
import { SANITY_DATASET, SANITY_PROJECT_ID } from './config'

const builder = createImageUrlBuilder({
  projectId: SANITY_PROJECT_ID,
  dataset: SANITY_DATASET,
})

export function urlFor(source: SanityImage) {
  return builder.image(source)
}
