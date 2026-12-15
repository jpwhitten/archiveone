/** Only http(s) links are shown to customers, whatever the carrier data says. */
export function safeTrackingUrl(url?: string): string | undefined {
  if (!url) return undefined
  try {
    const u = new URL(url)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : undefined
  } catch {
    return undefined
  }
}
