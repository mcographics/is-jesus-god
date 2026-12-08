/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import readerEditions from '../data/reader-editions.json'
import type { BibleDataset } from './research'
import { normalizeQuery } from './search'
import { queryVerseIndex } from './verseIndex'

it.each(readerEditions)('indexes actual verse text from $abbreviation', ({ translationId }) => {
  const file = translationId === 'webp' || translationId === 'asv'
    ? `src/data/${translationId}-bible.json`
    : `src/data/editions/${translationId}.json`
  const bible: BibleDataset = JSON.parse(readFileSync(file, 'utf8'))
  expect(bible.translationId).toBe(translationId)
  const book = bible.books.find(entry => entry.name === 'Genesis') ?? bible.books[0]
  const chapter = book.chapters[0]
  const verse = chapter.verses.find(entry => entry.status !== 'omitted' && normalizeQuery(entry.text).split(' ').length >= 6)
  expect(verse).toBeDefined()
  const sample = normalizeQuery(verse!.text).replace(/[:-]+/g, ' ').split(/\s+/).slice(0, 13).join(' ')
  const hits = queryVerseIndex(bible, `"${sample}"`, 20)
  expect(hits).toContainEqual({ book: book.name, chapter: chapter.number, verse: verse!.number })
})
