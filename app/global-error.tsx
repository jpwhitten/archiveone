'use client' // Error boundaries must be Client Components

import './globals.css'

// The last resort, when even the site's layout fails. It replaces the whole page, so it
// brings its own <html> and <body>.
export default function GlobalError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string }
  unstable_retry: () => void
}) {
  return (
    <html lang="en">
      <body className="bg-paper text-ink">
        <title>Something went wrong — Archive Nº1</title>
        <main className="flex min-h-screen items-center justify-center px-6">
          <div className="max-w-md text-center">
            <p className="text-xs font-mono tracking-widest uppercase text-ink/60">Archive Nº1</p>
            <h1 className="mt-4 mb-3 text-2xl">Something went wrong</h1>
            <p className="mb-10 text-sm font-mono leading-relaxed text-ink/60">
              The site couldn’t be loaded just now. Please try again in a moment.
            </p>
            <button
              type="button"
              onClick={() => unstable_retry()}
              className="border border-ink px-7 py-3 text-xs font-mono tracking-widest uppercase transition-colors hover:bg-ink hover:text-paper"
            >
              Try again
            </button>
            {error.digest && <p className="mt-10 text-[10px] font-mono text-ink/40">Ref {error.digest}</p>}
          </div>
        </main>
      </body>
    </html>
  )
}
