import editionCatalog from '../data/reader-editions.json'
import webpUrl from '../data/webp-bible.json?url'
import asvUrl from '../data/asv-bible.json?url'
import { scriptureSources } from '../data/sources'
import { answerQuestion, normalizeQuery } from './search'

export type BibleVerse = { number: string; text: string; status?: 'omitted'; notes?: string[]; headings?: string[] }
export type BibleChapter = { number: number; verses: BibleVerse[] }
export type BibleBook = { id: string; name: string; chapters: BibleChapter[] }
export type BibleDataset = { translationId: string; edition: string; version: string; sourcePage: string; language?: string; license?: string; books: BibleBook[] }
export type Edition = string
export const readerEditions = editionCatalog
const editionAssets = import.meta.glob<string>('../data/editions/*.json', { eager: true, query: '?url', import: 'default' })
export const defaultReaderEdition = 'kjv'
export function readerEdition(value: string | null) {
  return value && readerEditions.some(item => item.translationId === value) ? value : defaultReaderEdition
}
export type Citation = { book: string; chapter: number; verse: string }
const cache = new Map<Edition, Promise<BibleDataset>>()

export function loadBible(edition: Edition = 'webp') {
  const cached = cache.get(edition)
  if (cached) return cached
  const url = edition === 'webp' ? webpUrl : edition === 'asv' ? asvUrl : editionAssets[`../data/editions/${edition}.json`]
  if (!url) return Promise.reject(new Error(`Edition "${edition}" is unavailable.`))
  const request = fetch(url).then(async response => {
    if (!response.ok) throw new Error(`Edition download failed (HTTP ${response.status}).`)
    let data: BibleDataset
    try { data = await response.json() as BibleDataset } catch { throw new Error('The edition file is not valid JSON.') }
    if (data?.translationId !== edition || typeof data.edition !== 'string' || typeof data.sourcePage !== 'string' ||
      !Array.isArray(data.books) || !data.books.length || data.books.some(book =>
        !book || typeof book.name !== 'string' || typeof book.id !== 'string' ||
        !Array.isArray(book.chapters) || !book.chapters.length || book.chapters.some(chapter =>
          !chapter || !Number.isInteger(chapter.number) || !Array.isArray(chapter.verses) || !chapter.verses.length ||
          chapter.verses.some((verse: BibleVerse) => !verse || typeof verse.number !== 'string' || typeof verse.text !== 'string' || (!verse.text && verse.status !== 'omitted'))))) {
      throw new Error('The edition file has missing or malformed Scripture records.')
    }
    return data
  }).catch(error => { cache.delete(edition); throw error })
  cache.set(edition, request)
  return request
}

export function chapterFor(bible: BibleDataset, citation: Citation) {
  return bible.books.find(book => book.name === citation.book)?.chapters.find(chapter => chapter.number === citation.chapter)
}

export function quoteFor(bible: BibleDataset, citation: Citation) {
  const verse = chapterFor(bible, citation)?.verses.find(item => item.number === citation.verse)
  return verse?.status !== 'omitted' && verse?.text ? verse.text : undefined
}

export function sourceFor(citation: Citation) {
  return scriptureSources.find(source => source.book === citation.book && source.chapter === citation.chapter && String(source.verse) === citation.verse)
}

export function labelFor(citation: Citation) {
  return `${citation.book} ${citation.chapter}:${citation.verse}`
}

export function passageHref(citation: Citation, from: string) {
  return `/reader?${new URLSearchParams({ book: citation.book, chapter: String(citation.chapter), verse: citation.verse, from })}`
}

type Section = { heading: string; text?: string; citations: Citation[]; attribution?: { label: string; url: string } }
const concepts = [
  { terms: /\b(who is jesus|identity of jesus|jesus christ|messiah|son of god)\b/, heading: 'Jesus’ identity and mission', text: 'John presents Jesus as the Word who became flesh. Matthew connects his name to his mission to save his people from their sins.', refs: [['John', 1, '1'], ['John', 1, '14'], ['Matthew', 1, '21'], ['John', 20, '31']] as const },
  { terms: /\b(pray\w*|lords prayer)\b/, heading: 'How Jesus teaches his disciples to pray', text: 'Jesus teaches his disciples to pray to the Father. The prayer includes requests for daily provision, forgiveness, and deliverance.', refs: [['Matthew', 6, '9'], ['Matthew', 6, '11'], ['Matthew', 6, '12'], ['Matthew', 6, '13']] as const },
  { terms: /\b(forgive\w*|forgiveness)\b/, heading: 'Forgiveness in Jesus’ teaching', text: 'Jesus connects asking God for forgiveness with forgiving others. In Matthew 18, he answers Peter’s question about forgiving a brother or sister repeatedly.', refs: [['Matthew', 6, '12'], ['Matthew', 6, '14'], ['Matthew', 18, '21'], ['Matthew', 18, '22']] as const },
]
const stop = new Set('what why how who when where does did says say tell about with that this from have verse verses bible scripture please explain meaning mean jesus god christ'.split(' '))

