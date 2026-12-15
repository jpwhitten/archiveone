import Link from 'next/link'
import NewsletterForm from '@/components/layout/NewsletterForm'
import RegionSwitch from '@/components/layout/RegionSwitch'
import { CONTACT_EMAIL, POLICY_LINKS } from '@/lib/site'

const LINKS = [...POLICY_LINKS, { href: '/about', label: 'About' }]

export default function Footer() {
  return (
    <footer className="mt-12 border-t border-ink/10 px-6 py-10">
      <div className="flex flex-col gap-10 md:flex-row md:items-start md:justify-between">
        <NewsletterForm />

        <div className="flex flex-col gap-6 md:items-end">
          <nav aria-label="Footer" className="flex flex-wrap gap-x-8 gap-y-3 text-sm">
            {LINKS.map(link => (
              <Link key={link.href} href={link.href} className="hover:opacity-50 transition-opacity">
                {link.label}
              </Link>
            ))}
          </nav>

          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="text-sm font-mono hover:opacity-50 transition-opacity"
          >
            {CONTACT_EMAIL}
          </a>

          <RegionSwitch />
        </div>
      </div>

      <p className="mt-10 text-xs font-mono tracking-widest uppercase text-ink/60">
        © {new Date().getFullYear()} Archive Nº1 · All photographs are protected by copyright
      </p>
    </footer>
  )
}
