'use client'

import { createContext, useContext, useMemo, useState } from 'react'
import { frameAt, resolveChoice, type ResolvedChoice } from '@/lib/print-choice'
import { availableIn } from '@/lib/frame-availability'
import { useDeliveryRegion } from './useDeliveryRegion'
import type { Photo, PrintVariant } from '@/lib/types'

interface PrintChoice extends ResolvedChoice {
  /** The photo's variants that can be delivered to the visitor's region. */
  variants: PrintVariant[]
  size: PrintVariant['size']
  frame: PrintVariant['frame']
  setSize: (size: PrintVariant['size']) => void
  setFrame: (frame: PrintVariant['frame']) => void
  setWantsMount: (wants: boolean) => void
}

const PrintChoiceContext = createContext<PrintChoice | null>(null)

// The size, frame and mount picked on a print's page. Shared so the pictures of the print
// and the buttons that choose it can sit in different parts of the page and stay in step.
export function PrintChoiceProvider({ photo, children }: { photo: Pick<Photo, 'variants'>; children: React.ReactNode }) {
  const [size, setSize] = useState<PrintVariant['size']>(photo.variants?.[0]?.size ?? 'A4')
  const [wantedFrame, setFrame] = useState<PrintVariant['frame']>('Unframed')
  const [wantsMount, setWantsMount] = useState(false)
  // Some frames are made for one region only (metal for North America), so the page offers
  // what can be delivered where the visitor says they are, and follows them if they change it.
  const region = useDeliveryRegion()

  const value = useMemo(() => {
    const variants = photo.variants?.filter(v => availableIn(v, region)) ?? []
    // What was picked, or the nearest frame sold at this size and in this region.
    const frame = frameAt(variants, size, wantedFrame)
    return { variants, size, frame, setSize, setFrame, setWantsMount, ...resolveChoice(variants, size, frame, wantsMount) }
  }, [photo.variants, region, size, wantedFrame, wantsMount])

  return <PrintChoiceContext.Provider value={value}>{children}</PrintChoiceContext.Provider>
}

export function usePrintChoice(): PrintChoice {
  const choice = useContext(PrintChoiceContext)
  if (!choice) throw new Error('usePrintChoice must be used inside a PrintChoiceProvider')
  return choice
}
