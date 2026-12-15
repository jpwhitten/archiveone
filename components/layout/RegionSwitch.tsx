'use client'

import { setDeliveryRegion, useDeliveryRegion } from '@/components/shop/useDeliveryRegion'
import { parseRegion } from '@/lib/delivery-region'

// Where the visitor's prints will be delivered. It decides which frame the shop previews:
// North America's frames are made by a different maker, with a slimmer moulding.
export default function RegionSwitch() {
  const region = useDeliveryRegion()
  return (
    <label className="flex items-center gap-2 text-sm font-mono">
      <span className="text-ink/60">Delivering to</span>
      <select
        value={region}
        onChange={e => {
          const next = parseRegion(e.target.value)
          if (next) setDeliveryRegion(next)
        }}
        className="border-b border-ink/20 bg-transparent py-0.5 pr-1 hover:border-ink focus:border-ink focus:outline-none"
      >
        <option value="world">UK, Europe &amp; worldwide</option>
        <option value="na">US, Canada &amp; Mexico</option>
      </select>
    </label>
  )
}
