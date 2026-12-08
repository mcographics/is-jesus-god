import { Fragment, type FormEvent, type KeyboardEvent, type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { findPassageReferences, loadBible, readerEdition, readerEditions, type BibleDataset, type BibleBook, type Citation } from '../lib/research'
import ResearchPanel from './ResearchPanel'
import StudyWord from './StudyWord'
import { contextDictionaryMatches, getOriginalContext, loadContextDictionary, loadReaderContext, nativeStudyPassage, originalEdition } from '../lib/readerContext'
import { loadGreekOccurrences } from '../lib/occurrences'
import { scriptureSources, type ScriptureSource } from '../data/sources'
import {
  getDictionaryEntry,
  getStudyPassage,
  getStudySource,
  getStudyToken,
  type AlignmentGroup,
  type StudyPassage,
  type StudyLexiconEntry,
  type StudyToken,
} from '../lib/study'

type ActiveStudy = { passage: StudyPassage; source?: ScriptureSource; tokenId: string; groupId?: string; anchor: { x: number; above: boolean; y: number } } | null

function speakerClass(kind: string | undefined) {
  return kind && ['jesus', 'divine', 'angel'].includes(kind) ? `speaker-${kind}` : ''
}

function directSpeechRanges(text: string, speeches: string[] | undefined) {
  return (speeches ?? []).flatMap((speech) => {
    const start = text.indexOf(speech)
    return start < 0 ? [] : [{ start, end: start + speech.length }]
  })
}

function EnglishText({ text, source, passage, selectedGroupId, onOpen }: {
  text: string
  source?: ScriptureSource
  passage?: StudyPassage
  selectedGroupId?: string
  onOpen: (group: AlignmentGroup, tokenId: string, target: HTMLButtonElement) => void
}) {
  const alignedPassage = passage && source?.text === text ? passage : undefined
  const groups = alignedPassage?.alignmentGroups?.filter(group => group.reviewStatus === 'reviewed') ?? []
  const spans = groups.flatMap((group) => group.english.filter(span => text.slice(span.start, span.end) === span.text).map((span) => ({ ...span, group })))
  const speechRanges = source && source.text === text ? directSpeechRanges(text, source.directSpeech) : []
  const boundaries = new Set<number>([0, text.length])
  for (const span of spans) {
    boundaries.add(span.start)
    boundaries.add(span.end)
  }
  for (const range of speechRanges) {
    boundaries.add(range.start)
    boundaries.add(range.end)
  }
  const points = [...boundaries].sort((a, b) => a - b)
  const nodes: ReactNode[] = []
  for (let index = 0; index < points.length - 1; index += 1) {
    const start = points[index]
    const end = points[index + 1]
    if (start === undefined || end === undefined || end <= start) continue
    const wordText = text.slice(start, end)
    const span = spans.find((item) => start >= item.start && end <= item.end)
    const isSpeech = speechRanges.some((range) => start >= range.start && end <= range.end)
    const speech = isSpeech && source ? speakerClass(source.speakerKind) : ''
    if (span) {
      const tokenId = span.group.tokenIds[0]
      const token = getStudyToken(alignedPassage, tokenId)
      if (!tokenId || !token) {
        nodes.push(wordText)
        continue
      }
      nodes.push(
        <StudyWord
          tokens={span.group.tokenIds.flatMap(id => { const item = getStudyToken(alignedPassage, id); return item ? [item] : [] })}
          className={`linked-english-span${span.group.id === selectedGroupId ? ' selected' : ''}${speech ? ` spoken-text ${speech}` : ''}`}
          key={`${span.group.id}-${start}`}
          type="button"
          aria-label={`Open word study for ${wordText}`}
          aria-pressed={span.group.id === selectedGroupId}
          onClick={(event) => onOpen(span.group, tokenId, event.currentTarget)}
        >{wordText}</StudyWord>,
      )
    } else {
      nodes.push(<span className={`reader-unaligned-span${speech ? ` spoken-text ${speech}` : ''}`} key={`plain-${start}`}>{wordText}</span>)
    }
  }
  return <>{nodes}</>
}

function plainTag(value: string) {
  const aliases: Record<string, string> = {
    art: 'article', conj: 'conjunction', prep: 'preposition', subs: 'noun', p1: 'first person', p2: 'second person', p3: 'third person',
    first_person: 'first person', second_person: 'second person', third_person: 'third person', middlepassive: 'middle or passive',
  }
  return aliases[value] ?? value.replaceAll('_', ' ')
}

const morphologyLabels: Record<string, string> = {
  partOfSpeech: 'Part of speech',
  case: 'Case',
  gender: 'Grammatical gender',
  number: 'Number',
  person: 'Person',
  tense: 'Tense / aspect tag',
  voice: 'Voice',
  mood: 'Mood',
  state: 'State',
  stem: 'Stem',
}

function MorphologyList({ morphology }: { morphology: StudyToken['morphology'] }) {
  const entries = Object.entries(morphology)
  if (entries.length === 0) return <p className="study-muted">No morphology tags were supplied for this token.</p>
  return <>
    <dl className="study-morphology-list">
      {entries.map(([key, value]) => <div key={key}>
        <dt>{morphologyLabels[key] ?? plainTag(key)}</dt>
        <dd>{plainTag(value)} <span>source tag: {value}</span></dd>
      </div>)}
    </dl>
    {morphology.gender && <p className="study-caution">Grammatical gender describes a tagged word form. It does not by itself describe a person or establish a theological claim.</p>}
  </>
}

function GreekOccurrences({ strongNumber }: { strongNumber: string }) {
  const [rows, setRows] = useState<[string, number][]>()
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle')
  const [visible, setVisible] = useState(12)
  const resultsHeading = useRef<HTMLParagraphElement>(null)
  useEffect(() => { if (rows) resultsHeading.current?.focus({ preventScroll: true }) }, [rows])
  async function load() {
    setStatus('loading')
    try {
      const index = await loadGreekOccurrences()
      setRows(Object.entries(index[strongNumber] ?? {}))
      setStatus('idle')
    } catch { setStatus('error') }
  }
  return <section className="study-detail-section">
    <h3>Occurrences in N1904</h3>
    {!rows && <button className="button button-quiet" type="button" disabled={status === 'loading'} onClick={() => void load()}>{status === 'loading' ? 'Loading…' : status === 'error' ? 'Retry occurrences' : 'Show occurrences'}</button>}
    {rows && <>
      <p ref={resultsHeading} tabIndex={-1}>{rows.length} tagged verses in the N1904 Greek edition.</p>
      <ul>{rows.slice(0, visible).map(([location, count]) => {
        const [book, chapter, verse] = location.split(' ')
        const params = new URLSearchParams({ edition: 'n1904', book, chapter, verse })
        return <li key={location}><Link to={`/sources/originals?${params}`}>{book} {chapter}:{verse}</Link>{count > 1 ? ` · ${count} tokens` : ''}</li>
      })}</ul>
      {visible < rows.length && <button className="button button-quiet" type="button" onClick={() => setVisible(visible + 12)}>Show more</button>}
    </>}
  </section>
}

function WordStudyPanel({ passage, source, sourceReturn, active, dictionaryIndex, onClose, onSelectToken }: {
  passage: StudyPassage
  source?: ScriptureSource
  dictionaryIndex?: Map<string, StudyLexiconEntry[]>
  sourceReturn: string
  active: NonNullable<ActiveStudy>
  onClose: () => void
  onSelectToken: (tokenId: string) => void
}) {
  const panelRef = useRef<HTMLElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const token = getStudyToken(passage, active.tokenId)
  const group = active.groupId ? passage.alignmentGroups?.find((item) => item.id === active.groupId) : undefined
  const dictionary = getDictionaryEntry(token)
  const matches = token && !token.sourceNodeId ? contextDictionaryMatches(passage, token.form, dictionaryIndex) : []
  const lang = passage.language === 'Greek' ? 'grc' : passage.language === 'Hebrew' ? 'he' : undefined
  const originalSource = getStudySource(passage.sourceRecordId)

  useEffect(() => {
    closeRef.current?.focus()
  }, [])

  if (!token || !originalSource) return null

  function handlePanelKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
      return
    }
    if (event.key !== 'Tab') return
    const focusable = panelRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), a[href]')
    if (!focusable?.length) return
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last?.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first?.focus()
    }
  }

  const lexiconTarget = token.strongNumber ? `/lexicon?q=${encodeURIComponent(token.strongNumber)}` : undefined

  return <>
    <button className="study-backdrop" type="button" tabIndex={-1} aria-label="Close word study" onClick={onClose} />
    <aside
      className="word-study-panel"
      style={window.innerWidth > 760 ? {
        left: 'clamp(14px, ' + active.anchor.x + 'px, calc(100vw - 424px))',
        ...(active.anchor.above ? { top: 'auto', bottom: 'min(' + active.anchor.y + 'px, 34dvh)' } : { top: 'min(' + active.anchor.y + 'px, 34dvh)' }),
      } : undefined}
      ref={panelRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="word-study-heading"
      onKeyDown={handlePanelKeyDown}
    >
      <div className="word-study-panel-header">
        <div><p className="eyebrow">WORD STUDY · {passage.reference}</p><h2 id="word-study-heading">Study the sourced form</h2></div>
        <button className="panel-close" ref={closeRef} type="button" onClick={onClose} aria-label="Close word study">×</button>
      </div>

      {group ? <section className="study-alignment-group" aria-label="Verified alignment group">
        <p className="eyebrow">REVIEWED ALIGNMENT GROUP</p>
        <p className="study-aligned-english">{group.english.map((span) => span.text).join(' · ')}</p>
        <div className={`study-token-choices ${passage.direction === 'rtl' ? 'study-token-choices-rtl' : ''}`} dir={passage.direction} lang={lang}>
          {group.tokenIds.map((groupTokenId) => {
            const item = getStudyToken(passage, groupTokenId)
            if (!item) return null
            return <button className={item.id === token.id ? 'active' : ''} key={item.id} type="button" onClick={() => onSelectToken(item.id)} aria-pressed={item.id === token.id}>{item.form}</button>
          })}
        </div>
        <p className="study-muted">Selecting any word in this group highlights the complete verified group in both reading lines.</p>
      </section> : <p className="study-no-alignment">No verified English alignment is recorded for this token. The source text and its word data remain available.</p>}

      <section className="study-token-summary">
        <p className="eyebrow">EXACT SOURCE FORM</p>
        <p className={`study-exact-form ${passage.direction === 'rtl' ? 'study-exact-form-rtl' : ''}`} lang={lang} dir={passage.direction}>{token.form}</p>
        <dl className="study-facts">
          <div><dt>Lemma</dt><dd lang={lang} dir={passage.direction}>{token.lemma || 'Not supplied'}</dd></div>
          <div><dt>Transliteration</dt><dd>{token.transliteration || dictionary?.transliteration || 'Not supplied'}</dd></div>
          <div><dt>Language</dt><dd>{passage.language}</dd></div>
          <div><dt>Strong’s number</dt><dd>{token.strongNumber ?? (token.strongCandidates?.length ? `Unresolved; candidates ${token.strongCandidates.join(', ')}` : 'Not supplied')}</dd></div>
          <div><dt>Verse</dt><dd>{passage.reference}</dd></div>
          <div><dt>Original edition</dt><dd>{passage.edition}</dd></div>
        </dl>
      </section>

      <section className="study-detail-section">
        <h3>Dictionary definition</h3>
        {dictionary?.definition ? <p className="study-definition">{dictionary.definition}</p> : <p className="study-muted">No unambiguous dictionary entry is attached to this word form in the loaded subset.</p>}
        {matches.length > 0 && <><p className="study-muted">Same-spelling dictionary {matches.length === 1 ? 'candidate' : 'candidates'}, not verified tags or a translation of this verse.</p><ul>{matches.slice(0, 4).map(entry => <li key={entry.id}><Link to={'/lexicon?q=' + encodeURIComponent(entry.strongNumber)}>{entry.strongNumber}</Link>{entry.definition ? ' · ' + entry.definition : ''}</li>)}</ul></>}
        {dictionary?.derivation && <p className="study-derivation"><strong>Derivation / note:</strong> {dictionary.derivation}</p>}
        {token.strongCandidates && token.strongCandidates.length > 0 && <p className="study-caution">The supplied dictionary has multiple entries matching this BHSA lemma. No Strong number or definition has been selected for this verse token.</p>}
        {lexiconTarget && <Link className="text-link" to={lexiconTarget}>Open this Strong entry in Lexicon <span aria-hidden="true">↗</span></Link>}
      </section>

      <section className="study-detail-section">
        <h3>Grammar in this source</h3>
        <MorphologyList morphology={token.morphology} />
      </section>

      {passage.language === 'Greek' && token.strongNumber && <GreekOccurrences key={token.strongNumber} strongNumber={token.strongNumber} />}
      {passage.language !== 'Greek' && <section className="study-detail-section">
        <h3>Reviewed occurrences</h3>
        {dictionary?.pilotVerseReferences?.length ? <p>{dictionary.pilotVerseReferences.join(', ')}</p> : <p>No other verified occurrences are available for this form.</p>}
      </section>}
      {group && source && <section className="study-detail-section">
        <h3>In this passage</h3>
        <p>{source.text}</p>
        <p>{group.reviewNote}</p>
      </section>}

      <section className="study-detail-section study-source-details">
        <h3>Data source</h3>
        <p>{originalSource.work} · {originalSource.edition}</p>
        <p>{token.sourceNodeId ? 'Text-Fabric node ' + token.sourceNodeId + '; ' : ''}Source record {originalSource.id}.</p>
        <a href={originalSource.provenance} target="_blank" rel="noreferrer">Open source provenance ↗</a>
        {dictionary && <a href={getStudySource(dictionary.sourceRecordId)?.provenance} target="_blank" rel="noreferrer">Open dictionary provenance ↗</a>}
        <p className="study-muted">The dictionary definition is a lexical aid. No independently reviewed contextual meaning is asserted for this token.</p>
        {source && <Link className="text-link" to={`/sources/${source.id}?from=${encodeURIComponent(sourceReturn)}`}>Open the English source record <span aria-hidden="true">↗</span></Link>}
      </section>
    </aside>
  </>
}

