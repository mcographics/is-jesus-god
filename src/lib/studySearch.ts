import type { Citation } from './research'
import type { StudyLexiconEntry } from './study'

export type StudyScope = 'all' | 'bhsa' | 'n1904' | 'strongs' | 'crossrefs'
export type StudySource = Exclude<StudyScope, 'all'>
export type StudyHit = {
  title: string
  text?: string
  description?: string
  language?: 'he' | 'grc'
  href: string
}
export type StudyGroup = { source: StudySource; label: string; hits: StudyHit[] }
export type StudyReport = { id: number; group: StudyGroup; unavailable?: boolean; done?: boolean }

export function normalizeStudyQuery(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ς/g, 'σ')
    .replace(/[’']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

export function strongNumber(query: string) {
  const number = /^(?:strong['’]?s?(?:\s+number)?\s+)?([hg])\s*0*(\d{1,5})$/i.exec(query.trim())
  return number ? number[1].toUpperCase() + Number(number[2]) : undefined
}

export function passageQueries(query: string, names: string[]): Citation[] {
  const aliases = [...names].sort((a, b) => b.length - a.length)
    .map(name => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  if (!aliases.length) return []
  const pattern = new RegExp('(?<![\\p{L}\\p{N}])(' + aliases.join('|') + ')\\s+(\\d+):(\\d+)(?:\\s*[-–]\\s*(\\d+))?(?![\\p{L}\\p{N}])', 'giu')
  const matches = new Map<string, Citation>()
  for (const [, book, chapter, start, end] of query.matchAll(pattern)) {
    const canonicalBook = names.find(name => name.toLowerCase() === book.toLowerCase())!
    for (let n = Number(start); n <= Math.min(Number(end ?? start), Number(start) + 11); n++) {
      const hit = { book: canonicalBook, chapter: Number(chapter), verse: String(n) }
      matches.set(`${canonicalBook} ${chapter}:${n}`, hit)
    }
  }
  return [...matches.values()].slice(0, 12)
}

type DictionaryIndex = { id: Map<string, StudyLexiconEntry>; rows: { entry: StudyLexiconEntry; lemma: string; transliteration: string; definition: string }[] }
export function indexDictionary(entries: StudyLexiconEntry[]): DictionaryIndex {
  return {
    id: new Map(entries.map(entry => [entry.strongNumber, entry])),
    rows: entries.map(entry => ({
      entry,
      lemma: normalizeStudyQuery(entry.lemma ?? ''),
      transliteration: normalizeStudyQuery(entry.transliteration ?? ''),
      definition: ' ' + normalizeStudyQuery([entry.definition, entry.derivation].filter(Boolean).join(' ')) + ' ',
    })),
  }
}
export function searchDictionary(index: DictionaryIndex, query: string, limit = 24) {
  const number = strongNumber(query)
  if (number) {
    const entry = index.id.get(number)
    return entry ? [entry] : []
  }
  const needle = normalizeStudyQuery(query)
  if (!needle) return []
  return index.rows.flatMap(({ entry, lemma, transliteration, definition }, ordinal) => {
    const score = (lemma === needle || transliteration === needle) ? 3
      : needle.length > 1 && (lemma.startsWith(needle) || transliteration.startsWith(needle)) ? 2
      : definition.includes(' ' + needle + ' ') ? 1 : 0
    return score ? [{ entry, score, ordinal }] : []
  }).sort((a, b) => b.score - a.score || a.ordinal - b.ordinal).slice(0, limit).map(row => row.entry)
}

export type NativeCorpus = Record<string, Record<string, Record<string, [text: string, language: string]>>>
type NativeRecord = { citation: Citation; text: string; language: string; searchable: string }
type NativeIndex = { records: NativeRecord[]; tokens: Map<string, number[]> }
export function indexNative(corpus: NativeCorpus): NativeIndex {
  const records: NativeRecord[] = []
  const tokens = new Map<string, number[]>()
  for (const [book, chapters] of Object.entries(corpus)) for (const [chapter, verses] of Object.entries(chapters)) {
    for (const [verse, [text, language]] of Object.entries(verses)) {
      const normalized = normalizeStudyQuery(text)
      const id = records.length
      records.push({ citation: { book, chapter: Number(chapter), verse }, text, language, searchable: ' ' + normalized + ' ' })
      for (const token of new Set(normalized.split(' '))) {
        const hits = tokens.get(token)
        if (hits) hits.push(id)
        else tokens.set(token, [id])
      }
    }
  }
  return { records, tokens }
}
export function searchNative(index: NativeIndex, query: string, limit = 20) {
  const needle = normalizeStudyQuery(query)
  if (!needle) return []
  return (index.tokens.get(needle.split(' ')[0]) ?? [])
    .flatMap(id => index.records[id]?.searchable.includes(' ' + needle + ' ') ? [index.records[id]] : []).slice(0, limit)
}

const osis = 'Gen Exod Lev Num Deut Josh Judg Ruth 1Sam 2Sam 1Kgs 2Kgs 1Chr 2Chr Ezra Neh Esth Job Ps Prov Eccl Song Isa Jer Lam Ezek Dan Hos Joel Amos Obad Jonah Mic Nah Hab Zeph Hag Zech Mal Matt Mark Luke John Acts Rom 1Cor 2Cor Gal Eph Phil Col 1Thess 2Thess 1Tim 2Tim Titus Phlm Heb Jas 1Pet 2Pet 1John 2John 3John Jude Rev'.split(' ')
const usfm = 'GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV'.split(' ')

export function osisBook(bookId: string) { return osis[usfm.indexOf(bookId)] }
export function usfmBook(bookId: string) { return usfm[osis.indexOf(bookId)] }
type Related = { target: string; votes: number }
export function indexCrossReferences(data: string) {
  const map = new Map<string, Related[]>()
  for (const row of data.split('\n')) {
    const [source, target, votes] = row.trim().split('\t')
    if (!source || !target || !votes || !Number.isFinite(Number(votes))) continue
    const existing = map.get(source)
    const entry = { target, votes: Number(votes) }
    if (existing) existing.push(entry)
    else map.set(source, [entry])
  }
  for (const list of map.values()) list.sort((a, b) => b.votes - a.votes)
  return map
}
