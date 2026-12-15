import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { REGION_COOKIE, parseRegion, regionForCountry } from '@/lib/delivery-region'

// Remember which region's frame to preview, guessed once from the visitor's country (Vercel
// sends it as a header). A choice the visitor makes on the page replaces the guess.
export function proxy(request: NextRequest) {
  const response = NextResponse.next()
  if (parseRegion(request.cookies.get(REGION_COOKIE)?.value)) return response
  const country = request.headers.get('x-vercel-ip-country')
  if (!country) return response
  response.cookies.set(REGION_COOKIE, regionForCountry(country), {
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
  })
  return response
}

// Pages only: not the API, Next's own files, or anything with a file extension (images, icons).
export const config = {
  matcher: ['/((?!api|_next|.*\\..*).*)'],
}
