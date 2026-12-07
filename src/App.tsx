import { type ReactNode, useEffect, useState } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { reviewedAnswers } from './data/answers'
import { lexiconEntries, type LexiconLanguage } from './data/lexicon'
import { scriptureSources, getSourceById, type ScriptureSource } from './data/sources'
import { topics } from './data/topics'
import ConversationPage from './pages/ConversationPage'
import { readThreads } from './lib/conversations'
import OriginalTexts from './pages/OriginalTexts'
import ReaderPage from './pages/ReaderPage'
import strongDictionariesUrl from './data/strong-dictionaries.json?url'
import { searchStudyLexicon, studyData, type StudyLexiconEntry } from './lib/study'
import LandingArtwork from './pages/LandingArtwork'

function ResearchSidebar({ history = readThreads().filter(item => item.questions.length).map(item => ({ id: item.id, label: item.questions[0] })) }: { history?: { id: string; label: string }[] }) {
  const [expanded, setExpanded] = useState(() => window.matchMedia('(min-width: 761px)').matches)
  const [settings, setSettings] = useState(false)
  return <aside className={`research-sidebar unified-sidebar${expanded ? '' : ' sidebar-collapsed'}`}>
    <button type="button" className="sidebar-toggle" aria-expanded={expanded} aria-controls="workspace-navigation" onClick={() => setExpanded(!expanded)}>{expanded ? 'Hide sidebar' : 'Show sidebar'}</button>
    <div id="workspace-navigation" hidden={!expanded}>
      <Link className="research-brand" to="/">Is Jesus God?</Link>
      <nav aria-label="Research navigation">
        <Link className="research-new" to="/ask">＋ New Question</Link>
        <NavLink to="/reader">Bible Reader</NavLink>
        <details><summary>Conversation History</summary>
          {history.length ? history.map(item => <Link key={item.id} to={`/ask?conversation=${item.id}`}>{item.label}</Link>) : <p>No saved conversations.</p>}
        </details>
        <button type="button" className="sidebar-toggle" aria-expanded={settings} onClick={() => setSettings(!settings)}>Settings</button>
        {settings && <div className="sidebar-settings"><p>Conversations are saved in this browser.</p><Link to="/reader#reading-preferences">Reading preferences</Link><Link to="/sources">Sources and editions</Link></div>}
      </nav>
    </div>
  </aside>
}

function SiteFooter() {
  return <footer className="research-site-footer"><span>Is Jesus God?</span><Link to="/sources">Sources and editions</Link></footer>
}

function StudyWorkspace({ children }: { children: ReactNode }) {
  const location = useLocation()
  const section = location.pathname.split('/')[1]
  const labels: Record<string, string> = {
    topics: 'Topics', reader: 'Bible Reader', lexicon: 'Lexicon', sources: 'Sources',
  }
  return <div className={`research study-workspace study-workspace-${section}`}>
    <ResearchSidebar />
    <main className="research-main">
      <header className="research-header"><Link to="/ask" aria-label="Back to Ask">‹</Link><span>{labels[section] ?? 'Scripture Research'}</span></header>
      <div className="study-workspace-content">{children}</div>
      <SiteFooter />
    </main>
  </div>
}

function PageHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <div className="page-heading"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="page-description">{description}</p></div>
}

function AskPage() {
  return <ConversationPage sidebar={history => <ResearchSidebar history={history} />} />
}

function LandingPage() {
  const navigate = useNavigate()
  return <main className="landing-screen" aria-labelledby="landing-title">
    <div className="landing-scene">
      <LandingArtwork />
      <h1 id="landing-title" className="sr-only">Is Jesus God?</h1>
      <button className="landing-enter" type="button" onClick={() => navigate('/ask')}>Enter <span aria-hidden="true">↗</span></button>
    </div>
  </main>
}

