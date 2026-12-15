'use client'

import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { resolveChoice, type ResolvedChoice } from '@/lib/print-choice'
import type { Photo, PrintVariant } from '@/lib/types'

interface PrintChoice extends ResolvedChoice {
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
  const [size, setChosenSize] = useState<PrintVariant['size']>(photo.variants?.[0]?.size ?? 'A4')
  const [frame, setFrame] = useState<PrintVariant['frame']>('Unframed')
  const [wantsMount, setWantsMount] = useState(false)

  // A frame not made at the new size would leave nothing to buy, so it falls back to unframed.
  const setSize = useCallback(
    (next: PrintVariant['size']) => {
      setChosenSize(next)
      setFrame(current => (photo.variants?.some(v => v.size === next && v.frame === current) ? current : 'Unframed'))
    },
    [photo.variants]
  )

  const value = useMemo(
    () => ({ size, frame, setSize, setFrame, setWantsMount, ...resolveChoice(photo.variants, size, frame, wantsMount) }),
    [photo.variants, size, frame, wantsMount, setSize]
  )

  return <PrintChoiceContext.Provider value={value}>{children}</PrintChoiceContext.Provider>
}

export function usePrintChoice(): PrintChoice {
  const choice = useContext(PrintChoiceContext)
  if (!choice) throw new Error('usePrintChoice must be used inside a PrintChoiceProvider')
  return choice
}
