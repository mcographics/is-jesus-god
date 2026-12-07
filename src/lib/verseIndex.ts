import type { BibleDataset, Citation } from './research'
import { normalizeQuery } from './search'

type Verse = { citation: Citation; searchable: string }
type Index = { verses: Verse[]; postings: Map<string, number[]> }
const indexes = new WeakMap<BibleDataset, Index>()
const filler = new Set('who what where when why how does did do says say tell about with this that from have verse verses bible scripture please explain meaning mean can could would which show passage find list is are was were has had and the for you your their him his she her they them you its our not into some all any about'.split(' '))
const ref = (book: string, chapter: number, ...verses: string[]) => verses.map(verse => ({ book, chapter, verse }))
const yahweh = {
  heading: 'Who is Yahweh?',
  text: 'In Exodus 3, the God of Abraham, Isaac, and Jacob identifies Himself to Moses. Verses 14–15 connect the “I AM” declaration with the name commonly rendered Yahweh or printed as LORD in English editions. Exodus 6:2–3 uses that name again. Compare the wording in the edition shown below.',
  citations: [...ref('Exodus', 3, '14', '15'), ...ref('Exodus', 6, '2', '3')],
}
const iAm = {
  heading: '“I AM” in Scripture',
  text: 'In Exodus 3:14, God answers Moses’ question about His name. In John 8:58, Jesus speaks about existing before Abraham. Christians often read these passages together; the quotations show what each passage says in its own context.',
  citations: [...ref('Exodus', 3, '14', '15'), ...ref('John', 8, '58', '59')],
}

export function scriptureNameStudy(query: string) {
  const normalized = normalizeQuery(query)
  if (/\b(yahweh|yhwh|jehovah|tetragrammaton)\b/.test(normalized)) return yahweh
  if (/^(?:(?:who|what) is |(?:explain|define|meaning of|what does) )?i am(?: mean)?$/.test(normalized)) return iAm
  return undefined
}

function normalizeWords(value: string) {
  return normalizeQuery(value).replace(/[:-]+/g, ' ').replace(/\s+/g, ' ').trim()
}

function getIndex(bible: BibleDataset) {
  const existing = indexes.get(bible)
  if (existing) return existing
  const postings = new Map<string, number[]>()
  const verses: Verse[] = []
  for (const book of bible.books) for (const chapter of book.chapters) for (const verse of chapter.verses) {
    if (!verse.text || verse.status === 'omitted') continue
    const normalized = normalizeWords(verse.text)
    const id = verses.length
    verses.push({ citation: { book: book.name, chapter: chapter.number, verse: verse.number }, searchable: ' ' + normalized + ' ' })
    for (const word of new Set(normalized.split(' '))) {
      const ids = postings.get(word)
      if (ids) ids.push(id)
      else postings.set(word, [id])
    }
  }
  const index = { verses, postings }
  indexes.set(bible, index)
  return index
}

export function queryVerseIndex(bible: BibleDataset, query: string, limit = 6): Citation[] {
  const trimmed = query.trim().slice(0, 500)
  const phrases = [...trimmed.matchAll(/["“]([^"”]+)["”]/g)].map(match => normalizeWords(match[1])).filter(Boolean).slice(0, 4)
  const normalized = normalizeWords(trimmed)
  const terms = [...new Set(normalized.split(' ').filter(word => word.length >= 2 && !filler.has(word)))].slice(0, 12)
  const phraseWords = [...new Set(phrases.flatMap(phrase => phrase.split(' ')))]
  if (!terms.length && !phraseWords.length) return []
  const { postings, verses } = getIndex(bible)
  const scores = new Map<number, { score: number; hits: number }>()
  const words = [...new Set([...terms, ...phraseWords])]
  for (const word of words) {
    const ids = postings.get(word) ?? []
    const importance = 1 + Math.log((verses.length + 1) / (ids.length + 1))
    for (const id of ids) {
      const rating = scores.get(id) ?? { score: 0, hits: 0 }
      rating.score += importance
      if (terms.includes(word)) rating.hits++
      scores.set(id, rating)
    }
  }
  const matches: { id: number; score: number }[] = []
  for (const [id, rating] of scores) {
    const text = verses[id]?.searchable ?? ''
    if (phrases.length && !phrases.every(phrase => text.includes(' ' + phrase + ' '))) continue
    if (!phrases.length && rating.hits < Math.min(2, terms.length)) continue
    const exact = text.includes(' ' + normalized + ' ')
    matches.push({ id, score: rating.score + (exact ? 20 : 0) })
  }
  return matches.sort((a, b) => b.score - a.score || a.id - b.id).slice(0, limit)
    .flatMap(({ id }) => verses[id] ? [verses[id].citation] : [])
}
