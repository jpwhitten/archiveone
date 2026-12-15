import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ContactLink } from '@/components/layout/PolicyPage'
import RefreshWhileWaiting from '@/components/order/RefreshWhileWaiting'
import { buildOrderStatus, isSessionId, type OrderStatusView } from '@/lib/order-status'
import { getOrderForStatus } from '@/lib/sanity/orders'

// Always read fresh: the order changes as it is made and shipped.
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Your order',
  robots: { index: false, follow: false },
  // The address of this page is the key to it, so it is never passed on to courier sites.
  referrer: 'no-referrer',
}

const LABEL = 'text-xs font-mono tracking-widest uppercase text-ink/60'
const BUTTON =
  'inline-block border border-ink px-8 py-3 text-xs font-mono tracking-widest uppercase transition-colors hover:bg-ink hover:text-paper'

const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/London' })
function formatDay(iso?: string): string | undefined {
  if (!iso) return undefined
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? undefined : day.format(date)
}

function Frame({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto max-w-xl px-6 py-16 md:py-24">{children}</div>
}

function Steps({ steps }: { steps: OrderStatusView['steps'] }) {
  if (steps.length === 0) return null
  return (
    <ol className="mt-10 grid grid-cols-3 gap-3">
      {steps.map(step => (
        <li key={step.label} aria-current={step.state === 'current' ? 'step' : undefined}>
          <div className="h-0.5 bg-ink/15">
            <div className={`h-full bg-ink ${step.state === 'done' ? 'w-full' : step.state === 'current' ? 'w-1/2' : 'w-0'}`} />
          </div>
          <p className={`mt-3 text-xs font-mono leading-snug ${step.state === 'todo' ? 'text-ink/60' : 'text-ink'}`}>
            {step.label}
            <span className="sr-only">
              {step.state === 'done' ? ' (done)' : step.state === 'current' ? ' (in progress)' : ' (not yet)'}
            </span>
          </p>
        </li>
      ))}
    </ol>
  )
}

function Parcels({ parcels }: { parcels: OrderStatusView['parcels'] }) {
  if (parcels.length === 0) return null
  return (
    <section className="mt-12 border-t border-ink/10 pt-8">
      <h2 className={LABEL}>{parcels.length > 1 ? 'Parcels' : 'Your parcel'}</h2>
      <ul className="mt-2 divide-y divide-ink/10">
        {parcels.map((parcel, i) => {
          const sent = formatDay(parcel.dispatchedAt)
          return (
            <li key={parcel.key} className="py-5 first:pt-4">
              {parcels.length > 1 && (
                <p className="mb-2 text-xs font-mono text-ink/60">
                  Parcel {i + 1} of {parcels.length}
                </p>
              )}
              {parcel.contents.map(line => (
                <p key={line} className="mb-3 text-sm">
                  {line}
                </p>
              ))}
              <div className="space-y-1 text-sm font-mono text-ink/70">
                {parcel.carrier && <p>{parcel.carrier}</p>}
                <p className={parcel.trackingNumber ? 'break-all text-ink' : undefined}>
                  {parcel.trackingNumber ? (
                    <>
                      <span className="sr-only">Tracking number </span>
                      {parcel.trackingNumber}
                    </>
                  ) : (
                    'Sent without tracking'
                  )}
                </p>
                {sent && <p>Sent {sent}</p>}
              </div>
              {parcel.trackingUrl && (
                <a href={parcel.trackingUrl} target="_blank" rel="noopener noreferrer" className={`${BUTTON} mt-5`}>
                  Track parcel
                </a>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export default async function OrderStatusPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!isSessionId(id)) notFound()

  let order
  try {
    order = await getOrderForStatus(id)
  } catch (err) {
    console.error('Order page could not read the order:', err)
    return (
      <Frame>
        <h1 className="text-3xl font-sans tracking-tight md:text-4xl">We could not load your order</h1>
        <p className="mt-6 text-sm leading-relaxed text-ink/80">
          Something went wrong on our side. Your order is not affected. Try again in a few minutes, or
          email <ContactLink /> and we will tell you where it is.
        </p>
      </Frame>
    )
  }

  // The link is in the confirmation email, which can arrive a few seconds before the
  // order record is written. Wait for it rather than calling the order missing.
  if (!order) {
    return (
      <Frame>
        <RefreshWhileWaiting />
        <h1 className="text-3xl font-sans tracking-tight md:text-4xl">Finding your order</h1>
        <p className="mt-6 text-sm leading-relaxed text-ink/80">
          If you have just paid, your order takes a minute to appear here. This page checks again by
          itself for the next minute.
        </p>
        <p className="mt-4 text-sm leading-relaxed text-ink/80">
          Still nothing? Email <ContactLink /> with the order reference from your confirmation email.
        </p>
      </Frame>
    )
  }

  const view = buildOrderStatus(order)
  const placed = formatDay(view.placedAt)

  return (
    <Frame>
      <p className={LABEL}>
        Order {view.ref}
        {placed && ` · ${placed}`}
      </p>
      <h1 className="mt-4 text-3xl font-sans tracking-tight text-balance md:text-4xl">{view.headline}</h1>
      <p className="mt-6 text-sm leading-relaxed text-ink/80">{view.detail}</p>
      {view.test && (
        <p className="mt-6 bg-mist px-4 py-3 text-xs font-mono text-ink/70">
          Test order. Nothing was charged, and any tracking details below are placeholders.
        </p>
      )}

      <Steps steps={view.steps} />
      <Parcels parcels={view.parcels} />

      <section className="mt-12 border-t border-ink/10 pt-8">
        <h2 className={LABEL}>In this order</h2>
        <ul className="mt-2 divide-y divide-ink/10">
          {view.items.map((item, i) => (
            <li key={i} className="flex items-baseline justify-between gap-6 py-4">
              <div>
                <p className="text-sm">{item.title}</p>
                <p className="mt-1 text-sm font-mono text-ink/60">{item.label}</p>
              </div>
              <p className="shrink-0 text-sm font-mono">× {item.qty}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-12 border-t border-ink/10 pt-8">
        <h2 className={LABEL}>Need a hand?</h2>
        <p className="mt-4 text-sm leading-relaxed text-ink/80">
          Email <ContactLink /> and quote order {view.ref}. Delivery times and what to do if something
          arrives damaged are on the{' '}
          <Link href="/delivery" className="underline underline-offset-4 transition-opacity hover:opacity-50">
            delivery
          </Link>{' '}
          and{' '}
          <Link href="/returns" className="underline underline-offset-4 transition-opacity hover:opacity-50">
            returns
          </Link>{' '}
          pages.
        </p>
      </section>
    </Frame>
  )
}