export function findPassageReferences(bible: BibleDataset, question: string): Citation[] {
  const normalized = normalizeQuery(question)
  const explicit: Citation[] = []
  for (const book of bible.books) {
    const name = normalizeQuery(book.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    for (const match of normalized.matchAll(new RegExp(`\\b${name}\\s+(\\d+):(\\d+)(?:\\s*-\\s*(\\d+))?\\b`, 'g'))) {
      for (let verse = Number(match[2]); verse <= Math.min(Number(match[3] ?? match[2]), Number(match[2]) + 11); verse++) {
        explicit.push({ book: book.name, chapter: Number(match[1]), verse: String(verse) })
      }
    }
  }
  return explicit
}

export function synthesize(bible: BibleDataset, question: string, previous = ''): Section[] {
  const normalized = normalizeQuery(question)
  const explicit = findPassageReferences(bible, question)
  const verified = (citations: Citation[]) => citations.filter(citation => quoteFor(bible, citation))
  if (explicit.length) return [{ heading: 'The requested passage', citations: verified(explicit), text: verified(explicit).length ? undefined : 'The requested verse text is unavailable in this edition.' }]
  const followUp = /^(and\b|what about\b|why\b|how so\b|can you explain\b)/.test(normalized)
  if (/\b(qur\s?an|hadith|islam|manuscript dating|archaeology)\b/.test(normalized)) {
    return [{ heading: 'Evidence limits', text: 'The available Scripture editions can support biblical study. This collection lacks the external primary sources needed to assess that comparison or historical claim.', citations: [] }]
  }
  if (followUp && /\b(that|it|this passage)\b/.test(normalized)) {
    const earlier = verified(findPassageReferences(bible, previous))
    if (earlier.length) return [{ heading: 'Passage from your previous question', text: 'Open the reference to read the surrounding verses and related passages.', citations: earlier }]
  }
  const reviewed = answerQuestion(question)
  if (reviewed.answer) {
    return [{ heading: reviewed.answer.title, text: reviewed.answer.sourceReading, citations: verified(reviewed.sources.map(source => ({ book: source.book, chapter: source.chapter, verse: String(source.verse) }))) },
      { heading: 'Historical Christian interpretation', text: reviewed.answer.traditionReading, citations: [], attribution: { label: reviewed.answer.traditionSourceLabel, url: reviewed.answer.traditionSourceUrl } },
      { heading: 'Christian interpretation', text: reviewed.answer.christianAnalysis, citations: [] }]
  }
  const directConcepts = concepts.filter(concept => concept.terms.test(normalized))
  const matched = directConcepts.length || !followUp ? directConcepts : concepts.filter(concept => concept.terms.test(normalizeQuery(previous)))
  if (matched.length) return matched.map(concept => ({
    heading: concept.heading, text: concept.text,
    citations: verified(concept.refs.map(([book, chapter, verse]) => ({ book, chapter, verse }))),
  }))
  const keywords = (value: string) => value.split(' ').filter(word => word.length > 3 && !stop.has(word))
  const currentTerms = keywords(normalized)
  const terms = [...new Set(currentTerms.length || !followUp ? currentTerms : keywords(normalizeQuery(previous)))]
  if (!terms.length) return []
  const ranked: { citation: Citation; score: number }[] = []
  for (const book of bible.books) for (const chapter of book.chapters) for (const verse of chapter.verses) {
    if (!verse.text || verse.status === 'omitted') continue
    const words = new Set(normalizeQuery(verse.text).split(' '))
    const score = terms.filter(term => words.has(term)).length
    if (score >= Math.min(2, terms.length)) ranked.push({ citation: { book: book.name, chapter: chapter.number, verse: verse.number }, score })
  }
  ranked.sort((a, b) => b.score - a.score)
  return ranked.length ? [{ heading: 'Relevant Scripture', text: 'These passages match terms in your question. Read their context before drawing a conclusion.', citations: ranked.slice(0, 4).map(entry => entry.citation) }] : []
}

