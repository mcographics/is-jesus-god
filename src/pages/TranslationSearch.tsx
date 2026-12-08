import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { labelFor, loadBible, passageHref, quoteFor, readerEditions, type Citation } from '../lib/research'
import type { TranslationGroup, TranslationUpdate } from '../lib/translationSearch.worker'
import StudySearch from './StudySearch'

type CompareResult = { id: string; label: string; text?: string; failed?: boolean }

export default function TranslationSearch({ query, citations, answerEdition }: {
  query: string; citations: Citation[]; answerEdition: string
}) {
  const path = useLocation()
  const worker = useRef<Worker | undefined>(undefined)
  const [edition, setEdition] = useState('all')
  const [selectedVerse, setSelectedVerse] = useState('')
  const uniqueCitations = [...new Map(citations.map(citation => [labelFor(citation), citation])).values()]
  const verse = uniqueCitations.find(citation => labelFor(citation) === selectedVerse) ?? uniqueCitations[0]
  const [compareFrom, setCompareFrom] = useState(answerEdition)
  const [compareTo, setCompareTo] = useState(answerEdition === 'kjv' ? 'asv' : 'kjv')
  const [comparison, setComparison] = useState<{ verse: Citation; rows: CompareResult[] }>()
  const [comparing, setComparing] = useState(false)
  const [report, setReport] = useState<{ finished: number; total: number; groups: TranslationGroup[]; unavailable: string[]; running: boolean }>()
  const [error, setError] = useState(false)
  useEffect(() => () => worker.current?.terminate(), [])

  function search() {
    setComparison(undefined)
    worker.current?.terminate()
    setError(false)
    setReport({ finished: 0, total: edition === 'all' ? readerEditions.length : 1, groups: [], unavailable: [], running: true })
    try {
      const active = new Worker(new URL('../lib/translationSearch.worker.ts', import.meta.url), { type: 'module' })
      worker.current = active
      active.onmessage = ({ data }: MessageEvent<TranslationUpdate>) => {
        if (worker.current !== active) return
        const { group, unavailable, finished, total } = data
        setReport(current => current && ({
          finished, total, running: finished < total,
          groups: group ? [...current.groups, group] : current.groups,
          unavailable: unavailable ? [...current.unavailable, unavailable] : current.unavailable,
        }))
        if (finished === total) active.terminate()
      }
      active.onerror = () => {
        if (worker.current !== active) return
        active.terminate()
        setError(true)
        setReport(current => current && { ...current, running: false })
      }
      active.postMessage({ id: 1, query, edition })
    } catch {
      setError(true)
      setReport(current => current && { ...current, running: false })
    }
  }

  async function compare() {
    if (!verse || compareFrom === compareTo || comparing) return
    setComparison(undefined)
    setReport(undefined)
    setError(false)
    setComparing(true)
    const rows = await Promise.all([compareFrom, compareTo].map(async id => {
      const label = readerEditions.find(item => item.translationId === id)?.abbreviation ?? id.toUpperCase()
      try { return { id, label, text: quoteFor(await loadBible(id), verse) } }
      catch { return { id, label, failed: true } }
    }))
    setComparison({ verse, rows })
    setComparing(false)
  }

  return <details className="translation-search">
    <summary>Search Bible translations</summary>
    <p>Compare passages behind the latest question. Search results, comparison, and study sources run in this browser.</p>
    <div className="translation-controls">
      <label>Search scope <select value={edition} onChange={event => { setEdition(event.target.value); setReport(undefined); setError(false) }} disabled={report?.running}>
        <option value="all">All {readerEditions.length} editions</option>
        {readerEditions.map(entry => <option key={entry.translationId} value={entry.translationId}>{entry.abbreviation} · {entry.edition}</option>)}
      </select></label>
      <button type="button" className="button button-quiet" onClick={search} disabled={report?.running || comparing}>Find verses</button>
      {report?.running && <button type="button" className="button button-quiet" onClick={() => {
        worker.current?.terminate()
        worker.current = undefined
        setReport(current => current && { ...current, running: false })
      }}>Stop</button>}
    </div>
    {verse && <div className="translation-compare">
      <div className="translation-controls">
        <label>Verse to compare <select value={labelFor(verse)} onChange={event => { setSelectedVerse(event.target.value); setComparison(undefined) }} disabled={comparing}>
          {uniqueCitations.map(citation => <option key={labelFor(citation)}>{labelFor(citation)}</option>)}
        </select></label>
        <label>First translation <select value={compareFrom} onChange={event => { setCompareFrom(event.target.value); setComparison(undefined) }} disabled={comparing}>
          {readerEditions.map(entry => <option key={entry.translationId} value={entry.translationId} disabled={entry.translationId === compareTo}>{entry.abbreviation}</option>)}
        </select></label>
        <label>Second translation <select value={compareTo} onChange={event => { setCompareTo(event.target.value); setComparison(undefined) }} disabled={comparing}>
          {readerEditions.map(entry => <option key={entry.translationId} value={entry.translationId} disabled={entry.translationId === compareFrom}>{entry.abbreviation}</option>)}
        </select></label>
        <button className="button button-red" type="button" onClick={() => void compare()} disabled={comparing || report?.running}>Compare</button>
      </div>
      {comparing && <p role="status">Loading the verse in both translations…</p>}
      {comparison && <section aria-label="Translation comparison">
        <h2>{labelFor(comparison.verse)} across translations</h2>
        <div className="translation-compare-grid">
          {comparison.rows.map(row => <article key={row.id}>
            <h3>{row.label}</h3>
            {row.text ? <>
              <blockquote>{row.text}</blockquote>
              <Link to={passageHref(comparison.verse, path.pathname + path.search) + '&translation=' + row.id}>Read {row.label} in context</Link>
            </> : <p>{row.failed ? 'This translation could not load.' : 'This edition does not have text at this reference.'}</p>}
          </article>)}
        </div>
      </section>}
    </div>}
    {error && <p role="alert">The translation search could not run in this browser. The conversation’s Scripture results are still available.</p>}
    {report && !error && <>
      <p role="status">Searched {report.finished} of {report.total} editions{report.running ? '…' : '.'}</p>
      {report.unavailable.length > 0 && <p>Could not load: {report.unavailable.join(', ')}.</p>}
      {!report.running && report.finished === report.total && !report.groups.length && <p>No matching verses in the available editions.</p>}
      <div className="translation-matches">{report.groups.map(group => <section key={group.id} aria-label={group.label + ' matching verses'}>
        <h2>{group.label}</h2>
        {group.hits.map(({ citation, text }) => <figure key={labelFor(citation)}>
          <blockquote>{text}</blockquote>
          <figcaption><Link to={passageHref(citation, path.pathname + path.search) + '&translation=' + group.id}>{labelFor(citation)} · {group.label}</Link></figcaption>
        </figure>)}
      </section>)}</div>
    </>}
    <StudySearch query={query} />
  </details>
}
