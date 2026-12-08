import bhsaUrl from '../data/bhsa-verses.json?url'
import greekUrl from '../data/n1904-verses.json?url'
import dictionaryUrl from '../data/strong-dictionaries.json?url'
import crossRefsUrl from '../../Data/cross-references/cross_references.txt?url'
import { labelFor, loadBible, passageHref, quoteFor, type Citation } from './research'
import { loadGreekOccurrences } from './occurrences'
import { normalizeStudyQuery, indexCrossReferences, indexDictionary, indexNative, osisBook, passageQueries, searchDictionary, searchNative, strongNumber, usfmBook, type NativeCorpus, type StudyGroup, type StudyHit, type StudyReport, type StudyScope, type StudySource } from './studySearch'
import { studyData, type StudyLexiconEntry } from './study'

const labels: Record<StudySource, string> = {
  bhsa: 'BHSA v3 · Hebrew and Aramaic',
  n1904: 'N1904 · Greek',
  strongs: 'Strong’s Hebrew and Greek dictionaries',
  crossrefs: 'OpenBible.info cross-references',
}
type Request = { id: number; query: string; scope: StudyScope; returnTo: string }

function lazy<T>(load: () => Promise<T>) {
  let pending: Promise<T> | undefined
  return () => pending ??= load().catch(error => { pending = undefined; throw error })
}
async function request(url: string) {
  const response = await fetch(url)
  if (!response.ok) throw new Error('Study data could not load.')
  return response
}
const getNative = (url: string) => lazy(async () => {
  const corpus = await (await request(url)).json() as NativeCorpus
  let index: ReturnType<typeof indexNative> | undefined
  return { corpus, getIndex: () => index ??= indexNative(corpus) }
})
const native = { bhsa: getNative(bhsaUrl), n1904: getNative(greekUrl) }
const getDictionary = lazy(async () => indexDictionary(await (await request(dictionaryUrl)).json() as StudyLexiconEntry[]))
const getCrossRefs = lazy(async () => indexCrossReferences(await (await request(crossRefsUrl)).text()))

function nativeHref(edition: 'bhsa' | 'n1904', citation: Citation, from: string) {
  return '/sources/originals?' + new URLSearchParams({
    edition, book: citation.book, chapter: String(citation.chapter), verse: citation.verse, from,
  })
}

async function nativeSearch(source: 'bhsa' | 'n1904', query: string, returnTo: string): Promise<StudyHit[]> {
  const number = strongNumber(query)
  const script = source === 'bhsa' ? /\p{Script=Hebrew}/u : /\p{Script=Greek}/u
  const needle = normalizeStudyQuery(query)
  // The source corpora only contain surface forms. Latin-script tags/lemmas can match reviewed tokens, not the native corpus.
  const pilot = studyData.passages.filter(passage => passage.language === (source === 'bhsa' ? 'Hebrew' : 'Greek') && passage.tokens.some(token => {
    if (number) return token.strongNumber === number
    return needle && [
      token.lemma, token.transliteration, ...Object.entries(token.morphology).map(([key, value]) => key + ' ' + value),
      ...Object.values(token.morphology),
    ].some(field => field && normalizeStudyQuery(field) === needle)
  }))
  const nativeRefs = /\d+:\d+/.test(query)
  if (!script.test(query) && !nativeRefs && !(number?.startsWith('G') && source === 'n1904') && !pilot.length) return []
  const { corpus, getIndex } = await native[source]()
  const names = Object.keys(corpus)
  const canonical = await loadBible()
  const abbreviations: Record<string, string> = {
    '1 Samuel': 'I_Samuel', '2 Samuel': 'II_Samuel', '1 Kings': 'I_Kings', '2 Kings': 'II_Kings',
    '1 Chronicles': 'I_Chronicles', '2 Chronicles': 'II_Chronicles', 'Song of Solomon': 'Canticles', Psalm: 'Psalms',
  }
  const mapCitation = (citation: Citation): Citation => ({
    ...citation,
    book: source === 'n1904'
      ? canonical.books.find(book => book.name === citation.book)?.id ?? citation.book
      : abbreviations[citation.book] ?? citation.book,
  })
  // Resolve English book labels to native book IDs only; keep chapter/verse numbering from the edition itself.
  const refs = nativeRefs ? passageQueries(query, [...new Set([...names, ...canonical.books.map(book => book.name), 'Psalm'])]).map(mapCitation) : []
  const occurrenceRefs = number?.startsWith('G') && source === 'n1904' ? Object.keys((await loadGreekOccurrences())[number] ?? {}).slice(0, 20).map(key => {
    const [book, chapter, verse] = key.split(' ')
    return { book, chapter: Number(chapter), verse }
  }) : []
  const pilotRefs = pilot.flatMap(passage => passageQueries(passage.reference, canonical.books.map(book => book.name)).map(mapCitation))
  const surfaceRefs = !refs.length && script.test(query) ? searchNative(getIndex(), query).map(hit => hit.citation) : []
  const unique = new Map([...refs, ...surfaceRefs, ...occurrenceRefs, ...pilotRefs].map(citation => [labelFor(citation), citation]))
  return [...unique.values()].flatMap(citation => {
    const record = corpus[citation.book]?.[citation.chapter]?.[citation.verse]
    if (!record) return []
    const book = (source === 'n1904' ? canonical.books.find(item => item.id === citation.book)?.name : undefined) ?? citation.book.replaceAll('_', ' ')
    return [{
      title: labelFor({ ...citation, book }), text: record[0], description: record[1], language: source === 'bhsa' ? 'he' as const : 'grc' as const,
      href: nativeHref(source, citation, returnTo),
    }]
  }).slice(0, 20)
}

