import { readerEditions, type Citation } from './research'
import { normalizeStudyQuery } from './studySearch'

export type StudyLink = { title: string; href: string }
export type StudyEvidence = { source: StudyLink; excerpt: string; kind: 'Bible edition' | 'Early church history' | 'Reviewed study topic' | 'Scripture source' | 'Original text' | 'Lexicon' | 'Cross-reference' }

export type StudyEvidenceRequest = { query: string; hasPassages: boolean; earlierReferences: Citation[]; earlierSources?: StudyLink[] }
export type StudyEvidenceResponse = { evidence: StudyEvidence[]; exactScope: boolean; incomplete?: boolean }

export function isStudyLink(value: unknown): value is StudyLink {
  if (!value || typeof value !== 'object') return false
  const { title, href } = value as Partial<StudyLink>
  if (typeof title !== 'string' || !title.trim() || title.length > 200 || typeof href !== 'string' ||
      href.length > 350 || !href.startsWith('/') || href.startsWith('//') || /[\\<>"\r\n]/.test(href)) return false
  try {
    const url = new URL(href, 'https://study.invalid')
    if (url.origin !== 'https://study.invalid') return false
    const params = [...url.searchParams.keys()]
    if (url.pathname === '/history') return !params.length && /^#[\w-]+$/.test(url.hash)
    if (/^\/(?:sources|topics)(?:\/[a-z0-9-]+)?$/.test(url.pathname) && url.pathname !== '/sources/originals') return !params.length && !url.hash
    if (url.pathname === '/lexicon') return params.length === 1 && /^[HG]\d+$/.test(url.searchParams.get('q') ?? '') && !url.hash
    if (url.pathname === '/reader' || url.pathname === '/sources/originals') {
      const edition = url.pathname === '/reader' ? 'translation' : 'edition'
      return !url.hash && params.length === 4 && [edition, 'book', 'chapter', 'verse'].every(key => url.searchParams.has(key)) &&
        /^[a-z0-9-]+$/.test(url.searchParams.get(edition) ?? '') && /^\d+$/.test(url.searchParams.get('chapter') ?? '') &&
        /^[\da-z-]+$/i.test(url.searchParams.get('verse') ?? '')
    }
  } catch { /* Only same-site, valid source links are rendered. */ }
  return false
}

export const isNonStudyQuestion = (query: string) => /\b(privacy policy|terms of use|paypal|donat(?:e|ions?) (?:to|for) (?:this|the) site|payment methods?|site admin|hosting policy|cookie policy)\b/i.test(query)

export const studyEditionMatches = (query: string) => {
  const words = (value: string) => ' ' + normalizeStudyQuery(value) + ' '
  const normalized = words(query)
  return readerEditions.filter(entry => normalized.includes(words(entry.abbreviation)) || normalized.includes(words(entry.edition.split(' (')[0])))
}

export const requiresStudyScope = (query: string) => isNonStudyQuestion(query) || studyEditionMatches(query).length > 0 ||
  /\b(geneva|ignatius|tertullian|nicaea|constantinople|church history|church fathers|greek|hebrew|aramaic|lexicon|strong|cross[- ]references?)\b|\b[hg]\s*\d+\b/i.test(query)

export const referencesEarlierStudy = (query: string) =>
  /^(?:and (?:why|how|what)|how so|why[?!.]*$)/i.test(query.trim()) ||
  /^(?:and )?(?:where|which|when|how|what|why|does|did|can)\b.*\b(?:that|this|it|those|these|there|the same)\b/i.test(query)
