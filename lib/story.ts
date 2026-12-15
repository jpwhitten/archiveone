// A photo's story is plain text typed into Studio. These turn it into what the site shows.

/** Paragraphs, split wherever the writer left a blank line. */
export function storyParagraphs(text?: string | null): string[] {
  return (text ?? '')
    .split(/\n\s*\n/)
    .map(p => p.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
}

/**
 * The opening of a story, short enough for a search result or link preview. Ends at a
 * sentence when one finishes in the second half of the space, otherwise at a word with "…".
 */
export function storyExcerpt(text?: string | null, max = 155): string {
  const flat = storyParagraphs(text).join(' ')
  if (flat.length <= max) return flat
  const cut = flat.slice(0, max + 1)
  const sentence = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '))
  if (sentence >= max / 2) return cut.slice(0, sentence + 1)
  const word = cut.lastIndexOf(' ')
  return `${cut.slice(0, word > 0 ? word : max - 1).replace(/[\s,;:.–—-]+$/, '')}…`
}
