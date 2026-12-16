import { variantLabel } from '@/lib/types'
import { formatPrice } from '@/lib/price'
import { OWNER_NAME, SITE_DOMAIN } from '@/lib/site'

// The confirmation a customer gets once they have paid. Everything in it that came from the
// customer or from Sanity is escaped: a name typed at checkout is not trusted as HTML.

export const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export interface ConfirmationLine {
  photoTitle: string
  size?: string
  frame?: string
  mount?: boolean
  qty: number
  /** A small square picture of the photo; omitted when there is none. */
  imageUrl?: string
}

export interface ConfirmationInput {
  customerName: string
  orderRef: string
  /** Pence. */
  total: number
  statusUrl?: string
  lines: ConfirmationLine[]
  addressLines: string[]
}

const LABEL = 'font:11px ui-monospace,Menlo,monospace;letter-spacing:1.5px;text-transform:uppercase;color:#9a9a9a'

/** A short note from the photographer, signed by hand-ish: closes the customer emails. */
export function signedNote(text: string): string {
  return `
    <tr><td style="padding:26px 32px 6px">
      <div style="border-top:1px solid #eee;padding-top:26px;text-align:center">
        <div style="font:15px -apple-system,Segoe UI,sans-serif;line-height:1.7;color:#444;max-width:440px;margin:0 auto">${escapeHtml(text)}</div>
        <div style="font:italic 24px Georgia,'Times New Roman',serif;color:#0a0a0a;margin-top:16px">${escapeHtml(OWNER_NAME)}</div>
        <div style="${LABEL};margin-top:4px">Photographer · Archive Nº1</div>
      </div>
    </td></tr>`
}

/** The line under the card of every customer email. */
export const replyFooter = `Questions? Just reply, it comes straight to ${escapeHtml(OWNER_NAME)} · ${SITE_DOMAIN}`

function lineRow(i: ConfirmationLine): string {
  const picture = i.imageUrl && /^https:\/\//.test(i.imageUrl)
    ? `<img src="${escapeHtml(i.imageUrl)}" width="48" height="48" alt="" style="display:block;width:48px;height:48px;object-fit:cover;border-radius:2px;background:#f5f5f5">`
    : ''
  return `
    <tr>
      <td width="60" style="padding:14px 0;border-bottom:1px solid #eee;vertical-align:middle">${picture}</td>
      <td style="padding:14px 0 14px 14px;border-bottom:1px solid #eee;font:15px -apple-system,Segoe UI,sans-serif;color:#0a0a0a;vertical-align:middle">
        ${escapeHtml(i.photoTitle)}
        <div style="font:13px ui-monospace,Menlo,monospace;color:#666;margin-top:3px">${escapeHtml(variantLabel(i))}</div>
      </td>
      <td style="padding:14px 0;border-bottom:1px solid #eee;text-align:right;font:14px ui-monospace,Menlo,monospace;color:#0a0a0a;white-space:nowrap;vertical-align:middle">
        ×&nbsp;${Math.max(1, Math.floor(i.qty))}
      </td>
    </tr>`
}

export function confirmationSubject(orderRef: string): string {
  return `Your Archive Nº1 order — ${orderRef}`
}

export function confirmationHtml({ customerName, orderRef, total, statusUrl, lines, addressLines }: ConfirmationInput): string {
  const firstName = escapeHtml(customerName.trim().split(/\s+/)[0] || 'there')
  const totalText = formatPrice(total)
  const link = statusUrl ? escapeHtml(statusUrl) : ''
  return `
<div style="background:#f5f5f5;padding:32px 16px;font:15px -apple-system,Segoe UI,sans-serif;color:#0a0a0a">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #eaeaea">
    <tr><td style="padding:36px 32px 8px;text-align:center">
      <div style="font:13px ui-monospace,Menlo,monospace;letter-spacing:3px;text-transform:uppercase">Archive Nº1</div>
      <div style="font:24px -apple-system,Segoe UI,sans-serif;margin-top:22px">Thank you, ${firstName}</div>
      <div style="${LABEL};margin-top:8px">Order ${escapeHtml(orderRef)} · ${totalText}</div>
    </td></tr>

    <tr><td style="padding:18px 32px 8px">
      <div style="font:15px -apple-system,Segoe UI,sans-serif;line-height:1.65;color:#444;text-align:center">
        Your order has been received. Each print is made to order on archival fine-art paper and dispatched individually — expect a shipping notification within 3–5 business days.${link ? ' You can check on your order at any time.' : ''}
      </div>
      ${link ? `<div style="text-align:center;margin-top:22px"><a href="${link}" style="display:inline-block;border:1px solid #0a0a0a;padding:11px 26px;font:11px ui-monospace,Menlo,monospace;letter-spacing:1.5px;text-transform:uppercase;color:#0a0a0a;text-decoration:none">View your order</a></div>` : ''}
    </td></tr>

    <tr><td style="padding:28px 32px 8px">
      <div style="${LABEL}">Your order</div>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:6px">${lines.map(lineRow).join('')}</table>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
        <td style="padding:16px 0 0;font:13px ui-monospace,Menlo,monospace;color:#666">Total</td>
        <td style="padding:16px 0 0;text-align:right;font:14px ui-monospace,Menlo,monospace">${totalText}</td>
      </tr></table>
    </td></tr>

    <tr><td style="padding:24px 32px 8px">
      <div style="${LABEL}">Shipping to</div>
      <div style="font:15px -apple-system,Segoe UI,sans-serif;line-height:1.5;margin-top:8px">
        <strong>${escapeHtml(customerName)}</strong><br>${addressLines.map(escapeHtml).join('<br>')}
      </div>
    </td></tr>

    ${signedNote(
      "Every photograph in the archive is one I took myself, so it means a great deal that you'd want one on your wall. I hope it brings you as much joy as I had taking it. If anything isn't right, just reply to this email; it comes straight to me."
    )}
    <tr><td style="padding:0 0 30px"></td></tr>
  </table>
  <div style="max-width:600px;margin:14px auto 0;${LABEL};text-align:center">${replyFooter}</div>
</div>`
}
