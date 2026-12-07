import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import CrossReferences from './CrossReferences'
import { chapterFor, labelFor, loadBible, passageHref, quoteFor, readerEditions, sourceFor, type BibleDataset, type Citation } from '../lib/research'
import { getDictionaryEntry, getStudyPassage, getStudySource } from '../lib/study'

export function PassageQuote({ bible, citation, onWord }: {
  bible: BibleDataset; citation: Citation; onWord?: (group: string) => void
}) {
  const quote = quoteFor(bible, citation)
  if (!quote) return null
  const source = sourceFor(citation)
  const study = source && getStudyPassage(source.id)
  const links = bible.translationId === 'webp' && onWord
    ? (study?.alignmentGroups ?? []).flatMap(group => group.english.filter(span => quote.slice(span.start, span.end) === span.text).map(span => ({ ...span, group: group.id }))).sort((a, b) => a.start - b.start)
    : []
  const breaks = new Set([0, quote.length, ...links.flatMap(link => [link.start, link.end])])
  const speech = source?.directSpeech?.flatMap(text => {
    const start = quote.indexOf(text)
    return start < 0 ? [] : [{ start, end: start + text.length }]
  }) ?? []
  speech.forEach(range => { breaks.add(range.start); breaks.add(range.end) })
  const offsets = [...breaks].sort((a, b) => a - b)
  return <blockquote>{offsets.slice(0, -1).map((start, index) => {
    const end = offsets[index + 1]
    const link = links.find(item => item.start <= start && item.end >= end)
    const kind = speech.some(range => range.start <= start && range.end >= end) ? source?.speakerKind : undefined
    const className = kind === 'jesus' ? 'study-jesus' : kind === 'angel' ? 'study-angel' : undefined
    return link ? <button className={`study-word ${className ?? ''}`} key={start} onClick={() => onWord?.(link.group)}>{quote.slice(start, end)}</button>
      : <span key={start} className={className}>{quote.slice(start, end)}</span>
  })}</blockquote>
}

export default function ResearchPanel({ bible, citation: origin, initialGroup, onClose }: {
  bible: BibleDataset; citation: Citation; initialGroup?: string; onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [trail, setTrail] = useState<Citation[]>([])
  const citation = trail.at(-1) ?? origin
  const [group, setGroup] = useState(initialGroup)
  const [comparison, setComparison] = useState('')
  const [compareEdition, setCompareEdition] = useState(bible.translationId === 'asv' ? 'webp' : 'asv')
  const location = useLocation()
  const source = sourceFor(citation)
  const study = source && getStudyPassage(source.id)
  const alignment = study?.alignmentGroups?.find(item => item.id === group)
  const tokens = study?.tokens.filter(token => alignment?.tokenIds.includes(token.id)) ?? []
  const bookIndex = bible.books.findIndex(book => book.name === citation.book)
  const chapter = chapterFor(bible, citation)
  const verseIndex = chapter?.verses.findIndex(verse => verse.number === citation.verse) ?? -1
  const context = verseIndex >= 0 ? chapter?.verses.slice(Math.max(0, verseIndex - 2), verseIndex + 3) : []
  const from = location.pathname + location.search

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  function openCrossReference(next: Citation) {
    setGroup(undefined)
    setComparison('')
    setTrail(current => [...current, next])
    dialog.current?.scrollTo({ top: 0 })
  }

  async function compare() {
    try {
      const other = await loadBible(compareEdition)
      setComparison(`${other.edition}: ${quoteFor(other, citation) ?? 'Verse text unavailable under this numbering.'}`)
    } catch { setComparison('The comparison edition could not load.') }
  }

  return <dialog ref={dialog} className="context-panel" onCancel={onClose} aria-labelledby="context-heading">
    <header><h2 id="context-heading">{labelFor(citation)}</h2><button type="button" onClick={onClose} aria-label="Close research panel">×</button></header>
    {trail.length > 0 && <button type="button" onClick={() => {
      setGroup(undefined)
      setComparison('')
      setTrail(current => current.slice(0, -1))
    }}>← Previous passage</button>}
    <p><a href={bible.sourcePage}>{bible.edition}</a>{source?.speakerLabel && <> · {source.speakerLabel}</>}</p>
    <PassageQuote bible={bible} citation={citation} onWord={setGroup} />
    {tokens.length > 0 && <section aria-label="Word study"><h3>Word study</h3>{tokens.map(token => {
      const entry = getDictionaryEntry(token)
      return <article key={token.id}><h4><bdi>{token.form}</bdi> {token.transliteration}</h4>
        <p>{token.strongNumber ?? 'Strong’s number unresolved'} {entry?.definition && <>· Lexical definition: {entry.definition}</>}</p>
        {entry?.derivation && <p>Derivation: {entry.derivation}</p>}
        <p>{Object.entries(token.morphology).map(([key, value]) => `${key}: ${value}`).join(' · ')}</p>
        {entry?.pilotVerseReferences?.length ? <p>Reviewed occurrences: {entry.pilotVerseReferences.join(', ')}</p> : null}
      </article>
    })}<p>Alignment: {alignment?.reviewNote}</p></section>}
    <details><summary>Surrounding verses · {citation.book} {citation.chapter}</summary>
      {context?.map(verse => <p key={verse.number}><strong>{verse.number}</strong> {verse.text || 'Text omitted in this edition.'}</p>)}
    </details>
    {study && <details><summary>Original-language text</summary><p dir={study.direction}>{study.exactText}</p><a href={getStudySource(study.sourceRecordId)?.provenance}>{study.edition}</a></details>}
    <p><Link to="/sources/originals">Browse original-language editions</Link> · <Link to="/lexicon">Look up a word</Link></p>
    <details><summary>Related Scripture</summary><CrossReferences onPreview={openCrossReference} books={bible.books} bookIndex={bookIndex} chapter={citation.chapter} verse={citation.verse} returnTo={from} edition={bible.translationId} /></details>
    <details><summary>Compare translations</summary><label>Comparison edition <select value={compareEdition} onChange={event => { setCompareEdition(event.target.value); setComparison('') }}>{readerEditions.filter(item => item.translationId !== bible.translationId).map(item => <option key={item.translationId} value={item.translationId}>{item.abbreviation}</option>)}</select></label> <button type="button" onClick={() => void compare()}>Load comparison</button>{comparison && <p>{comparison}</p>}</details>
    <p><Link to={passageHref(citation, from) + '&translation=' + bible.translationId}>Open in Bible Reader ↗</Link></p>
  </dialog>
}
