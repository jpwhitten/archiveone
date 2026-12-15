import { sanityLoader } from '@/lib/sanity/image-loader'

const base = 'https://cdn.sanity.io/images/p/d/abc-1400x1000.jpg'

describe('sanityLoader', () => {
  it('sets the width and quality the browser asked for', () => {
    const url = new URL(sanityLoader({ src: `${base}?w=1400&q=90&auto=format`, width: 640, quality: 75 }))
    expect(url.searchParams.get('w')).toBe('640')
    expect(url.searchParams.get('q')).toBe('75')
    expect(url.searchParams.get('auto')).toBe('format')
  })

  it('keeps the quality in the URL when none is given', () => {
    const url = new URL(sanityLoader({ src: `${base}?w=1400&q=90`, width: 640 }))
    expect(url.searchParams.get('q')).toBe('90')
  })

  it('scales a fixed height with the width, keeping a crop its shape', () => {
    const url = new URL(sanityLoader({ src: `${base}?w=1400&h=1050&fit=crop`, width: 700 }))
    expect(url.searchParams.get('w')).toBe('700')
    expect(url.searchParams.get('h')).toBe('525')
    expect(url.searchParams.get('fit')).toBe('crop')
  })

  it('never asks for more than the URL was made for', () => {
    const url = new URL(sanityLoader({ src: `${base}?w=120&h=120&fit=crop`, width: 256 }))
    expect(url.searchParams.get('w')).toBe('120')
    expect(url.searchParams.get('h')).toBe('120')
  })

  it('leaves an explicit format alone', () => {
    const url = new URL(sanityLoader({ src: `${base}?w=400&fm=jpg`, width: 400 }))
    expect(url.searchParams.has('auto')).toBe(false)
  })

  it('passes through anything not on the Sanity CDN', () => {
    expect(sanityLoader({ src: '/rooms/study.webp', width: 640 })).toBe('/rooms/study.webp')
  })
})
