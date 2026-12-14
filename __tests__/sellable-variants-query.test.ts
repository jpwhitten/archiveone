jest.mock('../lib/sanity/client', () => ({ sanityClient: { fetch: jest.fn() } }))
jest.mock('next-sanity', () => ({ groq: (strings: TemplateStringsArray, ...values: unknown[]) => String.raw(strings, ...values) }))

import { sanityClient } from '@/lib/sanity/client'
import { getPhotoBySlug, getShopPhotos, withSellableVariants } from '@/lib/sanity/queries'

const fetchMock = sanityClient.fetch as jest.Mock
const variants = [
  { _key: 'a', size: 'A4', frame: 'Unframed', price: 3500, stripePriceId: 'p1' },
  { _key: 'b', size: 'A3', frame: 'Unframed', price: 5500, stripePriceId: 'p2' },
  { _key: 'c', size: 'A2', frame: 'Unframed', price: 8000, stripePriceId: 'p3' },
]

describe('photo queries and the largest print size', () => {
  it('asks Sanity for the limit', async () => {
    fetchMock.mockResolvedValue([])
    await getShopPhotos()
    expect(fetchMock.mock.calls[0][0]).toContain('maxSize')
  })

  it('drops larger variants from lists and single photos', async () => {
    fetchMock.mockResolvedValue([{ _id: '1', variants, maxSize: 'A3' }, { _id: '2', variants }])
    const [capped, open] = await getShopPhotos()
    expect(capped.variants?.map(v => v.size)).toEqual(['A4', 'A3'])
    expect(open.variants).toHaveLength(3)

    fetchMock.mockResolvedValue({ _id: '1', variants, maxSize: 'A4' })
    expect((await getPhotoBySlug('x'))?.variants?.map(v => v.size)).toEqual(['A4'])
    fetchMock.mockResolvedValue(null)
    expect(await getPhotoBySlug('missing')).toBeNull()
  })

  it('leaves a photo with no limit untouched', () => {
    const photo = { variants: variants as never }
    expect(withSellableVariants(photo)).toBe(photo)
  })
})
