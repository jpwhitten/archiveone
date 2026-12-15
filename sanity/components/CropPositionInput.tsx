'use client'

import { set, unset, useFormValue, type NumberInputProps } from 'sanity'
import { createImageUrlBuilder } from '@sanity/image-url'
import CropPositionControl from './CropPositionControl'
import { CENTRED, cropFamily, sheetRatio } from '../../lib/print-crop'
import { SANITY_DATASET, SANITY_PROJECT_ID } from '../../lib/sanity/config'

const builder = createImageUrlBuilder({ projectId: SANITY_PROJECT_ID, dataset: SANITY_DATASET })

interface AssetRef { asset?: { _ref?: string } }
interface AppliedCrop { position?: number; source?: string }

/** An image asset's id carries its pixel size: "image-<hash>-3600x4500-jpg". */
function ratioFromRef(ref: string | undefined): number | undefined {
  const m = ref?.match(/-(\d+)x(\d+)-[a-z0-9]+$/i)
  return m ? Number(m[1]) / Number(m[2]) : undefined
}

// The Studio field for a photo's print crop: reads the photo and what has already been
// applied from the document, and hands the drawing to CropPositionControl.
export default function CropPositionInput(props: NumberInputProps) {
  const image = useFormValue(['image']) as AssetRef | undefined
  const variants = useFormValue(['variants']) as { size?: string }[] | undefined
  const printFile = useFormValue(['printFile']) as AssetRef | undefined
  const applied = useFormValue(['printCrop']) as AppliedCrop | undefined

  const ref = image?.asset?._ref
  const imageRatio = ratioFromRef(ref)
  // A 3:2 photo also sold in A sizes: the crop is for the A sizes, the 3:2 prints are uncut.
  const family = cropFamily(imageRatio, variants?.map(v => v.size))
  const masterRef = printFile?.asset?._ref

  const wanted = props.value ?? CENTRED
  const appliedPosition = applied && applied.source === masterRef ? applied.position ?? CENTRED : CENTRED
  const status = !masterRef ? (wanted === CENTRED ? undefined : 'no-master') : wanted === appliedPosition ? 'applied' : 'pending'

  return (
    <CropPositionControl
      // Only the asset: the crop is worked out on the whole photo, whatever its web hotspot.
      imageUrl={ref ? builder.image({ asset: { _ref: ref } }).width(800).auto('format').url() : undefined}
      imageRatio={imageRatio}
      sheet={imageRatio ? sheetRatio(imageRatio, family) : undefined}
      value={props.value}
      readOnly={props.readOnly}
      status={status}
      onChange={next => props.onChange(next == null ? unset() : set(next))}
    />
  )
}
