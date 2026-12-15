import { CONTACT_EMAIL, POLICIES_UPDATED } from '@/lib/site'

const LINK = 'underline underline-offset-4 hover:opacity-50 transition-opacity'

export function ContactLink() {
  return (
    <a href={`mailto:${CONTACT_EMAIL}`} className={LINK}>
      {CONTACT_EMAIL}
    </a>
  )
}

export function PolicySection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-12 pt-8 border-t border-ink/10">
      <h2 className="text-xs font-mono tracking-widest uppercase text-ink/60 mb-4">{title}</h2>
      <div className="space-y-4 text-sm leading-relaxed text-ink/80 [&_a]:underline [&_a]:underline-offset-4 [&_ul]:space-y-2 [&_ul]:list-disc [&_ul]:pl-5">
        {children}
      </div>
    </section>
  )
}

interface Props {
  title: string
  intro: React.ReactNode
  children: React.ReactNode
}

// Shared frame for the delivery, returns, privacy and terms pages. Matches the
// About page: narrow column, mono uppercase section headings, hairline dividers.
export default function PolicyPage({ title, intro, children }: Props) {
  return (
    <div className="max-w-xl mx-auto px-6 py-16 md:py-24">
      <h1 className="mb-10 text-3xl font-sans tracking-tight md:text-4xl">{title}</h1>

      <div className="space-y-4 text-sm leading-relaxed text-ink/80">{intro}</div>

      {children}

      <p className="mt-16 text-xs font-mono text-ink/60">Last updated {POLICIES_UPDATED}</p>
    </div>
  )
}
