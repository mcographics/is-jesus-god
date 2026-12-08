import { churchHistory } from '../data/church-history'
import { scriptureSources } from '../data/sources'
import { topics } from '../data/topics'
import { labelFor, loadBible, quoteFor, readerEditions, releaseBible, type Citation } from './research'
import { findStudyHits, studySourceLabels } from './studyLookup'
import { normalizeStudyQuery, passageQueries, type StudySource } from './studySearch'
import { queryVerseIndex, scriptureNameStudy } from './verseIndex'
import { isNonStudyQuestion, isStudyLink, referencesEarlierStudy, studyEditionMatches, type StudyLink, type StudyEvidence, type StudyEvidenceRequest, type StudyEvidenceResponse } from './studyGrounding'

const words = (value: string) => ' ' + normalizeStudyQuery(value) + ' '
const numberIn = (question: string) => /\b([HG])\s*0*(\d{1,5})\b/i.exec(question)
const bibliography = /\b(source(?:s| information)?|where (?:did|does) (?:the site|this site)|edition list|editions (?:are|does)|what bible translations|which bible translations)\b/i
const specialMissing = /\bgeneva\b/i
const MAX = 5

function record(kind: StudyEvidence['kind'], title: string, href: string, excerpt: string): StudyEvidence {
  return { kind, source: { title, href }, excerpt: excerpt.slice(0, 500) }
}

function historyResults(question: string) {
  const query = words(question)
  const exact = churchHistory.filter(entry => query.includes(' ' + entry.id + ' '))
  const general = /\b(early church|church history|church fathers|ante nicene|council of|nicene creed)\b/.test(query)
  return (exact.length ? exact : general ? churchHistory : []).map(entry =>
    record('Early church history', entry.title, '/history#' + entry.id, entry.date + ': ' + entry.description))
}

function topicResults(question: string) {
  const query = words(question)
  return topics.filter(topic => {
    const name = words(topic.title).trim()
    return name.length > 8 && query.includes(' ' + name + ' ')
      || /\b(study topic|site teach|site say|site cover)\b/.test(query) &&
      ['divinity', 'monotheism', 'gospel'].some(term => query.includes(' ' + term + ' ') && words(topic.title + ' ' + topic.question).includes(' ' + term + ' '))
  }).map(topic => record('Reviewed study topic', topic.title, '/topics/' + topic.slug,
    'Site summary: ' + topic.summary + ' Source reading: ' + topic.sourceSays + ' Christian interpretation: ' + topic.christianReading))
}

function sourceResults(question: string) {
  if (!bibliography.test(question)) return []
  const needle = words(question)
  const matches = scriptureSources.filter(source => needle.includes(words(source.location)))
  if (matches.length) return matches.map(source => record('Scripture source', source.location + ' · ' + source.edition, '/sources/' + source.id,
    source.text + ' Source: ' + source.work + '; ' + source.edition + '.'))
  if (/\b(editions|translations)\b/i.test(question)) return [
    record('Scripture source', 'Sources and editions', '/sources',
      'Published Bible editions: ' + readerEditions.map(edition => edition.abbreviation + ' (' + edition.edition + ')').join('; ')),
  ]
  return []
}

async function studyLookup(source: StudySource, query: string) {
  const kind = source === 'strongs' ? 'Lexicon' : source === 'crossrefs' ? 'Cross-reference' : 'Original text'
  return (await findStudyHits(source, query, '')).slice(0, MAX).flatMap(hit => {
    if (!hit.text) return []
    const href = new URL(hit.href, 'https://study.invalid')
    href.searchParams.delete('from')
    return [record(kind, hit.title + ' · ' + studySourceLabels[source], href.pathname + href.search, hit.text)]
  })
}

