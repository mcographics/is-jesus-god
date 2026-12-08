import bhsaUrl from '../data/bhsa-verses.json?url'
import greekUrl from '../data/n1904-verses.json?url'
import strongUrl from '../data/strong-dictionaries.json?url'
import type { BibleBook, BibleChapter } from './research'
import { normalizeStudyText, type StudyLexiconEntry, type StudyPassage } from './study'

type Source = 'bhsa' | 'n1904'
type NativeVerse = [text: string, language: string]
type Corpus = Record<string, Record<string, Record<string, NativeVerse>>>
const greekBooks = 'MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV'.split(' ')
const hebrewBooks = 'GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL'.split(' ')
const contextCache = new Map<Source, Promise<Corpus>>()
let dictionaryCache: Promise<Map<string, StudyLexiconEntry[]>> | undefined

export function originalEdition(bookId: string): Source | undefined {
  return greekBooks.includes(bookId) ? 'n1904' : hebrewBooks.includes(bookId) ? 'bhsa' : undefined
}

async function fetchData<T>(url: string): Promise<T> {
  const response = await fetch(url)
  if (!response.ok) throw new Error('Study data could not load')
  return response.json()
}

export function loadReaderContext(edition: Source) {
  let request = contextCache.get(edition)
  if (!request) {
    request = fetchData<Corpus>(edition === 'bhsa' ? bhsaUrl : greekUrl).catch(error => {
      contextCache.delete(edition)
      throw error
    })
    contextCache.set(edition, request)
  }
  return request
}

function dictionaryKey(language: string, word: string) {
  return language + ':' + normalizeStudyText(word).replace(/ς/g, 'σ')
}

export function loadContextDictionary() {
  return dictionaryCache ??= fetchData<StudyLexiconEntry[]>(strongUrl).then(entries => {
    const result = new Map<string, StudyLexiconEntry[]>()
    for (const entry of entries) {
      if (!entry.lemma) continue
      const key = dictionaryKey(entry.language, entry.lemma)
      const existing = result.get(key) ?? []
      existing.push(entry)
      result.set(key, existing)
    }
    return result
  }).catch(error => {
    dictionaryCache = undefined
    throw error
  })
}

function nativeBookKey(corpus: Corpus, book: BibleBook, edition: Source) {
  if (edition === 'n1904') return book.id
  const canonical = book.name === 'Song of Solomon' || book.name === 'Song of Songs' ? ['songofsolomon', 'songofsongs', 'canticles'] : [book.name.replace(/[^a-z0-9]/gi, '').toLowerCase()]
  return Object.keys(corpus).find(key => canonical.includes(key.replace(/[^a-z0-9]/gi, '').toLowerCase())) ?? book.name
}

export function getOriginalContext(corpus: Corpus, book: BibleBook, chapter: BibleChapter, edition: Source) {
  const bookKey = nativeBookKey(corpus, book, edition)
  const verses = corpus[bookKey]?.[String(chapter.number)]
  // Do not silently line up chapters when verse numbering is visibly incompatible.
  if (!verses || (edition === 'bhsa' && (Object.keys(verses).length !== chapter.verses.length || !chapter.verses.every(verse => Object.hasOwn(verses, verse.number))))) return undefined
  return { bookKey, verses }
}

export function nativeStudyPassage(edition: Source, englishBook: string, chapter: number, verse: string, native: NativeVerse): StudyPassage {
  const [text, sourceLanguage] = native
  const language = sourceLanguage === 'Aramaic present' ? 'Hebrew / Aramaic' : edition === 'bhsa' ? 'Hebrew' : 'Greek'
  return {
    id: `${edition}:${englishBook}:${chapter}:${verse}`,
    reference: `${englishBook} ${chapter}:${verse}`,
    sourceRecordId: edition === 'bhsa' ? 'bhsa-v3' : 'n1904-v1.0.0',
    edition: edition === 'bhsa' ? 'BHSA v3' : 'Nestle 1904',
    language, direction: edition === 'bhsa' ? 'rtl' : 'ltr',
    exactText: text,
    tokens: text.split(/\s+/).filter(Boolean).map((form, index) => ({
      id: `original-${index}`, sourceNodeId: 0, form, normalizedSearch: normalizeStudyText(form), lemmaSearch: '', morphology: {},
    })),
  }
}

export function contextDictionaryMatches(passage: StudyPassage, form: string, dictionary?: Map<string, StudyLexiconEntry[]>) {
  if (passage.language === 'Hebrew / Aramaic') return []
  return dictionary?.get(dictionaryKey(passage.language, form)) ?? []
}
