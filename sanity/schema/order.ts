import { defineType, defineField, defineArrayMember } from 'sanity'

export const order = defineType({
  name: 'order',
  title: 'Order',
  type: 'document',
  readOnly: true,
  fields: [
    defineField({ name: 'sessionId', type: 'string' }),
    defineField({ name: 'createdAt', type: 'datetime' }),
    defineField({ name: 'region', type: 'string' }),
    defineField({ name: 'customerName', type: 'string' }),
    defineField({ name: 'customerEmail', type: 'string' }),
    defineField({ name: 'shippingAddress', type: 'text' }),
    defineField({
      name: 'items',
      type: 'array',
      of: [defineArrayMember({
        type: 'object',
        fields: [
          defineField({ name: 'photoTitle', type: 'string' }),
          defineField({ name: 'size', type: 'string' }),
          defineField({ name: 'frame', type: 'string' }),
          defineField({ name: 'mount', type: 'boolean' }),
          defineField({ name: 'qty', type: 'number' }),
        ],
      })],
    }),
    defineField({ name: 'total', type: 'number', description: 'Pence' }),
    defineField({ name: 'fulfilment', type: 'string', options: { list: ['artelo', 'prodigi', 'manual'] } }),
    defineField({ name: 'arteloOrderId', type: 'string' }),
    defineField({ name: 'prodigiOrderId', type: 'string' }),
    defineField({ name: 'status', type: 'string', options: { list: ['processing', 'submitted', 'manual', 'failed', 'shipped', 'cancelled'] } }),
    // Progress of the Stripe webhook, so a repeated delivery never repeats a step.
    defineField({ name: 'claimedAt', type: 'datetime', hidden: true }),
    defineField({ name: 'editionsCounted', type: 'boolean', hidden: true }),
    defineField({ name: 'customerEmailed', type: 'boolean', hidden: true }),
    defineField({ name: 'dispatched', type: 'boolean', hidden: true }),
    defineField({
      name: 'shipments',
      description: 'Filled in automatically when Prodigi ships a parcel.',
      type: 'array',
      of: [defineArrayMember({
        type: 'object',
        fields: [
          defineField({ name: 'carrier', type: 'string' }),
          defineField({ name: 'service', type: 'string' }),
          defineField({ name: 'trackingNumber', type: 'string' }),
          defineField({ name: 'trackingUrl', type: 'url' }),
          defineField({ name: 'dispatchedAt', type: 'datetime' }),
          defineField({ name: 'contents', description: 'What is in the parcel.', type: 'array', of: [defineArrayMember({ type: 'string' })] }),
          defineField({ name: 'customerNotified', title: 'Tracking email sent', type: 'boolean' }),
        ],
        preview: {
          select: { title: 'trackingNumber', carrier: 'carrier', notified: 'customerNotified' },
          prepare({ title, carrier, notified }: { title?: string; carrier?: string; notified?: boolean }) {
            return {
              title: title || 'No tracking number',
              subtitle: [carrier, notified ? 'customer emailed' : 'customer not emailed'].filter(Boolean).join(' · '),
            }
          },
        },
      })],
    }),
  ],
  orderings: [{ name: 'newest', title: 'Newest', by: [{ field: 'createdAt', direction: 'desc' }] }],
  preview: {
    select: { title: 'customerName', subtitle: 'status', date: 'createdAt' },
    prepare({ title, subtitle }: { title?: string; subtitle?: string }) {
      return { title: title || 'Order', subtitle }
    },
  },
})