async function editionEvidence(id: string, query: string, earlierReferences: Citation[], comparison: boolean) {
  const bible = await loadBible(id)
  try {
    const bookNames = bible.books.map(book => book.name)
    const alternatives: Record<string, string[]> = {
      PSA: ['Psalm', 'Psalms'], SNG: ['Song of Solomon', 'Song of Songs', 'Canticles'],
      TOB: ['Tobit', 'Tobias'], JDT: ['Judith'], WIS: ['Wisdom of Solomon', 'Wisdom'],
      SIR: ['Sirach', 'Ecclesiasticus'], '1MA': ['1 Maccabees', '1 Machabees'],
      '2MA': ['2 Maccabees', '2 Machabees'],
    }
    const aliases = new Map(bible.books.flatMap(book =>
      (alternatives[book.id] ?? []).filter(name => !bookNames.includes(name)).map(name => [name, book.name])))
    const explicit = passageQueries(query, [...bookNames, ...aliases.keys()])
      .map(ref => aliases.has(ref.book) ? { ...ref, book: aliases.get(ref.book)! } : ref)
    // Untethered chapter/verse syntax should not be reinterpreted as a keyword match.
    const hasReference = /\d+\s*:\s*\d+/.test(query)
    const selected = explicit.length || hasReference ? explicit
      : earlierReferences.length ? earlierReferences
      : scriptureNameStudy(query)?.citations ?? queryVerseIndex(bible, query, 2)
    const result = selected.flatMap(ref => {
      const quote = quoteFor(bible, ref)
      return quote ? [record('Bible edition', labelFor(ref) + ' · ' + bible.edition,
        '/reader?' + new URLSearchParams({ translation: id, book: ref.book, chapter: String(ref.chapter), verse: ref.verse }), quote)] : []
    })
    return result.slice(0, comparison ? 1 : 4)
  } finally { releaseBible(id) }
}

function dedupe(items: StudyEvidence[], compare: boolean) {
  const seen = new Set<string>()
  return items.flatMap(item => {
    if (!isStudyLink(item.source)) return []
    const id = compare ? item.source.href : item.kind + ':' + normalizeStudyQuery(item.excerpt)
    if (seen.has(id)) return []
    seen.add(id)
    return [item]
  }).slice(0, MAX)
}

async function reopenSource(link: StudyLink): Promise<StudyEvidence[]> {
  if (!isStudyLink(link)) return []
  const url = new URL(link.href, 'https://study.invalid')
  const book = url.searchParams.get('book') ?? ''
  const chapter = Number(url.searchParams.get('chapter'))
  const verse = url.searchParams.get('verse') ?? ''
  if (url.pathname === '/reader') {
    const translation = url.searchParams.get('translation') ?? ''
    if (!readerEditions.some(entry => entry.translationId === translation)) return []
    const bible = await loadBible(translation)
    try {
      const ref = { book, chapter, verse }
      const text = quoteFor(bible, ref)
      return text ? [record('Bible edition', labelFor(ref) + ' · ' + bible.edition, link.href, text)] : []
    } finally { releaseBible(translation) }
  }
  if (url.pathname === '/history') return historyResults(url.hash.slice(1))
  if (url.pathname === '/lexicon') return studyLookup('strongs', url.searchParams.get('q') ?? '')
  if (url.pathname === '/sources/originals') {
    const edition = url.searchParams.get('edition')
    return edition === 'bhsa' || edition === 'n1904' ? studyLookup(edition, labelFor({ book, chapter, verse })) : []
  }
  if (url.pathname.startsWith('/topics/')) {
    const topic = topics.find(item => '/topics/' + item.slug === url.pathname)
    return topic ? topicResults(topic.title) : []
  }
  if (url.pathname.startsWith('/sources/')) {
    const source = scriptureSources.find(item => '/sources/' + item.id === url.pathname)
    return source ? sourceResults('source ' + source.location) : []
  }
  return []
}