function TopicCard({ topic }: { topic: typeof topics[number] }) {
  return (
    <Link className="topic-card" to={`/topics/${topic.slug}`}>
      <span className="topic-arrow" aria-hidden="true">↗</span>
      <h3>{topic.title}</h3><p>{topic.summary}</p>
      <span className="topic-card-link">Open topic <span aria-hidden="true">→</span></span>
    </Link>
  )
}

function SourceLink({ source, returnTo }: { source: ScriptureSource; returnTo: string }) {
  return <Link className="reference-link" to={readerHref(source, returnTo)}>{source.location}<span aria-hidden="true"> ↗</span></Link>
}

function readerHref(source: ScriptureSource, returnTo: string) {
  const params = new URLSearchParams({ ref: source.id, translation: 'webp', book: source.book, chapter: String(source.chapter), verse: String(source.verse), from: returnTo })
  return `/reader?${params.toString()}`
}

function AnswerSection({ label, text, accented = false }: { label: string; text: string; accented?: boolean }) {
  return <div className={`answer-section${accented ? ' christian-section' : ''}`}><p className="eyebrow">{label}</p><p>{text}</p></div>
}

function EvidenceList({ sources, returnTo, label = 'SOURCE REFERENCES' }: { sources: ScriptureSource[]; returnTo: string; label?: string }) {
  return (
    <div className="evidence-list">
      <p className="eyebrow">{label}</p>
      <div className="evidence-grid">{sources.map((source) => <div className="evidence-item" key={source.id}>
        <div className="evidence-top"><SourceLink source={source} returnTo={returnTo} />{source.speakerLabel && <span className="speaker-label">Speaker: {source.speakerLabel}</span>}</div>
        <p className={`scripture-quote ${source.speakerKind && ['jesus', 'divine', 'angel'].includes(source.speakerKind) ? `speaker-${source.speakerKind}` : ''}`}><QuotedText source={source} /></p>
        <Link className="evidence-open-reader" to={readerHref(source, returnTo)}>Open in Bible Reader <span aria-hidden="true">↗</span></Link>
        <span className="edition-label">{source.edition}</span>
      </div>)}</div>
    </div>
  )
}

function QuotedText({ source }: { source: ScriptureSource }) {
  const colorable = source.speakerKind === 'jesus' || source.speakerKind === 'divine' || source.speakerKind === 'angel'
  const segments = source.directSpeech?.filter(Boolean).sort((a, b) => b.length - a.length) ?? []
  if (!colorable || segments.length === 0) return <>{source.text}</>
  const matches: { start: number; end: number; text: string }[] = []
  for (const speech of segments) {
    const start = source.text.indexOf(speech)
    if (start >= 0 && !matches.some((match) => start < match.end && start + speech.length > match.start)) matches.push({ start, end: start + speech.length, text: speech })
  }
  matches.sort((a, b) => a.start - b.start)
  const output: ReactNode[] = []
  let cursor = 0
  for (const match of matches) {
    if (match.start > cursor) output.push(source.text.slice(cursor, match.start))
    output.push(<span className={`spoken-text speaker-${source.speakerKind}`} key={`${source.id}-${match.start}`}>{match.text}</span>)
    cursor = match.end
  }
  if (cursor < source.text.length) output.push(source.text.slice(cursor))
  return <>{output}</>
}

