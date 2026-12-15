'use client'

import { Analytics, type BeforeSendEvent } from '@vercel/analytics/next'
import { withoutOrderKey } from '@/lib/order-status'

// Visitor statistics record page addresses. An order page's address is the key to that
// order, so the key is taken out before anything is sent.
export default function SiteAnalytics() {
  return <Analytics beforeSend={(event: BeforeSendEvent) => ({ ...event, url: withoutOrderKey(event.url) })} />
}
