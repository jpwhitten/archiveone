import { defineType, defineField, defineArrayMember } from 'sanity'
import { orderRankField, orderRankOrdering } from '@sanity/orderable-document-list'
import { FRAME_STYLES, PRINT_SIZES } from '../../lib/print-options'
import CropPositionInput from '../components/CropPositionInput'

export const photo = defineType({
  name: 'photo',
  title: 'Photo',
  type: 'document',
  orderings: [orderRankOrdering],
  fields: [
    orderRankField({ type: 'photo' }),
    defineField({
      name: 'title',
      type: 'string',
      validation: Rule => Rule.required(),
    }),
    defineField({
      name: 'slug',
      type: 'slug',
      options: { source: 'title' },
      validation: Rule => Rule.required(),
    }),
    defineField({
      name: 'image',
      type: 'image',
      options: { hotspot: true },
      validation: Rule => Rule.required(),
    }),
    defineField({
      name: 'alt',
      title: 'Alt text',
      type: 'string',
      description: 'What the photograph shows, for people using screen readers and for search engines, e.g. "Three Inca terns on a sea-worn rock at dusk". Leave blank to use the title.',
      validation: Rule => Rule.max(200),
    }),
    defineField({
      name: 'description',
      title: 'Story',
      type: 'text',
      rows: 6,
      description:
        'A few sentences about the photograph: where it was taken, what was happening, why you kept it. Shown on its print page under "About this photograph". The opening (about 150 characters) is also the text under the link in Google and in message previews, so start with the sentence you most want read. Leave a blank line between paragraphs. Leave empty to show nothing.',
    }),
    defineField({ name: 'location', type: 'string' }),
    defineField({
      name: 'collections',
      type: 'array',
      of: [defineArrayMember({ type: 'reference', to: [{ type: 'collection' }] })],
    }),
    defineField({ name: 'featured', type: 'boolean', initialValue: false }),
    defineField({ name: 'forSale', type: 'boolean', initialValue: false }),
    defineField({ name: 'editionSize', type: 'number', description: 'Leave blank for open edition' }),
    defineField({ name: 'editionSold', type: 'number', initialValue: 0, readOnly: true }),
    defineField({
      name: 'variants',
      title: 'Print Variants',
      type: 'array',
      of: [defineArrayMember({
        type: 'object',
        fields: [
          defineField({ name: 'size', type: 'string', options: { list: [...PRINT_SIZES] }, validation: Rule => Rule.required() }),
          defineField({ name: 'frame', type: 'string', options: { list: [...FRAME_STYLES] }, validation: Rule => Rule.required() }),
          defineField({ name: 'mount', type: 'boolean', description: 'Framed with a white mount (framed variants only)' }),
          defineField({ name: 'price', type: 'number', description: 'Price in pence (e.g. 4500 = £45.00)', validation: Rule => Rule.required().min(1) }),
          defineField({ name: 'stripePriceId', type: 'string', validation: Rule => Rule.required() }),
        ],
        preview: {
          select: { title: 'size', subtitle: 'frame', mount: 'mount', price: 'price' },
          prepare({ title, subtitle, mount, price }) {
            return { title: `${title} · ${subtitle}${mount ? ' · Mount' : ''}`, subtitle: `£${(price / 100).toFixed(2)}` }
          },
        },
      })],
    }),
    defineField({
      name: 'maxSize',
      title: 'Largest print size',
      type: 'string',
      options: { list: [...PRINT_SIZES] },
      description:
        'Leave blank to offer every size. Set it when the print master is too small for the bigger sizes: larger sizes disappear from the shop straight away. For full quality the master\'s long side should be at least — A4: 3,510 px · A3: 4,960 px · A2: 7,015 px · A1: 9,930 px. Square — 20 cm: 2,400 px · 30 cm: 3,600 px · 40 cm: 4,800 px · 50 cm: 6,000 px. 3:2 — 20×30: 3,600 px · 30×45: 5,400 px · 40×60: 7,200 px · 50×75: 9,000 px. 4:5 — 20×25: 2,950 px · 40×50: 5,910 px · 60×75: 8,860 px. 3:4 — 30×40: 4,720 px · 45×60: 7,090 px · 60×80: 9,450 px. A size from another family works by how large it is (A2 allows up to 40×60, 40×50 or 45×60).',
    }),
    defineField({
      name: 'cropPosition',
      title: 'Print crop position',
      type: 'number',
      description:
        'Where the crop falls when the photo is a different shape from the paper. Leave centred unless the crop cuts into the subject.',
      validation: Rule => Rule.min(0).max(100),
      components: { input: CropPositionInput },
    }),
    // Written by `npm run apply-crops`, never by hand: the crop that the print file and the
    // shop preview actually use, and the master it was cut from.
    defineField({
      name: 'printCrop',
      type: 'object',
      hidden: true,
      readOnly: true,
      fields: [
        defineField({ name: 'position', type: 'number' }),
        defineField({ name: 'source', type: 'string', description: 'Asset id of the print master this was cut from' }),
        defineField({
          name: 'rect',
          type: 'object',
          fields: ['left', 'top', 'width', 'height'].map(name => defineField({ name, type: 'number' })),
        }),
        defineField({ name: 'file', type: 'file' }),
      ],
    }),
    defineField({
      name: 'mockupImages',
      title: 'Room Mockup Images',
      type: 'array',
      of: [defineArrayMember({ type: 'image', options: { hotspot: true } })],
      description: 'Optional lifestyle photos showing the print in a room',
    }),
    defineField({
      name: 'printFile',
      title: 'Print master (high-res)',
      type: 'file',
      description: 'Full-resolution master used for printing, as a JPG or PNG (not TIFF — the print lab cannot use it). Separate from the web image. Required for automated fulfilment.',
      options: { accept: 'image/jpeg,image/png' },
      validation: rule =>
        rule.custom((value: { asset?: { _ref?: string } } | undefined) => {
          // A file asset's id ends with its extension: "file-<hash>-tif".
          const ext = value?.asset?._ref?.split('-').pop()?.toLowerCase()
          if (!ext || ['jpg', 'jpeg', 'png'].includes(ext)) return true
          return `This is a .${ext} file. Prodigi only prints JPG or PNG, so orders outside North America will fall back to manual fulfilment until it is replaced.`
        }).warning(),
    }),
  ],
  preview: {
    select: { title: 'title', subtitle: 'location', media: 'image' },
  },
})
