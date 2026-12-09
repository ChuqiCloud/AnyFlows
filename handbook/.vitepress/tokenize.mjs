const words = new Intl.Segmenter('zh-CN', { granularity: 'word' })

export function tokenize(text) {
  const terms = []
  for (const part of words.segment(text)) {
    if (part.isWordLike) terms.push(part.segment)
  }
  return terms
}