export default function ReaderPage() {
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedRef = searchParams.get('ref')
  const referenceSource = scriptureSources.find((item) => item.id === requestedRef)
  const [bible, setBible] = useState<BibleDataset | null>(null)
  const [loadError, setLoadError] = useState('')
  const [query, setQuery] = useState('')
  const [highlightWords, setHighlightWords] = useState(() => {
    try { return localStorage.getItem('scripture-highlight-words') !== 'off' }
    catch { return true }
  })
  const interlinear = searchParams.get('interlinear') === '1'
  const [native, setNative] = useState<{ edition: 'bhsa' | 'n1904'; data: Awaited<ReturnType<typeof loadReaderContext>> }>()
  const [nativeError, setNativeError] = useState<'bhsa' | 'n1904'>()
  const [retryNative, setRetryNative] = useState(0)
  const [dictionaryIndex, setDictionaryIndex] = useState<Map<string, StudyLexiconEntry[]>>()
  const [activeStudy, setActiveStudy] = useState<ActiveStudy>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const readingScrollRef = useRef(0)

  const requestedEdition = searchParams.get('translation')
  const edition = readerEdition(requestedEdition)
  const [reloadEdition, setReloadEdition] = useState(0)
  const [fontSize, setFontSize] = useState(() => {
    try {
      const value = Number(localStorage.getItem('scripture-reading-size'))
      return value >= 16 && value <= 32 ? value : 21
    } catch { return 21 }
  })
  const [contextVerse, setContextVerse] = useState<Citation>()
  useEffect(() => {
    let current = true
    loadBible(edition).then(data => {
      if (current) { setBible(data); setLoadError('') }
    }).catch(error => { if (current) setLoadError(error instanceof Error ? error.message : 'The Bible edition could not load.') })
    return () => { current = false }
  }, [edition, reloadEdition])

  const requestedBook = searchParams.get('book') ?? referenceSource?.book ?? bible?.books[0]?.name ?? 'Genesis'
  const matchingBook = bible?.books.find(item => item.name.toLowerCase() === requestedBook.toLowerCase())
  const book = matchingBook ?? bible?.books[0]
  const requestedChapter = Number(searchParams.get('chapter') ?? referenceSource?.chapter ?? 1)
  const matchingChapter = matchingBook?.chapters.find(item => item.number === requestedChapter)
  const chapter = matchingChapter ?? book?.chapters[0]
  const requestedVerse = searchParams.get('verse') ?? (referenceSource ? String(referenceSource.verse) : '')
  const selectedVerse = matchingChapter?.verses.find(item => item.number === requestedVerse) ?? chapter?.verses[0]
  const exactReference = bible && query ? findPassageReferences(bible, query).find(citation => bible.books.some(book => book.name === citation.book && book.chapters.some(chapter => chapter.number === citation.chapter && chapter.verses.some(verse => verse.number === citation.verse)))) : undefined
  const results = useMemo(() => {
    const phrase = query.trim().replace(/\s+/g, ' ').toLocaleLowerCase()
    if (!bible || phrase.length < 2 || /\d+:\d+/.test(phrase)) return []
    const matches: { book: BibleBook; chapter: number; verse: string; text: string }[] = []
    for (const book of bible.books) for (const chapter of book.chapters) for (const verse of chapter.verses) {
      if (verse.text.replace(/\s+/g, ' ').toLocaleLowerCase().includes(phrase)) matches.push({ book, chapter: chapter.number, verse: verse.number, text: verse.text })
      if (matches.length === 30) return matches
    }
    return matches
  }, [bible, query])
  const activeGroupId = activeStudy?.groupId
  const nativeEdition = book ? originalEdition(book.id) : undefined
  useEffect(() => {
    if (!interlinear || !nativeEdition) return
    let current = true
    loadReaderContext(nativeEdition).then(data => {
      if (current) { setNative({ edition: nativeEdition, data }); setNativeError(undefined) }
    }).catch(() => { if (current) setNativeError(nativeEdition) })
    loadContextDictionary().then(data => { if (current) setDictionaryIndex(data) }).catch(() => { /* Original text stays available. */ })
    return () => { current = false }
  }, [interlinear, nativeEdition, retryNative])
  const originalContext = useMemo(() => interlinear && native && native.edition === nativeEdition && book && chapter
    ? getOriginalContext(native.data, book, chapter, native.edition) : undefined, [interlinear, native, nativeEdition, book, chapter])
  const nativePassages = useMemo(() => {
    if (!originalContext || !nativeEdition || !book || !chapter) return {}
    return Object.fromEntries(chapter.verses.flatMap(verse => {
      const row = originalContext.verses[verse.number]
      return row ? [[verse.number, nativeStudyPassage(nativeEdition, book.name, chapter.number, verse.number, row)]] : []
    }))
  }, [originalContext, nativeEdition, book, chapter])
  const targetVerse = matchingChapter && (searchParams.has('verse') || Boolean(referenceSource)) ? requestedVerse : ''
  const returnParam = searchParams.get('from')
  const returnTo = returnParam?.startsWith('/') && !returnParam.startsWith('//') ? returnParam : '/ask'
  const readerReturn = `${location.pathname}${location.search}`

  function updateLocation(nextBook: BibleBook, nextChapter: number, nextVerse: string) {
    const params = new URLSearchParams(searchParams)
    params.set('translation', edition)
    params.set('book', nextBook.name)
    params.set('chapter', String(nextChapter))
    params.set('verse', nextVerse)
    const matchingSource = scriptureSources.find((item) => item.book === nextBook.name && item.chapter === nextChapter && String(item.verse) === nextVerse)
    if (matchingSource) params.set('ref', matchingSource.id)
    else params.delete('ref')
    setSearchParams(params)
    setActiveStudy(null)
  }

  function moveChapter(offset: number) {
    if (!bible || bible.translationId !== edition || !book || !chapter) return
    const chapterIndex = book.chapters.indexOf(chapter)
    const adjacentChapter = book.chapters[chapterIndex + offset]
    if (adjacentChapter) {
      updateLocation(book, adjacentChapter.number, adjacentChapter.verses[0].number)
      return
    }
    const adjacentBook = bible.books[bible.books.indexOf(book) + offset]
    const nextChapter = adjacentBook?.chapters.at(offset < 0 ? -1 : 0)
    if (adjacentBook && nextChapter) updateLocation(adjacentBook, nextChapter.number, nextChapter.verses[0].number)
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (exactReference && bible) {
      const target = bible.books.find(book => book.name === exactReference.book)
      if (target) updateLocation(target, exactReference.chapter, exactReference.verse)
    } else if (results[0]) updateLocation(results[0].book, results[0].chapter, results[0].verse)
  }

  function openStudy(passage: StudyPassage, source: ScriptureSource | undefined, group: AlignmentGroup | undefined, tokenId: string, target: HTMLButtonElement) {
    readingScrollRef.current = window.scrollY
    triggerRef.current = target
    const rect = target.getBoundingClientRect()
    const above = rect.top > window.innerHeight / 2
    setActiveStudy({ passage, source, tokenId, groupId: group?.id, anchor: {
      x: Math.round(rect.left), above,
      y: Math.round(above ? window.innerHeight - rect.top + 8 : rect.bottom + 8),
    } })
  }

  function closeStudy() {
    setActiveStudy(null)
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: readingScrollRef.current, behavior: 'auto' })
      triggerRef.current?.focus({ preventScroll: true })
    })
  }

  useEffect(() => {
    if (!bible || !book || !chapter || !targetVerse) return
    const target = document.getElementById(`verse-${book.id}-${chapter.number}-${targetVerse}`)
    if (!target) return
    const frame = window.requestAnimationFrame(() => target.scrollIntoView({ block: 'center', behavior: 'auto' }))
    return () => window.cancelAnimationFrame(frame)
  }, [bible, book, chapter, targetVerse])

  if (loadError) return <div className="content-page not-found" role="alert">
    <h1>The Bible edition could not be opened.</h1><p>{loadError}</p>
    <button type="button" className="button button-quiet" onClick={() => { setLoadError(''); setReloadEdition(value => value + 1) }}>Retry edition</button>
    <Link className="button button-quiet" to="/reader?translation=kjv" onClick={() => setLoadError('')}>Open KJV</Link>
  </div>
  if (!bible || bible.translationId !== edition || !book || !chapter) return <div className="content-page reader-loading" role="status">Loading Scripture…</div>

  const currentBookIndex = bible.books.findIndex((item) => item.id === book.id)
  const canGoPrevious = currentBookIndex > 0 || book.chapters.indexOf(chapter) > 0
  const canGoNext = currentBookIndex < bible.books.length - 1 || book.chapters.indexOf(chapter) < book.chapters.length - 1
  const chapterTitle = `${book.name} ${chapter.number}`


  return <div className={`content-page reader-page${activeStudy ? ' reader-page-study-open' : ''}`}>
    <div className="reader-page-topline"><Link className="back-link" to={returnTo}>{returnTo.includes('/ask?') ? '← Back to answer' : '← Back to Ask'}</Link></div>
    <header className="reader-heading">
      <div><h1>Read the Bible</h1><p>Choose an edition and passage. Select a verse number to open study tools.</p></div>
      
    </header>

    {requestedEdition && requestedEdition !== edition && <p role="status">That edition is unavailable. Showing KJV.</p>}
    {(book.name.toLowerCase() !== requestedBook.toLowerCase() || chapter.number !== requestedChapter || (requestedVerse && selectedVerse?.number !== requestedVerse)) &&
      <p role="status">The requested location is unavailable in this edition. Showing {book.name} {chapter.number}{selectedVerse ? `:${selectedVerse.number}` : ''}.</p>}
    <div className="reader-controls">
      <label><span>TRANSLATION</span><select aria-label="Choose translation" value={edition} onChange={event => {
        const params = new URLSearchParams(searchParams)
        params.set('translation', event.target.value)
        params.set('book', requestedBook)
        params.set('chapter', String(requestedChapter))
        if (requestedVerse) params.set('verse', requestedVerse)
        setContextVerse(undefined)
        setActiveStudy(null)
        setLoadError('')
        setSearchParams(params)
      }}>{readerEditions.map(item => <option key={item.translationId} value={item.translationId}>{item.abbreviation} · {item.edition}</option>)}</select></label>
      <label><span>BOOK</span><select aria-label="Choose book" value={book.id} onChange={(event) => { const nextBook = bible.books.find((item) => item.id === event.target.value); if (nextBook) updateLocation(nextBook, nextBook.chapters[0].number, nextBook.chapters[0].verses[0].number) }}>{bible.books.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label><span>CHAPTER</span><select aria-label="Choose chapter" value={chapter.number} onChange={(event) => updateLocation(book, Number(event.target.value), book.chapters.find(item => item.number === Number(event.target.value))?.verses[0].number ?? '1')}>{book.chapters.map((item) => <option key={item.number} value={item.number}>{item.number}</option>)}</select></label>
      <label><span>VERSE</span><select aria-label="Choose verse" value={selectedVerse?.number ?? '1'} onChange={(event) => updateLocation(book, chapter.number, event.target.value)}>{chapter.verses.map((item) => <option key={item.number} value={item.number}>{item.number}{item.status === 'omitted' ? ' · omitted' : ''}</option>)}</select></label>
      <form className="reader-search-form" onSubmit={submitSearch} role="search">
        <label htmlFor="reader-search">Find a verse reference or phrase</label>
        <div><input id="reader-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Try John 1:1 or “the Word was God”" autoComplete="off" /><button className="button button-red" type="submit">Open result <span aria-hidden="true">↗</span></button></div>
      </form>
    </div>
    {query && <div className="reader-search-results" aria-live="polite">
      <p className="eyebrow">LOCAL MATCHES · {results.length}</p>
      {exactReference && <button type="button" onClick={() => { const target = bible.books.find(book => book.name === exactReference.book); if (target) updateLocation(target, exactReference.chapter, exactReference.verse) }}>{exactReference.book} {exactReference.chapter}:{exactReference.verse}</button>}
      {results.length ? results.map(result => <button key={`${result.book.id}:${result.chapter}:${result.verse}`} type="button" onClick={() => updateLocation(result.book, result.chapter, result.verse)}><strong>{result.book.name} {result.chapter}:{result.verse}</strong><span>{result.text}</span></button>) : !exactReference && <p>No verse matches “{query}” in this edition.</p>}
    </div>}

    <div className="reader-study-actions" id="reading-preferences">
      <label className="reader-word-settings"><input type="checkbox" checked={highlightWords} onChange={event => {
        const enabled = event.target.checked
        setHighlightWords(enabled)
        try { localStorage.setItem('scripture-highlight-words', enabled ? 'on' : 'off') } catch { /* Keep the session preference. */ }
      }} />Highlight verified words</label>
      <label>Text size <input aria-label="Reading text size" type="range" min={16} max={32} value={fontSize} onChange={event => {
        setFontSize(Number(event.target.value))
        try { localStorage.setItem('scripture-reading-size', event.target.value) } catch { /* Keep the session preference. */ }
      }} /></label>
      {selectedVerse && <Link to={`/ask?q=${encodeURIComponent(`What does ${book.name} ${chapter.number}:${selectedVerse.number} say?`)}`}>Ask about this passage</Link>}
    </div>
    {contextVerse && <ResearchPanel key={contextVerse.verse} bible={bible} citation={contextVerse} onClose={() => setContextVerse(undefined)} />}
    <article className="reader-card reader-chapter-card" aria-labelledby="reader-reference">
      <div className="reader-card-header">
        <div><p className="eyebrow"> {bible.edition}</p><h2 id="reader-reference">{chapterTitle}</h2></div>
        <a className="reader-source-link" href={bible.sourcePage} target="_blank" rel="noreferrer">Edition details ↗</a>
      </div>
      <div className="reader-mode-row reader-chapter-mode-row">
        <div><p className="eyebrow">ORIGINAL-LANGUAGE STUDY</p><p>Show Hebrew or Greek beneath the English. Hover, focus, or tap an original word for its available study data.</p></div>
        <button className={`reader-toggle${interlinear ? ' active' : ''}`} type="button" aria-pressed={interlinear} onClick={() => {
          const params = new URLSearchParams(searchParams)
          if (interlinear) params.delete('interlinear')
          else params.set('interlinear', '1')
          setActiveStudy(null)
          setSearchParams(params, { replace: true, preventScrollReset: true })
        }}>Context Mode<span aria-hidden="true">{interlinear ? '−' : '+'}</span></button>
      </div>
      {interlinear && <div className="reader-context-status">
        {!nativeEdition ? <p>This original-language edition does not cover this book.</p> :
          nativeError === nativeEdition ? <p role="alert">Original-language data could not load. <button type="button" onClick={() => { setNativeError(undefined); setRetryNative(value => value + 1) }}>Retry</button></p> :
          native?.edition !== nativeEdition ? <p role="status">Loading original-language text…</p> :
          !originalContext ? <p>No parallel is shown where the source chapter or its numbering cannot be matched. <Link to={`/sources/originals?edition=${nativeEdition}`}>Browse the original edition</Link>.</p> :
          <p>Parallel lines share verse references, not word-by-word links. Individual English words are linked only where reviewed.</p>}
      </div>}
      <div className="reader-chapter-verses">
        {chapter.verses.map((verse) => {
          const verseIsTarget = verse.number === targetVerse
          const verseRecord = scriptureSources.find((item) => item.book === book.name && item.chapter === chapter.number && String(item.verse) === verse.number)
          const verseStudy = verseRecord ? getStudyPassage(verseRecord.id) : undefined
          const exactStudy = edition === 'webp' && verseStudy && verseRecord?.text === verse.text ? verseStudy : undefined
          const openThisVerseStudy = (group: AlignmentGroup, tokenId: string, target: HTMLButtonElement) => {
            if (verseRecord && exactStudy) openStudy(exactStudy, verseRecord, group, tokenId, target)
          }
          return <section
            className={`reader-chapter-verse${verseIsTarget ? ' target-verse' : ''}${verse.status === 'omitted' ? ' omitted-verse' : ''}`}
            id={`verse-${book.id}-${chapter.number}-${verse.number}`}
            data-verse={verse.number}
            key={verse.number}
            aria-label={`${book.name} ${chapter.number}:${verse.number}`}
          >
            <button type="button" className="reader-verse-number citation-button" aria-label={`Study verse ${verse.number}`} onClick={() => setContextVerse({ book: book.name, chapter: chapter.number, verse: verse.number })}>{verse.number}</button>
            {verse.status === 'omitted' ? <span className="reader-omitted-text">Verse omitted in this edition.</span> : <p className="reader-english-verse" style={{ fontSize }} lang={bible.translationId === 'bib' ? undefined : 'en'} dir="ltr"><EnglishText text={verse.text} source={verseRecord} passage={highlightWords ? exactStudy : undefined} selectedGroupId={activeGroupId} onOpen={openThisVerseStudy} /></p>}
            {verseRecord?.speakerLabel && <p className="reader-speaker-label">Speaker identified in source: {verseRecord.speakerLabel}</p>}
            {verse.headings?.length ? <p className="reader-edition-note">Edition heading: {verse.headings.join(" · ")}</p> : null}
            {verse.notes?.map((note, index) => <details className="reader-edition-note" key={`${verse.number}-note-${index}`}><summary>Edition note</summary><p>{note}</p></details>)}
            {exactStudy && !interlinear && <p className="reader-unaligned-note">Verified {exactStudy.language.toLowerCase()} word study available on request.</p>}
            {interlinear && verse.status !== 'omitted' && (exactStudy
              ? <InterlinearLine passage={exactStudy} activeGroupId={activeGroupId} onOpen={(group, tokenId, target) => openStudy(exactStudy, verseRecord, group, tokenId, target)} />
              : nativePassages[verse.number]
                ? <InterlinearLine passage={nativePassages[verse.number]} dictionaryIndex={dictionaryIndex}
                    sourceLink={`/sources/originals?${new URLSearchParams({ edition: nativeEdition!, book: originalContext!.bookKey, chapter: String(chapter.number), verse: verse.number })}`}
                    onOpen={(group, tokenId, target) => openStudy(nativePassages[verse.number], undefined, group, tokenId, target)} />
                : originalContext && <p className="reader-unaligned-note">No original-language text at this source verse number.</p>)}
            {verse.status !== 'omitted' && verseRecord && <div className="reader-verse-actions"><Link to={`/sources/${verseRecord.id}?from=${encodeURIComponent(readerReturn)}`}>Source record <span aria-hidden="true">↗</span></Link></div>}
          </section>
        })}
      </div>
      <nav className="reader-chapter-nav" aria-label="Chapter navigation">
        <button className="button button-quiet" type="button" onClick={() => moveChapter(-1)} disabled={!canGoPrevious}>← Previous chapter</button>
        <span>{chapterTitle}</span>
        <button className="button button-quiet" type="button" onClick={() => moveChapter(1)} disabled={!canGoNext}>Next chapter →</button>
      </nav>
    </article>

    <div className="reader-method-note">
      <p><strong>Reader source:</strong> {bible.edition}. {bible.license} Speaker labels and direct speech colour appear only when a curated source record identifies them. Context Mode uses BHSA and Nestle 1904 source text. Reviewed English-word links are shown only where verified.</p>
      <Link to="/lexicon">Search the lexicon <span aria-hidden="true">↗</span></Link>
    </div>
    {activeStudy && <WordStudyPanel passage={activeStudy.passage} source={activeStudy.source} dictionaryIndex={dictionaryIndex} sourceReturn={readerReturn} active={activeStudy} onClose={closeStudy} onSelectToken={(tokenId) => setActiveStudy((current) => current ? { ...current, tokenId } : current)} />}
  </div>
}