async function retrieve({ query: raw, hasPassages, earlierReferences, earlierSources }: StudyEvidenceRequest): Promise<StudyEvidenceResponse> {
  const query = raw.slice(0, 450).trim()
  const results: StudyEvidence[] = []
  if (!query || isNonStudyQuestion(query)) return { evidence: [], exactScope: true }
  const chosen = studyEditionMatches(query)
  const inherited = !chosen.length && !/\d+\s*:\s*\d+/.test(query) && referencesEarlierStudy(query)
    ? (earlierSources ?? []).filter(isStudyLink).slice(0, 3) : []
  const catalogs = chosen.length ? [] : sourceResults(query)
  const history = historyResults(query)
  const topics = topicResults(query)
  if (history.length || topics.length || catalogs.length) return { evidence: dedupe([...history, ...topics, ...catalogs], false), exactScope: true }

  const scopes: [StudySource, string][] = []
  const strong = numberIn(query)
  if (strong) scopes.push(['strongs', strong[1].toUpperCase() + Number(strong[2])])
  else {
    const lemma = /(?:strong(?:[’']s)?(?: dictionary)?|define|lexicon(?: for)?|(?:greek|hebrew|aramaic) word)\s+[“"]?([\p{L}\p{M}-]+)[”"]?/iu.exec(query)?.[1]
    if (lemma) scopes.push(['strongs', lemma])
  }
  const script = query.match(/[\p{Script=Greek}\p{Script=Hebrew}][\p{Script=Greek}\p{Script=Hebrew}\p{M}]*/gu)?.join(' ')
  const nativeQuery = /\d+\s*:\s*\d+/.test(query) ? query : script ?? (strong ? strong[1].toUpperCase() + Number(strong[2]) : '')
  if (nativeQuery && (/\b(greek|n1904)\b/i.test(query) || /\p{Script=Greek}/u.test(query))) scopes.push(['n1904', nativeQuery])
  if (nativeQuery && (/\b(hebrew|aramaic|bhsa)\b/i.test(query) || /\p{Script=Hebrew}/u.test(query))) scopes.push(['bhsa', nativeQuery])
  if (/\b(cross[- ]references?|related passages|related verses)\b/i.test(query)) {
    scopes.push(['crossrefs', /\d+\s*:\s*\d+/.test(query) ? query : earlierReferences.slice(0, 2).map(labelFor).join(' ')])
  }
  if (scopes.length) {
    const groups = await Promise.allSettled(scopes.map(([scope, request]) => studyLookup(scope, request)))
    return { evidence: dedupe(groups.flatMap(group => group.status === 'fulfilled' ? group.value : []), false),
      exactScope: true, incomplete: groups.some(group => group.status === 'rejected') }
  }

  if (inherited.length) {
    const reopened: StudyEvidence[] = []
    // An edition dataset can be shared in the cache for one lookup; keep this loop sequential.
    for (const link of inherited) {
      try { reopened.push(...await reopenSource(link)) } catch { /* Do not invent a substitute source. */ }
    }
    return { evidence: dedupe(reopened, true), exactScope: true }
  }

  if (specialMissing.test(query) && !chosen.length) return { evidence: [], exactScope: true }
  const comparison = chosen.length > 1 || /\b(compare|comparison|across|all|other|different)\b.*\b(versions|editions|translations)\b/i.test(query)
  if (hasPassages && !chosen.length && !comparison) return { evidence: [], exactScope: false }
  const catalog = chosen.length ? chosen : readerEditions
  const relevantEarlier = chosen.length || comparison ? earlierReferences.slice(0, 2) : []
  let incomplete = false
  // Small batches keep page interaction and memory predictable. Explicit edition questions usually need one asset.
  for (let cursor = 0; cursor < catalog.length; cursor += 3) {
    const batch = await Promise.allSettled(catalog.slice(cursor, cursor + 3).map(edition =>
      editionEvidence(edition.translationId, query, relevantEarlier, comparison)))
    results.push(...batch.flatMap(item => item.status === 'fulfilled' ? item.value : []))
    incomplete ||= batch.some(item => item.status === 'rejected')
    if (chosen.length || comparison) {
      if (dedupe(results, comparison).length >= MAX) break
    }
  }
  return { evidence: dedupe(results, comparison), exactScope: !!chosen.length || comparison, incomplete }
}

self.addEventListener('message', async (event: MessageEvent<StudyEvidenceRequest>) => {
  try { self.postMessage(await retrieve(event.data)) }
  catch { self.postMessage({ evidence: [], exactScope: false, incomplete: true } satisfies StudyEvidenceResponse) }
})
