import { notFound } from 'next/navigation'
import SanityImage from '@/components/ui/SanityImage'
import { getPhotoBySlug, getAllPhotos, getRelatedPhotos } from '@/lib/sanity/queries'
import { urlFor } from '@/lib/sanity/image'
import PrintSelector from '@/components/shop/PrintSelector'
import PrintDetails from '@/components/shop/PrintDetails'
import SizeGuide from '@/components/shop/SizeGuide'
import ProductCard from '@/components/shop/ProductCard'
import ProductGallery from '@/components/shop/ProductGallery'
import { PrintChoiceProvider } from '@/components/shop/PrintChoice'
import { isSoldOut } from '@/lib/sold-out'
import { familiesOf } from '@/lib/print-options'
import { pageMetadata, SITE_NAME } from '@/lib/seo'
import { absoluteUrl } from '@/lib/site'
import JsonLd from '@/components/JsonLd'
import { formatPrice, lowestPrice } from '@/lib/price'
import { storyExcerpt, storyParagraphs } from '@/lib/story'

interface Props {
  params: Promise<{ slug: string }>
}

export const revalidate = 60

export async function generateStaticParams() {
  const photos = await getAllPhotos()
  return photos.map(p => ({ slug: p.slug.current }))
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params
  const photo = await getPhotoBySlug(slug)
  if (!photo) return {}
  const from = photo.forSale ? lowestPrice(photo.variants) : undefined
  const where = photo.location ? `, ${photo.location}` : ''
  return pageMetadata({
    title: photo.title,
    description:
      storyExcerpt(photo.description) ||
      (from != null
        ? `${photo.title}${where}. A fine-art print from ${formatPrice(from)}, unframed or framed, made to order.`
        : `${photo.title}${where}. A photograph from Archive Nº1.`),
    path: `/shop/${photo.slug.current}`,
    image: photo.image,
  })
}

export default async function PrintPage({ params }: Props) {
  const { slug } = await params
  const photo = await getPhotoBySlug(slug)

  if (!photo) notFound()

  const soldOut = isSoldOut()
  const sizeFamilies = familiesOf(photo.variants?.map(v => v.size))
  const isForSale = !soldOut && photo.forSale && (photo.variants?.length ?? 0) > 0
  const mainSrc = urlFor(photo.image).width(2400).url()
  const related = await getRelatedPhotos(
    photo._id,
    photo.collections?.map(c => c.slug.current) ?? []
  )

  const story = storyParagraphs(photo.description)
  const storySection = story.length > 0 && (
    <section className="mt-8 border-t border-ink/10 pt-6">
      <h2 className="text-xs font-mono tracking-widest uppercase text-ink/60 mb-5">
        About this photograph
      </h2>
      <div className="space-y-4 text-sm leading-relaxed text-ink/80">
        {story.map((paragraph, i) => (
          <p key={i}>{paragraph}</p>
        ))}
      </div>
    </section>
  )

  const from = lowestPrice(photo.variants)
  const prices = (photo.variants ?? []).map(v => v.price).filter(p => p > 0)
  const pageUrl = absoluteUrl(`/shop/${photo.slug.current}`)
  const editionGone = photo.editionSize != null && photo.editionSold >= photo.editionSize
  const productJsonLd = isForSale && from != null ? {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: photo.title,
    image: urlFor(photo.image).width(1200).url(),
    description: story.join(' ') || `Fine-art print — ${photo.title}`,
    brand: { '@type': 'Brand', name: SITE_NAME },
    offers: {
      '@type': 'AggregateOffer',
      priceCurrency: 'GBP',
      lowPrice: (from / 100).toFixed(2),
      highPrice: (Math.max(...prices) / 100).toFixed(2),
      offerCount: prices.length,
      availability: editionGone ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock',
      url: pageUrl,
    },
  } : null
  const series = photo.collections?.[0]
  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { name: 'Home', url: absoluteUrl('/') },
      series
        ? { name: series.title, url: absoluteUrl(`/archive/${series.slug.current}`) }
        : { name: 'Shop', url: absoluteUrl('/shop') },
      { name: photo.title, url: pageUrl },
    ].map((crumb, i) => ({ '@type': 'ListItem', position: i + 1, name: crumb.name, item: crumb.url })),
  }

  return (
    <>
      {productJsonLd && <JsonLd data={productJsonLd} />}
      <JsonLd data={breadcrumbJsonLd} />
    <PrintChoiceProvider photo={photo}>
    <div className="grid grid-cols-1 md:grid-cols-2 md:min-h-[calc(100svh-7rem)]">
      <div className="flex flex-col bg-mist">
        {/* Its own box, so the pinned photo stops above any room photographs below it */}
        <div className="md:flex-1">
          <ProductGallery
            photo={photo}
            src={mainSrc}
            fullSrc={urlFor(photo.image).width(2400).quality(92).url()}
            forSale={isForSale}
          />
        </div>

        {photo.mockupImages && photo.mockupImages.length > 0 && (
          <div className="grid grid-cols-3 gap-px mt-px">
            {photo.mockupImages.map((img, i) => {
              const src = urlFor(img).width(600).height(600).fit('crop').url()
              return (
                <div key={i} className="relative aspect-square bg-mist">
                  <SanityImage
                    src={src}
                    alt={`${photo.title} shown framed in a room, view ${i + 1}`}
                    fill
                    className="object-cover"
                    sizes="(min-width: 768px) 17vw, 33vw"
                  />
                </div>
              )
            })}
          </div>
        )}
      </div>

      <div className="px-6 py-10 md:px-8 md:py-12 lg:px-12">
        <div className="mb-8">
          <h1 className="text-2xl font-sans mb-1">{photo.title}</h1>
          {photo.location && (
            <p className="text-sm font-mono text-ink/60">{photo.location}</p>
          )}
        </div>

        {isForSale ? (
          <>
            <PrintSelector photo={photo} />
            {storySection}
            <PrintDetails limitedEdition={photo.editionSize != null} />
            <details className="mt-8 border-t border-ink/10 pt-6 group">
              <summary className="text-xs font-mono tracking-widest uppercase text-ink/60 cursor-pointer select-none hover:text-ink transition-colors">
                Size guide
              </summary>
              <div className="mt-5">
                <SizeGuide families={sizeFamilies} available={photo.variants?.map(v => v.size)} />
              </div>
            </details>
          </>
        ) : (
          <>
            <p className="text-sm font-mono text-ink/60 border-t border-ink/10 pt-6">
              {soldOut ? 'Sold out.' : 'Not currently available as a print.'}
            </p>
            {storySection}
          </>
        )}
      </div>
    </div>
    </PrintChoiceProvider>

    {related.length > 0 && (
      <section className="px-6 md:px-12 py-16 border-t border-ink/10">
        <h2 className="text-xs font-mono tracking-widest uppercase text-ink/60 mb-8">
          More from this series
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-10">
          {related.map(p => (
            <ProductCard key={p._id} photo={p} />
          ))}
        </div>
      </section>
    )}
    </>
  )
}
