import type { Metadata } from 'next'
import { defaultShareImage, SITE_DESCRIPTION, SITE_NAME } from '@/lib/seo'
import Nav from '@/components/layout/Nav'
import CartDrawer from '@/components/layout/CartDrawer'
import Footer from '@/components/layout/Footer'
import PageTransition from '@/components/layout/PageTransition'
import { CartProvider } from '@/components/cart/CartContext'
import { WishlistProvider } from '@/components/wishlist/WishlistContext'

// Pages that say nothing of their own (about, the policy pages) still share with a picture.
export async function generateMetadata(): Promise<Metadata> {
  const picture = await defaultShareImage()
  return {
    openGraph: {
      title: SITE_NAME,
      description: SITE_DESCRIPTION,
      siteName: SITE_NAME,
      type: 'website',
      ...(picture ? { images: [picture] } : {}),
    },
  }
}

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <CartProvider>
      <WishlistProvider>
        <Nav />
        <CartDrawer />
        <div className="flex min-h-screen flex-col">
          {/* Clears the fixed header: 76px tall on small screens, 106px from md up */}
          <main id="main" tabIndex={-1} className="flex-1 pt-19 outline-none md:pt-28">
            <PageTransition>{children}</PageTransition>
          </main>
          <Footer />
        </div>
      </WishlistProvider>
    </CartProvider>
  )
}
