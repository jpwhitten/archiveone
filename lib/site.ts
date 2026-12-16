// The site's public address. Links in emails use NEXT_PUBLIC_SITE_URL when it is set (so a
// preview deployment links to itself); everything a search engine reads uses this.
export const SITE_URL = 'https://www.archiveone.studio'
export const SITE_DOMAIN = 'archiveone.studio'

/** A full address on the public site, e.g. absoluteUrl('/shop') → https://www.archiveone.studio/shop */
export function absoluteUrl(path: string): string {
  return new URL(path, SITE_URL).toString().replace(/\/$/, '')
}

// Details shared by the footer and the policy pages.
export const CONTACT_EMAIL = 'info@archiveone.studio'

// The photographer's name, which signs the emails customers get. Their replies go to CONTACT_EMAIL.
export const OWNER_NAME = 'Joseph'

// Shown at the top of every policy page. Change it whenever a policy changes.
export const POLICIES_UPDATED = '14 December 2026'

// How long an order usually takes to arrive. The delivery page explains it in full.
export const DELIVERY_ESTIMATE = '5–10 working days'

export const POLICY_LINKS = [
  { href: '/delivery', label: 'Delivery' },
  { href: '/returns', label: 'Returns' },
  { href: '/privacy', label: 'Privacy' },
  { href: '/terms', label: 'Terms' },
] as const
