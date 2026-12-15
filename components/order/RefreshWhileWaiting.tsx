'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

// Shown while an order page has no order yet: asks the server again every few seconds
// for about a minute, then stops so an unknown link does not keep polling for ever.
export default function RefreshWhileWaiting({ everySeconds = 5, times = 12 }: { everySeconds?: number; times?: number }) {
  const router = useRouter()

  useEffect(() => {
    let left = times
    const timer = setInterval(() => {
      left -= 1
      router.refresh()
      if (left <= 0) clearInterval(timer)
    }, everySeconds * 1000)
    return () => clearInterval(timer)
  }, [router, everySeconds, times])

  return null
}
