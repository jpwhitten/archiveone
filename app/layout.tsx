import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import SiteAnalytics from '@/components/SiteAnalytics'
import { SITE_DESCRIPTION, SITE_NAME } from '@/lib/seo'
import { SITE_URL } from '@/lib/site'
import './globals.css'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
})

export const metadata: Metadata = {
  title: {
    default: SITE_NAME,
    template: `%s — ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  metadataBase: new URL(SITE_URL),
  // The link-preview picture comes from the site layout, which can ask Sanity for one.
  openGraph: {
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    siteName: SITE_NAME,
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={inter.variable}>{children}<SiteAnalytics /></body>
    </html>
  )
}
