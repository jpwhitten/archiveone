import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { REGION_COOKIE, parseRegion, regionForCountry } from '@/lib/delivery-region'
import { VISITOR_COUNTRY_COOKIE } from '@/lib/currency'

const YEAR = 60 * 60 * 24 * 365

// Vercel sends the visitor's country as a header. Pages are cached and the same for everyone,
// so what depends on the country is decided in the browser, from cookies set here.
export function proxy(request: NextRequest) {
  const response = NextResponse.next()
  const country = request.headers.get('x-vercel-ip-country')
  if (!country) return response

  // Which region's frame to preview: guessed once. A choice the visitor makes on the page
  // replaces the guess and is kept.
  if (!parseRegion(request.cookies.get(REGION_COOKIE)?.value)) {
    response.cookies.set(REGION_COOKIE, regionForCountry(country), { path: '/', maxAge: YEAR, sameSite: 'lax' })
  }

  // Which currency to show estimates in: follows the visitor, so it is updated as they travel.
  if (request.cookies.get(VISITOR_COUNTRY_COOKIE)?.value !== country) {
    response.cookies.set(VISITOR_COUNTRY_COOKIE, country, { path: '/', maxAge: 60 * 60 * 24 * 30, sameSite: 'lax' })
  }
  return response
}

// Pages only: not the API, Next's own files, or anything with a file extension (images, icons).
export const config = {
  matcher: ['/((?!api|_next|.*\\..*).*)'],
}
