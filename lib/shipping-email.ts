import { safeTrackingUrl } from '@/lib/tracking-url'
import { signedNote, replyFooter } from '@/lib/order-email'

export { safeTrackingUrl }

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export interface Parcel {
  carrier?: string
  service?: string
  trackingNumber?: string
  trackingUrl?: string
  /** What is in the parcel, e.g. "Inca Terns — A3 · Black". Empty if unknown. */
  contents: string[]
}

export interface ShippingEmailInput {
  customerName: string
  orderRef: string
  parcels: Parcel[]
  /** True when other parts of the order have not shipped yet. */
  moreToCome: boolean
  /** Sandbox orders carry made-up tracking numbers; say so. */
  test?: boolean
  /** The customer's order page on the site, when the site's address is known. */
  statusUrl?: string
}

const LABEL = 'font:11px ui-monospace,Menlo,monospace;letter-spacing:1.5px;text-transform:uppercase;color:#9a9a9a'
const BODY = 'font:15px -apple-system,Segoe UI,sans-serif'

function parcelHtml(parcel: Parcel, index: number, count: number): string {
  const url = safeTrackingUrl(parcel.trackingUrl)
  const carrier = [parcel.carrier, parcel.service].filter(Boolean).join(' · ')
  const contents = parcel.contents
    .map(c => `<div style="${BODY};color:#0a0a0a;margin-top:6px">${escapeHtml(c)}</div>`)
    .join('')
  const mono = (size: number, color: string, top: number) =>
    `font:${size}px ui-monospace,Menlo,monospace;color:${color};margin-top:${top}px`
  const tracking = parcel.trackingNumber
    ? `<div style="${mono(14, '#0a0a0a', carrier ? 4 : 14)}">${escapeHtml(parcel.trackingNumber)}</div>`
    : `<div style="${mono(13, '#666', carrier ? 4 : 14)}">This parcel is sent without tracking.</div>`
  const button = url
    ? `<div style="margin-top:16px"><a href="${escapeHtml(url)}" style="display:inline-block;border:1px solid #0a0a0a;padding:11px 26px;font:11px ui-monospace,Menlo,monospace;letter-spacing:1.5px;text-transform:uppercase;color:#0a0a0a;text-decoration:none">Track parcel</a></div>`
    : ''
  return `
    <tr><td style="padding:24px 32px 4px">
      <div style="border-top:1px solid #eee;padding-top:22px">
        <div style="${LABEL}">${count > 1 ? `Parcel ${index + 1} of ${count}` : 'Your parcel'}</div>
        ${contents}
        ${carrier ? `<div style="${mono(13, '#666', 14)}">${escapeHtml(carrier)}</div>` : ''}
        ${tracking}
        ${button}
      </div>
    </td></tr>`
}

export function buildShippingEmail(input: ShippingEmailInput): { subject: string; html: string } {
  const { parcels, orderRef, moreToCome, test } = input
  const statusUrl = safeTrackingUrl(input.statusUrl)
  const firstName = input.customerName.split(' ')[0] || 'there'
  const several = parcels.length > 1
  const headline = moreToCome ? 'Part of your order is on its way' : 'Your order is on its way'
  const prints = parcels.reduce((n, p) => n + Math.max(1, p.contents.length), 0)
  const intro = several
    ? 'Your prints have been made and handed to the courier. They are travelling in separate parcels, so they may not arrive together.'
    : `Your ${prints > 1 ? 'prints have' : 'print has'} been made and handed to the courier.`
  const more = moreToCome
    ? ' The rest of your order is still being made and will follow separately — we will email you again when it ships.'
    : ''

  const html = `
<div style="background:#f5f5f5;padding:32px 16px;${BODY};color:#0a0a0a">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #eaeaea">
    <tr><td style="padding:36px 32px 8px;text-align:center">
      <div style="font:13px ui-monospace,Menlo,monospace;letter-spacing:3px;text-transform:uppercase">Archive Nº1</div>
      <div style="font:24px -apple-system,Segoe UI,sans-serif;margin-top:22px">${escapeHtml(headline)}</div>
      <div style="${LABEL};margin-top:8px">Order ${escapeHtml(orderRef)}</div>
    </td></tr>

    <tr><td style="padding:18px 32px 8px">
      <div style="${BODY};line-height:1.65;color:#444;text-align:center">
        Hi ${escapeHtml(firstName)}. ${intro}${more}
      </div>
      ${test ? `<div style="font:12px ui-monospace,Menlo,monospace;color:#8a6d00;background:#fff8dc;padding:10px 12px;margin-top:16px;text-align:center">Test order — the tracking details below are placeholders.</div>` : ''}
    </td></tr>

    ${parcels.map((p, i) => parcelHtml(p, i, parcels.length)).join('')}

    <tr><td style="padding:28px 32px 4px">
      <div style="font:13px -apple-system,Segoe UI,sans-serif;line-height:1.6;color:#666;text-align:center">
        Tracking can take a day or so to show its first update.${statusUrl ? `<br><a href="${escapeHtml(statusUrl)}" style="color:#0a0a0a">View your order</a>` : ''}
      </div>
    </td></tr>

    ${signedNote(
      moreToCome
        ? "I hope you love it. The rest of your order is still being made, and you will hear from me the moment it leaves. Thank you again for supporting my work."
        : 'I hope it looks wonderful on your wall. Thank you again for supporting my work; it really does mean a lot.'
    )}
    <tr><td style="padding:0 0 30px"></td></tr>
  </table>
  <div style="max-width:600px;margin:14px auto 0;${LABEL};text-align:center">${replyFooter}</div>
</div>`

  const subject = `${test ? '[Test] ' : ''}${headline} — Archive Nº1 order ${orderRef}`
  return { subject, html }
}