function TopicsPage() {
  return <div className="content-page">
    <PageHeading eyebrow="02 / BROWSE" title="Topics" description="Choose a thread and follow it through the primary text, a named Christian tradition, and this site’s reading." />
    <div className="topic-grid topic-grid-page">{topics.map((topic) => <TopicCard key={topic.slug} topic={topic} />)}</div>
    <section className="comparison-template" id="comparative-template">
      <div className="template-heading"><p className="eyebrow">FUTURE TOPIC TEMPLATE · UNREVIEWED</p><h2>The Qur’an and Earlier Sources</h2><p>This interface is ready for a later, source-by-source study. No Qur’an, Hadith, or borrowing claim is seeded in Phase 1.</p></div>
      <div className="template-grid">
        <TemplateField number="01" title="Paired references" text="Show each primary text with its work, location, edition, language, and provenance." />
        <TemplateField number="02" title="Chronology" text="Give dates only where evidence supports them; mark disputed chronologies plainly." />
        <TemplateField number="03" title="What agrees or differs" text="Name the specific doctrinal or textual agreement and contradiction being examined." />
        <TemplateField number="04" title="Assessment status" text="Separate doctrinal disagreement from a historical borrowing claim. Label unresolved cases as disputed." />
      </div>
      <p className="respect-note">Critique texts and doctrines. Do not generalize about Muslims as a group.</p>
    </section>
  </div>
}

function TemplateField({ number, title, text }: { number: string; title: string; text: string }) {
  return <div className="template-field"><span>{number}</span><div><h3>{title}</h3><p>{text}</p></div></div>
}

function TopicDetailPage() {
  const { slug } = useParams()
  const topic = topics.find((item) => item.slug === slug)
  const location = useLocation()
  if (!topic) return <NotFound />
  const sources = topic.sourceIds.map((id) => getSourceById(id)).filter((source): source is ScriptureSource => Boolean(source))
  const answer = reviewedAnswers.find((item) => item.id === topic.slug)
  const returnTo = `${location.pathname}${location.search}`
  return <div className="content-page">
    <Link className="back-link" to="/topics">← All topics</Link>
    <PageHeading eyebrow={`${topic.number} / TOPIC`} title={topic.title} description={topic.summary} />
    <div className="topic-question"><p className="eyebrow">START HERE</p><p>{topic.question}</p>{answer && <Link className="text-link" to={`/?q=${encodeURIComponent(answer.prompts[0].replace(/^./, (char) => char.toUpperCase()))}`}>Ask this question <span aria-hidden="true">↗</span></Link>}</div>
    <div className="answer-columns topic-reading-columns">
      <AnswerSection label="WHAT THE SOURCE SAYS" text={topic.sourceSays} />
      <AnswerSection label="A CHRISTIAN TRADITION" text={topic.traditionSays} />
      <AnswerSection label="THIS SITE’S CHRISTIAN READING" text={topic.christianReading} accented />
    </div>
    <EvidenceList sources={sources} returnTo={returnTo} label="PRIMARY PASSAGES · OPEN ANY REFERENCE" />
    {topic.slug === 'galatians-test' && <p className="context-note">Method note: Galatians 1:8–9 establishes a doctrinal test in Paul’s argument; it does not independently establish a later text’s historical dependence on an earlier source.</p>}
  </div>
}

