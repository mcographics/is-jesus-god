import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { labelFor, passageHref, readerEditions } from '../lib/research'
import type { TranslationGroup, TranslationUpdate } from '../lib/translationSearch.worker'

export default function TranslationSearch({ query }: { query: string }) {
  const path = useLocation()
  const worker = useRef<Worker | undefined>(undefined)
  const [edition, setEdition] = useState('all')
  const [report, setReport] = useState<{ finished: number; total: number; groups: TranslationGroup[]; unavailable: string[]; running: boolean }>()
  const [error, setError] = useState(false)
  useEffect(() => () => worker.current?.terminate(), [])

  function search() {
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

  return <details className="translation-search">
    <summary>Search Bible translations</summary>
    <p>Compare passages behind the latest question. The site downloads the selected Bible text and searches it in your browser.</p>
    <div className="translation-controls">
      <label>Search scope <select value={edition} onChange={event => { setEdition(event.target.value); setReport(undefined); setError(false) }} disabled={report?.running}>
        <option value="all">All {readerEditions.length} editions</option>
        {readerEditions.map(entry => <option key={entry.translationId} value={entry.translationId}>{entry.abbreviation} · {entry.edition}</option>)}
      </select></label>
      <button type="button" className="button button-quiet" onClick={search} disabled={report?.running}>Find verses</button>
      {report?.running && <button type="button" className="button button-quiet" onClick={() => {
        worker.current?.terminate()
        worker.current = undefined
        setReport(current => current && { ...current, running: false })
      }}>Stop</button>}
    </div>
    {error && <p role="alert">The comparison could not run in this browser. The conversation’s Scripture results are still available.</p>}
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
  </details>
}
