import { notFound } from 'next/navigation'
import { getCollectionBySlug, getPhotosByCollection, getAllCollections } from '@/lib/sanity/queries'
import { pageMetadata, SITE_NAME } from '@/lib/seo'
import { absoluteUrl } from '@/lib/site'
import { urlFor } from '@/lib/sanity/image'
import { photoAlt } from '@/lib/types'
import JsonLd from '@/components/JsonLd'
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

  const pageUrl = absoluteUrl(`/archive/${slug}`)
  // The collection as a gallery of photographs, each with its own page, for image search.
  const galleryJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ImageGallery',
    name: col.title,
    url: pageUrl,
    ...(col.description ? { description: col.description } : {}),
    image: photos.map(p => ({
      '@type': 'ImageObject',
      name: p.title,
      caption: photoAlt(p),
      contentUrl: urlFor(p.image).width(1600).url(),
      thumbnailUrl: urlFor(p.image).width(400).url(),
      url: absoluteUrl(`/shop/${p.slug.current}`),
      creditText: SITE_NAME,
      ...(p.location ? { contentLocation: p.location } : {}),
    })),
  }
  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { name: 'Home', url: absoluteUrl('/') },
      { name: 'The Archive', url: absoluteUrl('/archive') },
      { name: col.title, url: pageUrl },
    ].map((crumb, i) => ({ '@type': 'ListItem', position: i + 1, name: crumb.name, item: crumb.url })),
  }

  return (
    <div className="pb-8">
      <JsonLd data={galleryJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />
      <PageHeader title={col.title} meta={`${photos.length} ${photos.length === 1 ? 'work' : 'works'}`}>
        {col.description && (
          <p className="mt-4 max-w-md text-sm leading-relaxed text-ink/70">{col.description}</p>
        )}
      </PageHeader>
      <MasonryGrid photos={photos} />
    </div>
  )
}
