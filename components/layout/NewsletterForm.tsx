'use client'

import { useState } from 'react'
import Link from 'next/link'

type State = { status: 'idle' | 'sending' | 'done' } | { status: 'error'; message: string }

export default function NewsletterForm() {
  const [email, setEmail] = useState('')
  const [company, setCompany] = useState('') // honeypot — hidden from people
  const [state, setState] = useState<State>({ status: 'idle' })

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (state.status === 'sending') return
    setState({ status: 'sending' })
    try {
      const res = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, company }),
      })
      if (res.ok) {
        setState({ status: 'done' })
        return
      }
      const data = await res.json().catch(() => ({}))
      setState({ status: 'error', message: data.error || 'Something went wrong. Please try again.' })
    } catch {
      setState({ status: 'error', message: 'Could not connect. Please try again.' })
    }
  }

  return (
    <div className="max-w-sm">
      <h2 className="text-xs font-mono tracking-widest uppercase text-ink/40 mb-3">New work by email</h2>

      {state.status === 'done' ? (
        <p role="status" className="text-sm leading-relaxed text-ink/80">
          Thank you — you are on the list.
        </p>
      ) : (
        <>
          <p className="text-sm leading-relaxed text-ink/60 mb-4">
            An occasional email when new prints join the archive. Nothing else.
          </p>
          <form onSubmit={onSubmit} className="flex border-b border-ink">
            <label htmlFor="newsletter-email" className="sr-only">
              Email address
            </label>
            <input
              id="newsletter-email"
              type="email"
              name="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              aria-describedby={state.status === 'error' ? 'newsletter-error' : undefined}
              className="min-w-0 flex-1 bg-transparent py-2 text-sm placeholder:text-ink/30 focus:outline-none"
            />
            {/* Honeypot: off-screen, skipped by keyboard and screen readers. */}
            <input
              type="text"
              name="company"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              value={company}
              onChange={e => setCompany(e.target.value)}
              className="absolute -left-[9999px] h-0 w-0 opacity-0"
            />
            <button
              type="submit"
              disabled={state.status === 'sending'}
              className="shrink-0 pl-4 text-xs font-mono tracking-widest uppercase hover:opacity-50 transition-opacity disabled:opacity-40"
            >
              {state.status === 'sending' ? 'Sending' : 'Sign up'}
            </button>
          </form>
          {state.status === 'error' && (
            <p id="newsletter-error" role="alert" className="mt-2 text-xs text-red-700">
              {state.message}
            </p>
          )}
          <p className="mt-3 text-xs text-ink/40">
            Unsubscribe at any time. See our{' '}
            <Link href="/privacy" className="underline underline-offset-4 hover:opacity-50 transition-opacity">
              privacy page
            </Link>
            .
          </p>
        </>
      )}
    </div>
  )
}
