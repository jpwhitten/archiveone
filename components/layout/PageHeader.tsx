interface Props {
  title: string
  /** A short fact about the page, e.g. "19 prints". */
  meta?: string
  children?: React.ReactNode
}

// The heading every listing page opens with: a title that reads as one, a small note of
// what is on the page, and room for a line or two of description.
export default function PageHeader({ title, meta, children }: Props) {
  return (
    <header className="px-6 pt-10 pb-8 md:pt-14 md:pb-10">
      <h1 className="text-3xl font-sans tracking-tight md:text-4xl">{title}</h1>
      {meta && <p className="mt-3 text-xs font-mono tracking-widest uppercase text-ink/60">{meta}</p>}
      {children}
    </header>
  )
}
