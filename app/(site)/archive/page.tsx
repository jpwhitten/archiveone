import Link from 'next/link'
import SanityImage from '@/components/ui/SanityImage'
import { getArchiveCollections } from '@/lib/sanity/queries'
import { urlFor } from '@/lib/sanity/image'
import { pageMetadata } from '@/lib/seo'
import PageHeader from '@/components/layout/PageHeader'

export function generateMetadata() {
  return pageMetadata({
    title: 'The Archive',
    description: 'Every photograph in Archive Nº1, arranged by collection and available as fine-art prints.',
    path: '/archive',
  })
}

export const revalidate = 60

export default async function ArchivePage() {
  const collections = (await getArchiveCollections()).filter(c => c.count > 0)

  return (
    <div className="pb-16">
      <PageHeader
        title="The Archive"
        meta={`${collections.length} ${collections.length === 1 ? 'collection' : 'collections'}`}
      />

      {collections.length === 0 ? (
        <p className="px-6 text-sm font-mono text-ink/60">No collections yet.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-14 px-6">
          {collections.map((c, i) => (
            <Link key={c._id} href={`/archive/${c.slug.current}`} className="group block">
              <div className="relative aspect-[4/3] overflow-hidden bg-mist">
                {c.cover && (
                  <SanityImage
                    src={urlFor(c.cover).width(1600).height(1200).fit('crop').url()}
                    quality={85}
                    alt={c.title}
                    fill
                    sizes="(max-width: 768px) 100vw, 50vw"
                    className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                    priority={i < 2}
                  />
                )}
              </div>
              <div className="mt-4 flex items-baseline justify-between gap-4">
                <h2 className="text-xl font-sans">{c.title}</h2>
                <span className="text-xs font-mono text-ink/60 whitespace-nowrap">
                  {c.count} {c.count === 1 ? 'work' : 'works'}
                </span>
              </div>
              {c.description && (
                <p className="mt-1 text-sm text-ink/60 leading-relaxed max-w-md">{c.description}</p>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
