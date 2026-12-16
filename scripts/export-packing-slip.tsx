/**
 * Writes the packing slip template (the version for every order, with no order details) as an
 * A4 PNG at 300 dpi, for Prodigi's dashboard: Settings → Branding → packing slip (black and white).
 *
 * Usage: npm run packing-slip -- [output.png]   (default: packing-slip.png)
 */
import { writeFileSync } from 'node:fs'
import { ImageResponse } from 'next/og'
import { PackingSlipSheet, SLIP_HEIGHT, SLIP_WIDTH, packingSlipFonts, packingSlipLogo } from '../components/PackingSlipSheet'

const out = process.argv[2] ?? 'packing-slip.png'

async function main() {
  const png = new ImageResponse(<PackingSlipSheet logo={await packingSlipLogo()} />, { width: SLIP_WIDTH, height: SLIP_HEIGHT, fonts: await packingSlipFonts() })
  writeFileSync(out, Buffer.from(await png.arrayBuffer()))
  console.log(`✓ Wrote ${out} (A4, ${SLIP_WIDTH} × ${SLIP_HEIGHT} px, 300 dpi)`)
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
