import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import './StudySearch.css'
import type { StudyGroup, StudyReport, StudyScope } from '../lib/studySearch'

const scopes: { id: StudyScope; label: string }[] = [
  { id: 'all', label: 'All study sources' },
  { id: 'bhsa', label: 'BHSA · Hebrew and Aramaic' },
  { id: 'n1904', label: 'N1904 · Greek' },
  { id: 'strongs', label: 'Strong’s dictionaries' },
  { id: 'crossrefs', label: 'Cross-references' },
]

type Report = { groups: StudyGroup[]; unavailable: string[]; running: boolean }

export default function StudySearch({ query }: { query: string }) {
  const path = useLocation()
  const [input, setInput] = useState(query.slice(0, 160))
  const [scope, setScope] = useState<StudyScope>('all')
  const [report, setReport] = useState<Report>()
  const [error, setError] = useState(false)
  const worker = useRef<Worker | undefined>(undefined)
  const searchId = useRef(0)
  useEffect(() => () => worker.current?.terminate(), [])

  function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!input.trim() || report?.running) return
    setError(false)
    setReport({ groups: [], unavailable: [], running: true })
    const id = ++searchId.current
    try {
      if (!worker.current) {
        const active = new Worker(new URL('../lib/studySearch.worker.ts', import.meta.url), { type: 'module' })
        worker.current = active
        active.onmessage = ({ data }: MessageEvent<StudyReport>) => {
          if (worker.current !== active || data.id !== searchId.current) return
          setReport(current => current && ({
            groups: data.group.hits.length ? [...current.groups, data.group] : current.groups,
            unavailable: data.unavailable ? [...current.unavailable, data.group.label] : current.unavailable,
            running: !data.done,
          }))
        }
        active.onerror = () => {
          if (worker.current !== active) return
          active.terminate()
          worker.current = undefined
          setError(true)
          setReport(undefined)
        }
      }
      worker.current.postMessage({ id, query: input, scope, returnTo: path.pathname + path.search })
    } catch {
      worker.current?.terminate()
      worker.current = undefined
      setError(true)
      setReport(undefined)
    }
  }

  return <section className="study-source-search translation-compare" aria-labelledby="study-search-heading">
    <h2 id="study-search-heading">Search study sources</h2>
    <p>Look up a passage, a Hebrew or Greek word, or a Strong’s number such as G3056. Cross-references use a passage such as John 1:1. Results show up to 24 matches per source.</p>
    <form className="translation-controls" onSubmit={start}>
      <label className="study-source-query">Study search term
        <input type="search" value={input} onChange={event => setInput(event.target.value)} required maxLength={160} disabled={report?.running}/>
      </label>
      <label>Study source <select value={scope} onChange={event => { setScope(event.target.value as StudyScope); setReport(undefined); setError(false) }} disabled={report?.running}>
        {scopes.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
      </select></label>
      <button type="submit" className="button button-quiet" disabled={!input.trim() || report?.running}>Find study results</button>
      {report?.running && <button type="button" className="button button-quiet" onClick={() => {
        worker.current?.terminate()
        worker.current = undefined
        setReport(undefined)
      }}>Stop study search</button>}
    </form>
    {error && <p role="alert">Study search could not run in this browser. The translation search and Reader are separate.</p>}
    {report && <p role="status">{report.running ? 'Searching study sources…' :
      report.groups.length ? 'Study search complete.' : report.unavailable.length ? 'No matches in the available sources.' : 'No matching study results.'}</p>}
    {!!report?.unavailable.length && <p role="alert">Could not load: {report.unavailable.join(', ')}.</p>}
    {report?.groups.length ? <div className="translation-matches">
      {[...report.groups].sort((a, b) => scopes.findIndex(item => item.id === a.source) - scopes.findIndex(item => item.id === b.source)).map(group =>
        <section key={group.source} aria-label={group.label + ' results'}>
          <h3>{group.label}</h3>
          {group.source === 'crossrefs' && <p><a href="https://www.openbible.info/labs/cross-references/">OpenBible.info</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> · Related verses shown in WEBP</p>}
          {group.source === 'bhsa' && <p><a href="https://doi.org/10.17026/dans-z6y-skyh">ETCBC BHSA source</a> · <a href="https://creativecommons.org/licenses/by-nc/4.0/">CC BY-NC 4.0</a></p>}
          {group.source === 'n1904' && <p><a href="https://doi.org/10.5281/zenodo.13117911">CBLC N1904 source</a> · <a href={import.meta.env.BASE_URL + 'n1904-license.txt'}>MIT license</a></p>}
          {group.hits.map(hit => <figure key={hit.href + hit.description}>
            {hit.text && <blockquote lang={hit.language} dir={hit.language === 'he' ? 'rtl' : undefined}>{hit.text}</blockquote>}
            <figcaption><Link to={hit.href}><bdi>{hit.title}</bdi></Link>{hit.description && <> · {hit.description}</>}</figcaption>
          </figure>)}
        </section>)}
    </div> : null}
  </section>
}