async function crossRefSearch(query: string, returnTo: string): Promise<StudyHit[]> {
  if (!/\d+:\d+/.test(query)) return []
  const bible = await loadBible()
  const references = passageQueries(query, [...bible.books.map(book => book.name), 'Psalm'])
    .map(citation => citation.book === 'Psalm' ? { ...citation, book: 'Psalms' } : citation)
    .filter(citation => quoteFor(bible, citation))
  if (!references.length) return []
  const rows = await getCrossRefs()
  return references.flatMap(citation => {
    const book = bible.books.find(entry => entry.name === citation.book)
    return (rows.get(`${osisBook(book?.id ?? '')}.${citation.chapter}.${citation.verse}`) ?? []).slice(0, 20).flatMap(({ target }) => {
      const [code, chapter, verse] = target.split('-')[0].split('.')
      const targetBook = bible.books.find(item => item.id === usfmBook(code))
      if (!targetBook) return []
      const targetRef = { book: targetBook.name, chapter: Number(chapter), verse }
      const text = quoteFor(bible, targetRef)
      if (!text) return []
      return [{
        title: labelFor(targetRef), description: 'Related to ' + labelFor(citation) + (target.includes('-') ? ' · range begins here' : ''),
        text, href: passageHref(targetRef, returnTo) + '&translation=webp',
      }]
    })
  }).slice(0, 24)
}

async function find(source: StudySource, query: string, returnTo: string): Promise<StudyHit[]> {
  if (source === 'bhsa' || source === 'n1904') return nativeSearch(source, query, returnTo)
  if (source === 'crossrefs') return crossRefSearch(query, returnTo)
  return searchDictionary(await getDictionary(), query).map(entry => ({
    title: [entry.strongNumber, entry.lemma, entry.transliteration].filter(Boolean).join(' · '),
    description: entry.language, text: entry.definition || undefined,
    href: '/lexicon?' + new URLSearchParams({ q: entry.strongNumber }),
  }))
}

self.addEventListener('message', async (event: MessageEvent<Request>) => {
  const { id, scope, returnTo } = event.data
  const query = event.data.query.slice(0, 160).trim()
  const sources = scope === 'all' ? Object.keys(labels) as StudySource[] : [scope]
  let finished = 0
  await Promise.all(sources.map(async source => {
    const group: StudyGroup = { source, label: labels[source], hits: [] }
    let unavailable = false
    try { group.hits = await find(source, query, returnTo) }
    catch { unavailable = true }
    self.postMessage({ id, group, unavailable, done: ++finished === sources.length } satisfies StudyReport)
  }))
})
