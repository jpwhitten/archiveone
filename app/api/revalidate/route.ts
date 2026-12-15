import { revalidatePath } from 'next/cache'
import type { NextRequest } from 'next/server'
import { parseBody } from 'next-sanity/webhook'

export const dynamic = 'force-dynamic'

// Called by a Sanity webhook whenever a photo or collection is published, so the site shows
// the change on the next visit instead of up to a minute later. Set it up in Sanity under
// API → Webhooks: URL https://www.archiveone.studio/api/revalidate, trigger on create, update
// and delete, filter _type in ["photo", "collection"], projection {_type}, and the same
// secret as SANITY_REVALIDATE_SECRET.

const CONTENT_TYPES = new Set(['photo', 'collection'])

export async function POST(req: NextRequest) {
  const secret = process.env.SANITY_REVALIDATE_SECRET
  if (!secret) return Response.json({ error: 'Not configured' }, { status: 503 })

  let parsed: Awaited<ReturnType<typeof parseBody<{ _type?: string }>>>
  try {
    parsed = await parseBody<{ _type?: string }>(req, secret)
  } catch {
    return Response.json({ error: 'Bad request' }, { status: 400 })
  }
  if (!parsed.isValidSignature) return Response.json({ error: 'Invalid signature' }, { status: 401 })

  const type = parsed.body?._type
  if (!type || !CONTENT_TYPES.has(type)) return Response.json({ revalidated: false, reason: 'not site content' })

  // A photo appears on the home page, the shop, its collections, its own page, the wishlist
  // and the sitemap; a collection on the archive and its photos' pages. Refreshing the whole
  // site is simplest and still cheap: each page is rebuilt only when next visited.
  revalidatePath('/', 'layout')
  revalidatePath('/sitemap.xml')
  return Response.json({ revalidated: true, type })
}
