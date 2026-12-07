import { describe, expect, it } from 'vitest'
import corpus from './webp-bible.json'
import { scriptureSources } from './sources'

describe('imported WEBP chapter corpus', () => {
  it('contains the complete Protestant edition structure', () => {
    expect(corpus.books).toHaveLength(66)
    expect(corpus.books.reduce((count, book) => count + book.chapters.length, 0)).toBe(1189)
    expect(corpus.edition).toBe('World English Bible, Protestant edition (WEBP)')
  })

  it('matches each curated passage to the imported edition text', () => {
    const verses = corpus.books.flatMap((book) => book.chapters.flatMap((chapter) => chapter.verses.map((verse) => ({ book, chapter, verse }))))
    for (const source of scriptureSources) {
      const imported = verses.find(({ book, chapter, verse }) => book.name === source.book && chapter.number === source.chapter && verse.number === String(source.verse))
      expect(imported?.verse.text.includes(source.text), source.id).toBe(true)
    }
  })

  it('keeps omitted verse labels and source notes without invented text', () => {
    const luke = corpus.books.find((book) => book.id === 'LUK')
    const omitted = luke?.chapters.find((chapter) => chapter.number === 17)?.verses.find((verse) => verse.number === '36')
    expect(omitted).toMatchObject({ status: 'omitted', text: '' })
    expect(omitted?.notes?.[0]).toContain('Some Greek manuscripts add:')
  })
})