function SourcesPage() {
  const [filter, setFilter] = useState('')
  const location = useLocation()
  const returnTo = `${location.pathname}${location.search}`
  const visibleSources = scriptureSources.filter((source) => `${source.location} ${source.text} ${source.speakerLabel ?? ''} ${source.keywords.join(' ')}`.toLowerCase().includes(filter.toLowerCase()))
  return <div className="content-page">
    <PageHeading eyebrow="03 / PRIMARY TEXT" title="Sources" description="A small, curated source collection. Each record keeps its text, edition, language, location, speaker, and provenance together." />
    <p><Link to="/topics">Browse research topics</Link></p>
    <section className="source-record-list" aria-label="Study collections">
      <article className="source-record"><h2>BHSA · Hebrew Bible</h2><p>Text-Fabric v3 includes Hebrew and Aramaic. The reviewed English word study covers Deuteronomy 6:4.</p><Link to="/reader?ref=deuteronomy-6-4&translation=webp&interlinear=1">Open word study</Link> · <Link to="/sources/originals?edition=bhsa">Read BHSA</Link></article>
      <article className="source-record"><h2>N1904 · Greek New Testament</h2><p>The reviewed word study covers John 1:1.</p><Link to="/reader?ref=john-1-1&translation=webp&interlinear=1">Open word study</Link> · <Link to="/sources/originals?edition=n1904">Read N1904</Link></article>
      <article className="source-record"><h2>Strong’s dictionaries</h2><p>Hebrew and Greek dictionary entries with reviewed links where available.</p><Link to="/lexicon">Open Lexicon</Link></article>
      <article className="source-record"><h2>Cross-references</h2><p>Related passages from OpenBible.info, accessible for the selected verse in the reader.</p><Link to="/reader#cross-references">Open Bible Reader</Link></article>
      <article className="source-record"><h2>Bible translations</h2><p>Compare available editions in the Bible Reader. KJV is the default.</p><Link to="/reader?translation=webp">Read WEBP</Link> · <Link to="/reader?translation=asv">Read ASV</Link></article>
    </section>
    <label className="filter-control"><span className="eyebrow">FILTER SOURCES</span><input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Try John 8:58, angel, or one…" /></label>
      <div className="source-record-list">{visibleSources.map((source) => <article className="source-record" key={source.id}>
      <div className="source-record-meta"><SourceLink source={source} returnTo={returnTo} /><span>{source.language} · {source.edition}</span></div>
      <p className={`scripture-quote ${source.speakerKind && ['jesus', 'divine', 'angel'].includes(source.speakerKind) ? `speaker-${source.speakerKind}` : ''}`}><QuotedText source={source} /></p>
        <div className="source-record-bottom"><span className="speaker-label">{source.speakerLabel ? `Speaker: ${source.speakerLabel}` : 'Speaker not identified'}</span><a href={source.provenance} target="_blank" rel="noreferrer">Provenance ↗</a>{['deuteronomy-6-4', 'john-1-1', 'john-8-58'].includes(source.id) && <Link to={readerHref(source, returnTo)}>Read ↗</Link>}</div>
    </article>)}</div>
    {visibleSources.length === 0 && <p className="empty-state">No source records match “{filter}”.</p>}
  </div>
}

function SourceDetailPage() {
  const { sourceId } = useParams()
  const source = sourceId ? getSourceById(sourceId) : undefined
  const location = useLocation()
  if (!source) return <NotFound />
  const from = new URLSearchParams(location.search).get('from')
  const returnTo = from?.startsWith('/') ? from : '/sources'
  return <div className="content-page source-detail-page">
    <Link className="back-link" to={returnTo}>← {returnTo.includes('?q=') ? 'Return to your answer' : 'Return to previous page'}</Link>
    <PageHeading eyebrow="SOURCE RECORD / SCRIPTURE" title={source.location} description={`${source.work} · ${source.edition}`} />
    <article className="source-detail-card">
      <p className="eyebrow">EXACT SOURCE TEXT · {source.language.toUpperCase()}</p>
      {source.speakerLabel && <p className="speaker-label detail-speaker">Speaker: {source.speakerLabel}</p>}
      <blockquote className={`detail-quote ${source.speakerKind && ['jesus', 'divine', 'angel'].includes(source.speakerKind) ? `speaker-${source.speakerKind}` : ''}`}><QuotedText source={source} /></blockquote>
      <dl className="metadata-grid">
        <div><dt>Work</dt><dd>{source.work}</dd></div><div><dt>Location</dt><dd>{source.location}</dd></div>
        <div><dt>Edition / translation</dt><dd>{source.edition}</dd></div><div><dt>Language</dt><dd>{source.language}</dd></div>
        <div><dt>Stable record ID</dt><dd><code>{source.id}</code></dd></div><div><dt>Provenance</dt><dd><a href={source.provenance} target="_blank" rel="noreferrer">Open source edition ↗</a></dd></div>
      </dl>
      <p className="source-integrity-note">The source text is stored separately from the site’s commentary. Colour indicates a confidently attributed direct speech segment; speaker names are also written out.</p>
      {['deuteronomy-6-4', 'john-1-1', 'john-8-58'].includes(source.id) && <Link className="button button-red source-reader-button" to={readerHref(source, `${location.pathname}${location.search}`)}>Read this verse <span aria-hidden="true">↗</span></Link>}
    </article>
  </div>
}

