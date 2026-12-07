import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { labelFor, loadBible, quoteFor, synthesize, type BibleDataset, type Citation } from '../lib/research'
import ResearchPanel, { PassageQuote } from './ResearchPanel'

import { readThreads, storageKey } from '../lib/conversations'

export default function ConversationPage({ sidebar }: { sidebar: (history: { id: string; label: string }[]) => ReactNode }) {
  const [params, setParams] = useSearchParams()
  const [threads, setThreads] = useState(readThreads)
  const [input, setInput] = useState('')
  const [bible, setBible] = useState<BibleDataset>()
  const [error, setError] = useState(false)
  const [copyStatus, setCopyStatus] = useState('')
  const [panel, setPanel] = useState<{ citation: Citation; group?: string }>()
  const query = params.get('q')?.trim()
  const thread = threads.find(item => item.id === params.get('conversation'))
  const questions = useMemo(() => thread?.questions ?? (query ? [query] : []), [thread, query])
  const answers = useMemo(() => bible ? questions.map((question, index) => synthesize(bible, question, questions[index - 1])) : [], [bible, questions])

  useEffect(() => {
    if (!questions.length) return
    let active = true
    loadBible().then(value => { if (active) { setBible(value); setError(false) } }).catch(() => { if (active) setError(true) })
    return () => { active = false }
  }, [questions.length])

  function submit(event: FormEvent) {
    event.preventDefault()
    const question = input.trim()
    if (!question) return
    const id = thread?.id ?? crypto.randomUUID()
    const updated = [{ id, questions: [...questions, question] }, ...threads.filter(item => item.id !== id)].slice(0, 40)
    setThreads(updated)
    try { localStorage.setItem(storageKey, JSON.stringify(updated)) } catch { /* Current session remains usable. */ }
    setInput('')
    setCopyStatus('')
    setParams({ conversation: id })
    requestAnimationFrame(() => document.querySelector('.chat-composer')?.scrollIntoView({ block: 'end' }))
  }

  async function copy(index: number) {
    if (!bible) return
    const text = answers[index].map(section => [section.heading, section.text, ...section.citations.map(citation => `${labelFor(citation)} (${bible.edition}): ${quoteFor(bible, citation)}`)].filter(Boolean).join('\n')).join('\n\n')
    try { await navigator.clipboard.writeText(text); setCopyStatus('Response copied.') }
    catch { setCopyStatus('Copy failed. You can select and copy the response text.') }
  }

  return <div className="research conversation-shell">
    {sidebar(threads.filter(item => item.questions.length).map(item => ({ id: item.id, label: item.questions[0] })))}
    <main className={`research-main conversation-main${questions.length ? '' : ' conversation-empty'}`}>
      {!questions.length && <h1>Ask a question</h1>}
      {questions.length > 0 && <div className="conversation-column">
        <h1 className="sr-only">Scripture research conversation</h1>
        {questions.map((question, index) => <section key={index} className="conversation-turn">
          <p className="research-bubble">{question}</p>
          {error ? <p role="alert">The Scripture dataset could not load. Reload to try again.</p> : !bible ? <p role="status">Finding Scripture…</p> :
            answers[index].length ? <>
              {answers[index].map(section => <section key={section.heading}>
                <h2>{section.heading}</h2>{section.text && <p>{section.text}</p>}{section.attribution && <p><a className="citation-button" href={section.attribution.url}>{section.attribution.label}</a></p>}
                {section.citations.map(citation => <figure key={labelFor(citation)}>
                  <PassageQuote bible={bible} citation={citation} onWord={group => setPanel({ citation, group })} />
                  <figcaption><button className="citation-button" onClick={() => setPanel({ citation })}>{labelFor(citation)}</button> · {bible.edition}</figcaption>
                </figure>)}
              </section>)}
              <button className="citation-button" onClick={() => void copy(index)}>Copy response</button>
            </> : <p>I couldn’t find enough Scripture evidence to answer this. Try a passage reference or a more specific biblical term.</p>}
        </section>)}
        <p role="status">{copyStatus}</p>
      </div>}
      <div className="chat-composer">
        <form className="ask-form" onSubmit={submit} role="search">
          <input type="search" aria-label="Ask a question" value={input} onChange={event => setInput(event.target.value)} placeholder={questions.length ? 'Ask a follow-up…' : 'Ask about Scripture…'} required />
          <button className="button button-red" type="submit" aria-label="Search">↑</button>
        </form>
        <p>Scripture research · <Link to="/sources">Sources and editions</Link></p>
      </div>
      {panel && bible && <ResearchPanel bible={bible} citation={panel.citation} initialGroup={panel.group} onClose={() => setPanel(undefined)} />}
    </main>
  </div>
}
