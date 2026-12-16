import { SITE_DOMAIN } from '@/lib/site'

// The shared look of the emails the shop sends to its owner (OWNER_EMAIL): the same grey page,
// white card and type as the customer emails, laid out for scanning: a status banner first
// (all fine, or what to do), then labelled sections. Everything passed in as text is escaped;
// only the *Html arguments are trusted, and they are built from escaped pieces here.

export const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const SANS = '-apple-system,Segoe UI,Helvetica,Arial,sans-serif'
const MONO = 'ui-monospace,Menlo,Consolas,monospace'
export const LABEL = `font:11px ${MONO};letter-spacing:1.5px;text-transform:uppercase;color:#9a9a9a`

export type Tone = 'ok' | 'warn' | 'info'
const TONES: Record<Tone, { bar: string; bg: string; ink: string }> = {
  ok: { bar: '#2f7d4f', bg: '#eef6f0', ink: '#1d4d31' },
  warn: { bar: '#c08a00', bg: '#fff6dc', ink: '#5c4300' },
  info: { bar: '#0a0a0a', bg: '#f3f3f3', ink: '#333333' },
}

/** A coloured banner: what happened, in a line or two. */
export function banner(tone: Tone, title: string, text?: string): string {
  const t = TONES[tone]
  return `<div style="border-left:3px solid ${t.bar};background:${t.bg};padding:14px 16px">
    <div style="font:600 15px ${SANS};color:${t.ink}">${escapeHtml(title)}</div>
    ${text ? `<div style="font:14px ${SANS};line-height:1.55;color:${t.ink};margin-top:4px">${escapeHtml(text)}</div>` : ''}
  </div>`
}

/** A labelled block of the card. */
export function section(label: string, innerHtml: string): string {
  return `<div style="${LABEL}">${escapeHtml(label)}</div><div style="margin-top:8px">${innerHtml}</div>`
}

/** Label/value pairs, one per row: order ref, total, provider… Values are text. */
export function details(rows: [string, string | undefined][]): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows
    .filter((r): r is [string, string] => Boolean(r[1]))
    .map(
      ([k, v]) => `<tr>
        <td style="padding:7px 0;border-bottom:1px solid #f0f0f0;font:13px ${MONO};color:#888;width:38%;vertical-align:top">${escapeHtml(k)}</td>
        <td style="padding:7px 0;border-bottom:1px solid #f0f0f0;font:14px ${SANS};color:#0a0a0a;vertical-align:top;word-break:break-word">${escapeHtml(v)}</td>
      </tr>`
    )
    .join('')}</table>`
}

/** Items with a quantity, as in the order emails. `detail` is the size/frame line. */
export function items(lines: { title: string; detail?: string; qty: number }[]): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${lines
    .map(
      l => `<tr>
        <td style="padding:12px 0;border-bottom:1px solid #eee;font:15px ${SANS};color:#0a0a0a">${escapeHtml(l.title)}${
          l.detail ? `<div style="font:13px ${MONO};color:#666;margin-top:3px">${escapeHtml(l.detail)}</div>` : ''
        }</td>
        <td style="padding:12px 0;border-bottom:1px solid #eee;text-align:right;font:14px ${MONO};white-space:nowrap">×&nbsp;${Math.max(1, Math.floor(l.qty))}</td>
      </tr>`
    )
    .join('')}</table>`
}

/** Plain paragraphs of text. */
export function paragraphs(lines: string[]): string {
  return lines.map(l => `<p style="font:15px ${SANS};line-height:1.6;color:#333;margin:0 0 12px">${escapeHtml(l)}</p>`).join('')
}

/** A short list, e.g. order references. */
export function list(entries: string[]): string {
  return `<div style="font:14px ${MONO};line-height:1.8;color:#0a0a0a">${entries.map(escapeHtml).join('<br>')}</div>`
}

/** A link styled as the outlined button the customer emails use. Only https links are kept. */
export function button(href: string | undefined, text: string): string {
  if (!href || !/^https:\/\//.test(href)) return ''
  return `<a href="${escapeHtml(href)}" style="display:inline-block;border:1px solid #0a0a0a;padding:10px 22px;font:11px ${MONO};letter-spacing:1.5px;text-transform:uppercase;color:#0a0a0a;text-decoration:none">${escapeHtml(text)}</a>`
}

export interface OwnerEmail {
  /** The big line at the top, e.g. "New order · £180.00". */
  heading: string
  /** The small caps line under it, e.g. "Ref ENQYOQGK · Sent to Prodigi". */
  sub?: string
  /** Already-built blocks (banner, section…), stacked with space between. */
  blocks: string[]
}

export function ownerEmail({ heading, sub, blocks }: OwnerEmail): string {
  return `
<div style="background:#f5f5f5;padding:32px 16px;font:15px ${SANS};color:#0a0a0a">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #eaeaea">
    <tr><td style="padding:30px 32px 6px">
      <div style="font:12px ${MONO};letter-spacing:3px;text-transform:uppercase">Archive Nº1 <span style="color:#9a9a9a">· Shop</span></div>
      <div style="font:22px ${SANS};margin-top:18px">${escapeHtml(heading)}</div>
      ${sub ? `<div style="${LABEL};margin-top:6px">${escapeHtml(sub)}</div>` : ''}
    </td></tr>
    ${blocks
      .filter(Boolean)
      .map(b => `<tr><td style="padding:18px 32px 4px">${b}</td></tr>`)
      .join('')}
    <tr><td style="padding:14px 32px 26px"></td></tr>
  </table>
  <div style="max-width:600px;margin:14px auto 0;${LABEL};text-align:center">Sent to you by ${SITE_DOMAIN}</div>
</div>`
}
