import { defineType, defineField, defineArrayMember } from 'sanity'
import { orderRankField, orderRankOrdering } from '@sanity/orderable-document-list'
import { FRAME_STYLES, PRINT_SIZES } from '../../lib/print-options'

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
    defineField({ name: 'description', type: 'text', rows: 3 }),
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