const languages: (LexiconLanguage | 'Arabic')[] = ['English', 'Greek', 'Hebrew', 'Arabic']

function LexiconPage() {
  const [fullDictionary, setFullDictionary] = useState<StudyLexiconEntry[]>()
  const [dictionaryError, setDictionaryError] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    fetch(strongDictionariesUrl, { signal: controller.signal }).then(response => {
      if (!response.ok) throw new Error('Dictionary download failed')
      return response.json() as Promise<StudyLexiconEntry[]>
    }).then(setFullDictionary).catch(() => {
      if (!controller.signal.aborted) setDictionaryError(true)
    })
    return () => controller.abort()
  }, [])
  const [searchParams] = useSearchParams()
  const initialQuery = searchParams.get('q') ?? ''
  const initialLanguage: (typeof languages)[number] = /^g\d+/i.test(initialQuery) ? 'Greek' : /^h\d+/i.test(initialQuery) ? 'Hebrew' : 'English'
  const [active, setActive] = useState<(typeof languages)[number]>(initialLanguage)
  const [filter, setFilter] = useState(initialQuery)
  const entries = lexiconEntries.filter((entry) => entry.language === active && `${entry.term} ${entry.transliteration ?? ''} ${entry.gloss} ${entry.note}`.toLowerCase().includes(filter.toLowerCase()))
  const dictionaryEntries = active === 'Arabic' ? [] : searchStudyLexicon(filter, active, fullDictionary)
  const dictionarySource = (sourceId: string) => studyData.sources.find((source) => source.id === sourceId)
  const passageIdForReference = (reference: string) => studyData.passages.find((passage) => passage.reference === reference)?.id
  return <div className="content-page">
    <PageHeading eyebrow="06 / WORD STUDY" title="Lexicon" description="Search the supplied Strong dictionary subset by number, lemma, or transliteration. Source definitions and site notes are kept in separate sections." />
    <div className="language-tabs" role="tablist" aria-label="Lexicon language">
      {languages.map((language) => <button key={language} type="button" role="tab" aria-selected={active === language} className={active === language ? 'active' : ''} onClick={() => { setActive(language); setFilter('') }}>{language}<span>{language === 'Arabic' ? 'READY' : (lexiconEntries.filter((entry) => entry.language === language).length + studyData.lexiconEntries.filter((entry) => entry.language === language).length).toString().padStart(2, '0')}</span></button>)}
    </div>
    {active === 'Arabic' ? <section className="arabic-placeholder"><span className="eyebrow">ARABIC / PREPARED FOR LATER</span><h2>No Arabic entries published</h2><p>The interface is ready for Arabic source records and lexicon entries after review. Nothing has been imported or inferred for this language.</p></section> : <>
      <label className="filter-control"><span className="eyebrow">SEARCH {active.toUpperCase()}</span><input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder={active === 'English' ? 'Find an English note…' : 'Search Strong’s number, lemma, or transliteration…'} /></label>
      {dictionaryError && <p role="status">The full Strong’s dictionaries could not load. Linked study entries remain available.</p>}
      {dictionaryEntries.length > 0 && <section className="lexicon-source-section"><div className="section-title-row"><div><p className="eyebrow">SOURCE DICTIONARY RECORDS</p><h2>{active} · Strong’s dictionary</h2></div><span className="lexicon-result-count">{dictionaryEntries.length.toString().padStart(2, '0')} RECORDS{dictionaryEntries.length > 50 ? " · FIRST 50 SHOWN" : ""}</span></div><div className="lexicon-list">{dictionaryEntries.slice(0, 50).map((entry) => {
        const source = dictionarySource(entry.sourceRecordId)
        return <article className="lexicon-entry" key={entry.id}>
          <div className="lexicon-term"><span>{entry.language} · STRONG’S</span><h2 lang={entry.language === 'Greek' ? 'el' : 'he'} dir={entry.language === 'Hebrew' ? 'rtl' : 'ltr'}>{entry.lemma ?? 'Lemma not supplied'}</h2>{entry.transliteration && <p>{entry.transliteration}</p>}<p className="lexicon-strong-number">{entry.strongNumber}</p></div>
          <div className="lexicon-body"><p className="lexicon-gloss">{entry.definition || 'No definition supplied for this entry.'}</p>{entry.derivation && <p><strong>Source note:</strong> {entry.derivation}</p>}<div className="lexicon-meta"><span>{entry.pilotVerseReferences?.length ? <>Pilot references: {entry.pilotVerseReferences.map((reference) => { const passageId = passageIdForReference(reference); return passageId ? <Link key={reference} to={`/reader?translation=webp&ref=${passageId}`}>{reference} </Link> : <span key={reference}>{reference} </span> })}</> : 'No unambiguous verse link in the loaded pilot'}</span>{source && <a href={source.provenance} target="_blank" rel="noreferrer">{source.work} · source ↗</a>}</div></div>
        </article>
      })}</div></section>}
      {entries.length > 0 && <section className="lexicon-source-section lexicon-editorial-section"><div className="section-title-row"><div><p className="eyebrow">SITE NOTES · PHASE ONE</p><h2>{active} · curated commentary</h2></div></div><div className="lexicon-list">{entries.map((entry) => <article className="lexicon-entry" key={entry.id}>
        <div className="lexicon-term"><span>{entry.language}</span><h2 lang={entry.language === 'Greek' ? 'el' : entry.language === 'Hebrew' ? 'he' : 'en'} dir={entry.language === 'Hebrew' ? 'rtl' : 'ltr'}>{entry.term}</h2>{entry.transliteration && <p>{entry.transliteration}</p>}</div>
        <div className="lexicon-body"><p className="lexicon-gloss">{entry.gloss}</p><p>{entry.note}</p><div className="lexicon-meta"><span>References: {entry.references.map((reference) => <span key={reference}>{reference} </span>)}</span><a href={entry.sourceUrl} target="_blank" rel="noreferrer">{entry.sourceLabel} ↗</a></div></div>
      </article>)}</div></section>}
      {entries.length === 0 && dictionaryEntries.length === 0 && <p className="empty-state">No {active.toLowerCase()} entries match “{filter}”.</p>}
    </>}
    <p className="lexicon-caution">Lexicon entries are reference aids, not standalone proofs for a doctrinal conclusion.</p>
  </div>
}

function NotFound() {
  return <div className="content-page not-found"><p className="eyebrow">404 / NO RECORD</p><h1>That page isn’t in this study.</h1><Link className="button button-red" to="/ask">Return to Ask</Link></div>
}

export default function App() {
  const location = useLocation()
  const legacyQuestionLink = location.pathname === '/' && new URLSearchParams(location.search).has('q')
  if (location.pathname === '/' && !legacyQuestionLink) return <LandingPage />

  if (location.pathname === '/ask') return <AskPage />

  return <StudyWorkspace><Routes>
    <Route path="/" element={<Navigate to={`/ask${location.search}`} replace />} />
    <Route path="/topics" element={<TopicsPage />} />
    <Route path="/topics/:slug" element={<TopicDetailPage />} />
    <Route path="/sources" element={<SourcesPage />} />
    <Route path="/sources/originals" element={<OriginalTexts />} />
    <Route path="/sources/:sourceId" element={<SourceDetailPage />} />
    <Route path="/reader" element={<ReaderPage />} />
    <Route path="/lexicon" element={<LexiconPage />} />
    <Route path="*" element={<NotFound />} />
  </Routes></StudyWorkspace>
}
