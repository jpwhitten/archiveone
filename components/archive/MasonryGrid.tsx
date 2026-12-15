import PhotoCard from './PhotoCard'
import type { Photo } from '@/lib/types'

interface Props {
  photos: Photo[]
  linkPrefix?: string
}

// Two columns of whole photographs at their own proportions, on the same margins and
// gutters as the rest of the site.
export default function MasonryGrid({ photos, linkPrefix = '/shop' }: Props) {
  return (
    <div className="columns-2 gap-4 px-6 md:gap-8">
      {photos.map((photo, i) => (
        <PhotoCard
          key={photo._id}
          photo={photo}
          href={`${linkPrefix}/${photo.slug.current}`}
          priority={i < 4}
        />
      ))}
    </div>
  )
}
