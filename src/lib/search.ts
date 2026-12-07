import { reviewedAnswers, type ReviewedAnswer } from '../data/answers'
import { scriptureSources, type ScriptureSource } from '../data/sources'

export type SearchResult = {
  answer?: ReviewedAnswer
  sources: ScriptureSource[]
  hasReviewedAnswer: boolean
}

const bookAliases: Record<string, string> = {
  jn: 'john', joh: 'john', john: 'john',
  gal: 'galatians', ga: 'galatians', galatians: 'galatians',
  deut: 'deuteronomy', deuteronomy: 'deuteronomy', dt: 'deuteronomy',
  ex: 'exodus', exod: 'exodus', exodus: 'exodus',
  lk: 'luke', luke: 'luke', lu: 'luke',
}

const stopWords = new Set(['where', 'did', 'does', 'the', 'and', 'for', 'what', 'how', 'can', 'are', 'was', 'is', 'with', 'about', 'from', 'into', 'this', 'that', 'you', 'your', 'who', 'him', 'his', 'they', 'them', 'it', 'a', 'an', 'to', 'of', 'in', 'on', 'be', 'as', 'if', 'do', 'we', 'he', 'she'])
const broadSubjectWords = new Set(['jesus', 'christ', 'god', 'bible', 'scripture'])

export function normalizeQuery(value: string) {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[–—]/g, '-')
    .replace(/[^a-z0-9:-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function extractReference(query: string) {
  const normalized = normalizeQuery(query)
  const match = normalized.match(/\b(\d?\s*[a-z]+)\s+(\d+)\s*:\s*(\d+)(?:\s*-\s*(\d+))?\b/i)
  if (!match) return undefined
  const rawBook = match[1].replace(/\s+/g, '')
  const book = bookAliases[rawBook]
  if (!book) return undefined
  return {
    book,
    chapter: Number(match[2]),
    start: Number(match[3]),
    end: Number(match[4] ?? match[3]),
  }
}

function findReviewedAnswer(query: string) {
  const normalized = normalizeQuery(query)
  return reviewedAnswers.find((answer) => answer.prompts.some((prompt) => normalized === normalizeQuery(prompt) || normalized.includes(normalizeQuery(prompt))))
}

function relevantSources(query: string) {
  const reference = extractReference(query)
  if (reference) {
    const exactMatches = scriptureSources.filter((source) =>
      source.book.toLowerCase() === reference.book
      && source.chapter === reference.chapter
      && source.verse >= reference.start
      && source.verse <= reference.end,
    )
    if (exactMatches.length) return exactMatches
  }

  const normalized = normalizeQuery(query)
  let words = normalized.split(' ').filter((word) => word.length > 2 && !stopWords.has(word))
  if (words.length > 1) words = words.filter((word) => !broadSubjectWords.has(word))
  if (words.length === 0) words = normalized.split(' ').filter((word) => broadSubjectWords.has(word))
  const scores = scriptureSources.map((source) => {
    const haystack = normalizeQuery(`${source.location} ${source.text} ${source.keywords.join(' ')}`)
    const matchedWords = words.filter((word) => haystack.includes(word))
    const score = matchedWords.reduce((total, word) => total + (source.keywords.some((keyword) => normalizeQuery(keyword) === word) ? 3 : 1), 0)
    return { source, score, matchedCount: matchedWords.length }
  }).filter(({ score, matchedCount }) => score > 0 && (matchedCount >= 2 || words.length === 1))
  return scores.sort((a, b) => b.score - a.score || a.source.location.localeCompare(b.source.location)).slice(0, 5).map(({ source }) => source)
}

export function answerQuestion(query: string): SearchResult {
  const answer = findReviewedAnswer(query)
  if (answer) {
    const sources = answer.sourceIds.map((id) => scriptureSources.find((source) => source.id === id)).filter((source): source is ScriptureSource => Boolean(source))
    return { answer, sources, hasReviewedAnswer: true }
  }
  return { sources: relevantSources(query), hasReviewedAnswer: false }
}