function InterlinearLine({ passage, activeGroupId, onOpen, dictionaryIndex, sourceLink }: {
  passage: StudyPassage
  activeGroupId?: string
  dictionaryIndex?: Map<string, StudyLexiconEntry[]>
  sourceLink?: string
  onOpen: (group: AlignmentGroup | undefined, tokenId: string, target: HTMLButtonElement) => void
}) {
  const source = getStudySource(passage.sourceRecordId)
  const reviewed = Boolean(passage.alignmentGroups?.length)
  const lang = passage.language === 'Greek' ? 'grc' : passage.language === 'Hebrew' ? 'he' : undefined
  return <section className={`interlinear-block reader-inline-interlinear${reviewed ? '' : ' reader-context-line'}`} aria-label={`${passage.language} ${reviewed ? 'interlinear' : 'parallel text'} for ${passage.reference}`}>
    <div className="interlinear-label-row"><div><p className="eyebrow">{passage.language.toUpperCase()} · {passage.edition}</p>{reviewed && <h3>Verified interlinear</h3>}</div>
      {sourceLink ? <Link to={sourceLink}>Source verse ↗</Link> : source && <a href={source.provenance} target="_blank" rel="noreferrer">Original source ↗</a>}</div>
    <div className={`interlinear-token-line ${passage.direction === 'rtl' ? 'interlinear-token-line-rtl' : ''}`} dir={passage.direction} lang={lang}>
      {passage.tokens.map(token => {
        const group = passage.alignmentGroups?.find(item => item.tokenIds.includes(token.id))
        const isSelected = Boolean(group && group.id === activeGroupId)
        const joined = Boolean(group && group.tokenIds.length > 1)
        if (!/\p{L}/u.test(token.form)) return <span key={token.id}>{token.form}</span>
        return <Fragment key={token.id}><StudyWord tokens={[token]} matches={contextDictionaryMatches(passage, token.form, dictionaryIndex)}
          className={`interlinear-token${isSelected ? ' selected' : ''}${joined ? ' linked-group-token' : ''}`} type="button"
          aria-label={`Open word study for ${token.form}${group ? ', linked to ' + group.english.map(span => span.text).join(' ') : ', no verified English alignment'}`}
          aria-pressed={group ? isSelected : undefined} onClick={event => onOpen(group, token.id, event.currentTarget)}>{token.form}</StudyWord>{' '}</Fragment>
      })}
    </div>
    {reviewed && <p className="interlinear-note">Reviewed word groups link both reading lines. Other tokens retain their original order and data.</p>}
  </section>
}
