'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import type { Collection } from '@/lib/types'

interface Props {
  collections: Collection[]
}

export default function CollectionFilter({ collections }: Props) {
  const params = useSearchParams()
  const active = params.get('collection')

  // One row that swipes sideways on small screens; wraps where there is room.
  return (
    <div className="flex gap-x-5 gap-y-2 overflow-x-auto whitespace-nowrap px-6 pb-8 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:flex-wrap md:overflow-visible">
      <Link
        href="/shop"
        className={`shrink-0 text-xs font-mono tracking-widest uppercase pb-0.5 ${!active ? 'border-b border-ink' : 'text-ink/60 hover:text-ink transition-colors'}`}
      >
        All
      </Link>
      {collections.map(col => (
        <Link
          key={col._id}
          href={`/shop?collection=${col.slug.current}`}
          className={`shrink-0 text-xs font-mono tracking-widest uppercase pb-0.5 ${active === col.slug.current ? 'border-b border-ink' : 'text-ink/60 hover:text-ink transition-colors'}`}
        >
          {col.title}
        </Link>
      ))}
    </div>
  )
}
