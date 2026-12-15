/**
 * Apply each photo's "Print crop position" (set in Studio) to its print file.
 *
 * The print lab fills the paper from the centre of the file it is given, so moving a crop
 * means giving it a file whose centre is where the crop should sit. For every photo whose
 * position has changed, this cuts that file from the print master at full quality, uploads
 * it, and records it on the photo. Orders then print from it, and the shop's preview shows
 * the same crop. A photo set back to centred goes back to printing from its master.
 *
 * Usage:
 *   npm run apply-crops                    every photo that needs it
 *   npm run apply-crops -- <photo-slug>    one photo
 *   npm run apply-crops -- --dry           show what would change, change nothing
 *   npm run apply-crops -- --dry --out <folder>   also save the cut files there to look at
 *
 * Needs NEXT_PUBLIC_SANITY_PROJECT_ID and a SANITY_API_TOKEN with write access (.env.local).
 * Safe to run again: photos that are already up to date are left alone. The master is
 * never changed.
 */

import { createClient } from '@sanity/client'
import sharp from 'sharp'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { CENTRED, cropAxis, cropFamily, isFullRect, sheetRatio, trimFor, type CropRect } from '../lib/print-crop'
import { SANITY_DATASET, SANITY_PROJECT_ID } from '../lib/sanity/config'

