/// <reference types="node" />
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import editions from './reader-editions.json'
import audit from '../../reports/translation-inventory.audit.json'

const hash = (filename: string) => createHash('sha256').update(readFileSync(filename)).digest('hex')

describe('translation inventory', () => {
  it.skipIf(!existsSync('Data/translations'))('accounts for every supplied file and confirms original hashes', () => {
    const files = readdirSync('Data/translations', { recursive: true, withFileTypes: true })
      .filter(entry => entry.isFile())
      .map(entry => `${entry.parentPath.replaceAll('\\', '/').replace(/^Data\/translations\/?/, '')}/${entry.name}`.replace(/^\//, ''))
    expect(files.sort()).toEqual(audit.files.map(item => item.file).sort())
    for (const item of audit.files) {
      expect(hash(`Data/translations/${item.file}`)).toBe(item.sha256)
      expect(item.status).toBeTruthy()
      if (item.readerEdition) expect(editions.some(edition => edition.translationId === item.readerEdition)).toBe(true)
    }
  })
  it('has one asset per registered edition with matching audit coverage and source hashes', () => {
    expect(new Set(editions.map(edition => edition.translationId)).size).toBe(editions.length)
    for (const entry of audit.registered) {
      const id = entry.translationId
      const filename = id === 'webp' || id === 'asv' ? `src/data/${id}-bible.json` : `src/data/editions/${id}.json`
      const bible = JSON.parse(readFileSync(filename, 'utf-8'))
      expect(bible.translationId).toBe(id)
      expect(bible.books.map((book: { name: string }) => book.name)).toEqual(entry.books)
      const chapters: { verses: unknown[] }[] = bible.books.flatMap((book: { chapters: unknown[] }) => book.chapters)
      expect(chapters.length).toBe(entry.chapters)
      expect(chapters.reduce((count, chapter) => count + chapter.verses.length, 0)).toBe(entry.verses)
      if ('sourceFile' in entry && entry.sourceFile && existsSync(entry.sourceFile)) expect(hash(entry.sourceFile)).toBe(entry.sourceSha256)
    }
  })
})
