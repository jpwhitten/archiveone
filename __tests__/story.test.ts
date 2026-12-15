import { storyExcerpt, storyParagraphs } from '@/lib/story'

describe('storyParagraphs', () => {
  it('splits on blank lines and tidies spacing', () => {
    expect(storyParagraphs('First  line\nsame paragraph.\n\n  Second paragraph. \n\n\n')).toEqual([
      'First line same paragraph.',
      'Second paragraph.',
    ])
  })

  it('gives nothing for an empty story', () => {
    expect(storyParagraphs(undefined)).toEqual([])
    expect(storyParagraphs(null)).toEqual([])
    expect(storyParagraphs(' \n\n ')).toEqual([])
  })
})

describe('storyExcerpt', () => {
  it('keeps a short story whole', () => {
    expect(storyExcerpt('Dawn at the harbour.\n\nNobody else about.')).toBe('Dawn at the harbour. Nobody else about.')
  })

  it('ends at a sentence when one finishes late enough', () => {
    const story = `${'A long first sentence that sets the scene on the cliffs above the bay at dawn in winter'}. ${'word '.repeat(40)}`
    expect(storyExcerpt(story)).toBe('A long first sentence that sets the scene on the cliffs above the bay at dawn in winter.')
  })

  it('otherwise ends at a word, with an ellipsis', () => {
    const out = storyExcerpt('word '.repeat(60))
    expect(out.length).toBeLessThanOrEqual(156)
    expect(out.endsWith('word…')).toBe(true)
  })

  it('copes with one very long word', () => {
    expect(storyExcerpt('x'.repeat(400)).length).toBeLessThanOrEqual(156)
  })

  it('is empty when there is no story', () => {
    expect(storyExcerpt(undefined)).toBe('')
  })
})