function loadEnv() {
  try {
    const content = readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
    for (const line of content.split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
      if (m && process.env[m[1]] === undefined) {
        process.env[m[1]] = m[2].replace(/^["']|["']$/g, '').trim()
      }
    }
  } catch {
    /* no .env.local — rely on the real environment */
  }
}
loadEnv()

const args = process.argv.slice(2)
const dryRun = args.includes('--dry')
const outIndex = args.indexOf('--out')
const outDir = outIndex >= 0 ? args[outIndex + 1] : undefined
const slugArg = args.find((a, i) => !a.startsWith('--') && i !== outIndex + 1)

if (outIndex >= 0 && !outDir) {
  console.error('--out needs a folder')
  process.exit(1)
}
if (!dryRun && !process.env.SANITY_API_TOKEN) {
  console.error('✗ SANITY_API_TOKEN is not set (needed to upload the cut files). Use --dry to preview.')
  process.exit(1)
}

const sanity = createClient({
  projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || SANITY_PROJECT_ID,
  dataset: process.env.NEXT_PUBLIC_SANITY_DATASET || SANITY_DATASET,
  apiVersion: '2024-01-01',
  token: process.env.SANITY_API_TOKEN,
  useCdn: false,
})

interface PhotoRow {
  _id: string
  title: string
  slug: string
  cropPosition?: number
  sizes?: string[]
  master?: { _id: string; url: string; extension: string }
  applied?: { position?: number; source?: string; fileId?: string }
}

/** Whole pixels for a fractional rectangle, kept inside the image. */
export function pixelRect(rect: CropRect, width: number, height: number) {
  const left = Math.min(width - 1, Math.max(0, Math.round(rect.left * width)))
  const top = Math.min(height - 1, Math.max(0, Math.round(rect.top * height)))
  return {
    left,
    top,
    width: Math.max(1, Math.min(width - left, Math.round(rect.width * width))),
    height: Math.max(1, Math.min(height - top, Math.round(rect.height * height))),
  }
}

async function cut(master: Buffer, extension: string, position: number, sizes: string[] | undefined) {
  const source = await sharp(master, { limitInputPixels: false }).metadata()
  // Measured the right way up, whatever way round the camera stored it.
  const width = source.autoOrient?.width ?? source.width
  const height = source.autoOrient?.height ?? source.height
  const ratio = width / height
  // Cut for the family that crops the photo: on a 3:2 photo also sold in A sizes, the A sizes.
  const family = cropFamily(ratio, sizes)
  const trim = trimFor(ratio, sheetRatio(ratio, family), position)
  const px = pixelRect(trim, width, height)

  // One pass, decoded once and encoded once: turn upright, cut, and write at full quality
  // with no colour subsampling, keeping the master's own colour profile. This file is what
  // gets printed.
  let image = sharp(master, { limitInputPixels: false }).autoOrient().extract(px).keepIccProfile()
  image = extension === 'png' ? image.png() : image.jpeg({ quality: 100, chromaSubsampling: '4:4:4' })

  return {
    buffer: await image.toBuffer(),
    width,
    height,
    family,
    px,
    // What was really cut, after rounding to whole pixels.
    rect: { left: px.left / width, top: px.top / height, width: px.width / width, height: px.height / height },
  }
}

async function removeFile(fileId: string | undefined, keep?: string) {
  if (!fileId || fileId === keep) return
  try {
    await sanity.delete(fileId)
  } catch (err) {
    // Still referenced somewhere (or already gone): leave it be.
    console.log(`    (old cut file ${fileId} was not removed: ${String(err).slice(0, 120)})`)
  }
}

async function main() {
  const photos = await sanity.fetch<PhotoRow[]>(
    `*[_type == "photo" && !(_id in path("drafts.**")) ${slugArg ? '&& slug.current == $slug' : ''}] | order(title asc) {
      _id, title, "slug": slug.current, cropPosition,
      "sizes": variants[].size,
      "master": printFile.asset->{ _id, url, extension },
      "applied": printCrop{ position, source, "fileId": file.asset._ref }
    }`,
    slugArg ? { slug: slugArg } : {}
  )
  if (slugArg && photos.length === 0) {
    console.error(`✗ No published photo with the slug "${slugArg}"`)
    process.exit(1)
  }

  console.log(dryRun ? 'Dry run: nothing will be changed.\n' : '')
  let changed = 0
  let failed = 0

  for (const photo of photos) {
    const wanted = photo.cropPosition ?? CENTRED
    const valid = Boolean(photo.applied?.fileId && photo.master && photo.applied.source === photo.master._id)
    const applied = valid ? photo.applied?.position ?? CENTRED : CENTRED
    const label = photo.slug.padEnd(16)

    try {
      if (!photo.master) {
        if (photo.applied) {
          console.log(`${label} master removed → clearing the old crop`)
          if (!dryRun) {
            await sanity.patch(photo._id).unset(['printCrop']).commit()
            await removeFile(photo.applied.fileId)
          }
          changed++
        } else if (wanted !== CENTRED) {
          console.log(`${label} position ${wanted} set, but there is no print master to cut → skipped`)
        }
        continue
      }

      if (wanted === applied && (valid || !photo.applied)) continue // up to date

      if (wanted === CENTRED) {
        console.log(`${label} back to centred → printing from the master again`)
        if (!dryRun) {
          await sanity.patch(photo._id).unset(['printCrop']).commit()
          await removeFile(photo.applied?.fileId)
        }
        changed++
        continue
      }

      const extension = photo.master.extension.toLowerCase()
      if (!['jpg', 'jpeg', 'png'].includes(extension)) {
        console.log(`${label} master is a .${extension} file, which cannot be printed or cut → skipped`)
        continue
      }

      const res = await fetch(photo.master.url)
      if (!res.ok) throw new Error(`could not download the master (${res.status})`)
      const master = Buffer.from(await res.arrayBuffer())
      const result = await cut(master, extension, wanted, photo.sizes)
      const ratio = result.width / result.height

      if (!cropAxis(ratio, sheetRatio(ratio, result.family)) || isFullRect(result.rect)) {
        console.log(`${label} position ${wanted} set, but the master is the paper's shape: nothing to move → skipped`)
        continue
      }

      const { px } = result
      console.log(
        `${label} position ${applied} → ${wanted}: master ${result.width}×${result.height}, keeping ${px.width}×${px.height} from (${px.left}, ${px.top}), ${(result.buffer.length / 1e6).toFixed(1)} MB`
      )
      const filename = `${photo.slug}-crop-${wanted}.${extension === 'png' ? 'png' : 'jpg'}`
      if (outDir) {
        mkdirSync(outDir, { recursive: true })
        writeFileSync(join(outDir, filename), result.buffer)
      }
      if (!dryRun) {
        const asset = await sanity.assets.upload('file', result.buffer, {
          filename,
          contentType: extension === 'png' ? 'image/png' : 'image/jpeg',
        })
        await sanity
          .patch(photo._id)
          .set({
            printCrop: {
              position: wanted,
              source: photo.master._id,
              rect: result.rect,
              file: { _type: 'file', asset: { _type: 'reference', _ref: asset._id } },
            },
          })
          .commit()
        await removeFile(photo.applied?.fileId, asset._id)
      }
      changed++
    } catch (err) {
      failed++
      console.error(`${label} ✗ ${String(err)}`)
    }
  }

  const verb = dryRun ? 'would change' : 'changed'
  console.log(`\n${photos.length} photo${photos.length === 1 ? '' : 's'} checked, ${changed} ${verb}${failed ? `, ${failed} failed` : ''}.`)
  if (failed) process.exit(1)
}

main()
