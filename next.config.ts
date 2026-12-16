import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // The packing slip reads its fonts and the logo from disk, so they ship with that route.
  outputFileTracingIncludes: {
    '/api/packing-slip': ['./assets/fonts/**/*', './public/Archive1-logo.png'],
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'cdn.sanity.io',
      },
    ],
    qualities: [75, 90, 95],
    formats: ['image/webp'],
  },
}

export default nextConfig;
