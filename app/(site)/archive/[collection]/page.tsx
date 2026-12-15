import { notFound } from 'next/navigation'
import { getCollectionBySlug, getPhotosByCollection, getAllCollections } from '@/lib/sanity/queries'
import { pageMetadata } from '@/lib/seo'
import PageHeader from '@/components/layout/PageHeader'
import MasonryGrid from '@/components/archive/MasonryGrid'

interface Props {
  params: Promise<{ collection: string }>
}

export const revalidate = 60

export async function generateStaticParams() {
  const collections = await getAllCollections()
  return collections.map(c => ({ collection: c.slug.current }))
}

export async function generateMetadata({ params }: Props) {
  const { collection: slug } = await params
  const [col, photos] = await Promise.all([getCollectionBySlug(slug), getPhotosByCollection(slug)])
  if (!col) return {}
  return pageMetadata({
    title: col.title,
    description:
      col.description ||
      `${photos.length} ${photos.length === 1 ? 'photograph' : 'photographs'} from ${col.title}, available as fine-art prints.`,
    path: `/archive/${slug}`,
    image: col.coverPhoto?.image ?? photos[0]?.image,
  })
}

export default async function CollectionPage({ params }: Props) {
  const { collection: slug } = await params
  const [col, photos] = await Promise.all([
    getCollectionBySlug(slug),
    getPhotosByCollection(slug),
  ])

  if (!col) notFound()

  return (
    <div className="pb-8">
      <PageHeader title={col.title} meta={`${photos.length} ${photos.length === 1 ? 'work' : 'works'}`}>
        {col.description && (
          <p className="mt-4 max-w-md text-sm leading-relaxed text-ink/70">{col.description}</p>
        )}
      </PageHeader>
      <MasonryGrid photos={photos} />
    </div>
  )
}
