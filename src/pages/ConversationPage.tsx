import { useEffect, useMemo, useRef, useState, type FormEvent, type ChangeEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { labelFor, loadBible, quoteFor, synthesize, type BibleDataset, type Citation } from '../lib/research'
import ResearchPanel, { PassageQuote } from './ResearchPanel'
import TranslationSearch from './TranslationSearch'

import { activeThreadId, clearThreads, makeBackup, mergeBackup, newThreadId, readBackup, readThreads, setActiveThread, storageKey, writeThreads, type Thread } from '../lib/conversations'
import { downloadFile, makeWordTranscript } from '../lib/conversationExports'

export default function ConversationPage() {
  const [params, setParams] = useSearchParams()
  const [threads, setThreads] = useState(readThreads)
  const [input, setInput] = useState('')
  const [bible, setBible] = useState<BibleDataset>()
  const [error, setError] = useState(false)
  const [copyStatus, setCopyStatus] = useState('')
  const [historyStatus, setHistoryStatus] = useState('')
  const [exporting, setExporting] = useState(false)
  const transcript = useRef<HTMLDivElement>(null)
  const [panel, setPanel] = useState<{ citation: Citation; group?: string }>()
  const query = params.get('q')?.trim()
  const selectedId = params.get('conversation') ?? (query || params.has('new') ? '' : activeThreadId())
  const thread = threads.find(item => item.id === selectedId)
  const questions = useMemo(() => thread?.questions ?? (query ? [query] : []), [thread, query])
  const answers = useMemo(() => bible ? questions.map((question, index) => synthesize(bible, question, questions[index - 1])) : [], [bible, questions])

  useEffect(() => {
    if (!questions.length) return
    let active = true
    loadBible().then(value => { if (active) { setBible(value); setError(false) } }).catch(() => { if (active) setError(true) })
    return () => { active = false }
  }, [questions.length])

  useEffect(() => {
    function syncHistory(event: StorageEvent) {
      if (event.key === storageKey || event.key === null) setThreads(readThreads())
    }
    window.addEventListener('storage', syncHistory)
    return () => window.removeEventListener('storage', syncHistory)
  }, [])

  function newQuestion() {
    setInput('')
    setPanel(undefined)
    setCopyStatus('')
    setParams({ new: '1' })
  }

  function openThread(id: string) {
    setInput('')
    setPanel(undefined)
    setCopyStatus('')
    try { setActiveThread(id) } catch { /* Private mode may block persistence. */ }
    setParams({ conversation: id })
  }

  function persist(updated: Thread[], id: string) {
    setThreads(updated)
    try {
      writeThreads(updated)
      setActiveThread(id)
      return true
    } catch {
      setHistoryStatus('Could not save to this browser. Export a backup before leaving.')
      return false
    }
  }

  function exportBackup(all: boolean) {
    const selected = all ? threads : thread ? [thread] : []
    const blob = new Blob([makeBackup(selected, thread?.id)], { type: 'application/json' })
    downloadFile('scripture-session-backup.json', blob)
    setHistoryStatus('Session backup downloaded.')
  }

  async function exportWord() {
    if (!transcript.current || !bible || exporting) return
    setExporting(true)
    try {
      downloadFile('scripture-conversation.docx', await makeWordTranscript(transcript.current))
      setHistoryStatus('Word export started.')
    } catch { setHistoryStatus('Could not create the Word file. Try again or download a session backup.') }
    finally { setExporting(false) }
  }

  async function importBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      if (file.size > 10_000_000) throw new Error('Backup too large')
      const backup = mergeBackup(threads, readBackup(await file.text()))
      const saved = persist(backup.threads, backup.activeId)
      openThread(backup.activeId)
      if (saved) setHistoryStatus('Session restored. Your existing conversations were kept.')
    } catch { setHistoryStatus('That file is not a supported conversation backup (maximum 10 MB). Nothing was changed.') }
  }

  function clearHistory() {
    if (!window.confirm('Delete all saved conversations in this browser? This cannot be undone without a backup.')) return
    try {
      clearThreads()
      setThreads([])
      newQuestion()
      setHistoryStatus('Local chat history cleared.')
    } catch { setHistoryStatus('Could not clear local chat history.') }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    const question = input.trim()
    if (!question) return
    const id = thread?.id ?? newThreadId()
    const updated = [{ id, questions: [...questions, question] }, ...threads.filter(item => item.id !== id)]
    persist(updated, id)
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

  return <main className={`research-main conversation-main${questions.length ? '' : ' conversation-empty'}`}>
      <section className="chat-history" aria-label="Local conversation history">
        <div className="chat-history-heading">
          <h2>Conversations</h2>
          <button className="button button-quiet" type="button" onClick={newQuestion}>New question</button>
        </div>
        {threads.length > 0 ? <div className="chat-history-strip">{threads.map(item =>
          <button className="button button-quiet" type="button" key={item.id} aria-pressed={thread?.id === item.id} onClick={() => openThread(item.id)}>{item.questions[0]}</button>,
        )}</div> : <p>No saved conversations yet.</p>}
        <details className="chat-history-options">
          <summary>Export, import or clear history</summary>
          <p>Saved in this browser. Clearing site data deletes your conversations.</p>
          <div className="chat-history-actions">
            <button type="button" disabled={!questions.length || !bible || exporting} onClick={() => void exportWord()}>Download Word (.docx)</button>
            <button type="button" disabled={!thread} onClick={() => exportBackup(false)}>Download this session</button>
            <button type="button" disabled={!threads.length} onClick={() => exportBackup(true)}>Download all sessions</button>
            <label>Import session backup <input aria-label="Import session backup" type="file" accept=".json,application/json" onChange={event => void importBackup(event)} /></label>
            <button type="button" disabled={!threads.length} onClick={clearHistory}>Clear chat history</button>
          </div>
        </details>
        {historyStatus && <p role="status">{historyStatus}</p>}
      </section>
      {!questions.length && <div className="chat-start"><h1>Ask a question</h1><p>Explore Scripture and follow the citations. Answers come from the reviewed local collection.</p></div>}
      {questions.length > 0 && <div className="conversation-column" ref={transcript}>
        <h1 className="sr-only">Scripture research conversation</h1>
        {questions.map((question, index) => <section key={index} className="conversation-turn">
          <p className="research-bubble">{question}</p>
          {error ? <p role="alert">The Scripture dataset could not load. Reload to try again.</p> : !bible ? <p role="status">Finding Scripture…</p> :
            answers[index].length ? <>
              {answers[index].map(section => <section key={section.heading}>
                <h2>{section.heading}</h2>{section.text && <p>{section.text}</p>}{section.attribution && <p><a className="citation-button" href={section.attribution.url}>{section.attribution.label}</a></p>}
                {section.citations.map(citation => <figure key={labelFor(citation)}>
                  <PassageQuote bible={bible} citation={citation} onWord={group => setPanel({ citation, group })} />
                  <figcaption><button className="citation-button" data-export-href={'/reader?' + new URLSearchParams({ book: citation.book, chapter: String(citation.chapter), verse: citation.verse, translation: bible.translationId })} onClick={() => setPanel({ citation })}>{labelFor(citation)}</button> · {bible.edition}</figcaption>
                </figure>)}
              </section>)}
              <button className="citation-button" onClick={() => void copy(index)}>Copy response</button>
            </> : <p>I couldn’t find enough Scripture evidence to answer this. Try a passage reference or a more specific biblical term.</p>}
        </section>)}
        <p role="status">{copyStatus}</p>
      </div>}
      {questions.length > 0 && <TranslationSearch key={selectedId + ':' + questions.length + ':' + questions.at(-1)} query={questions.at(-1)!} answerEdition={bible?.translationId ?? 'webp'} citations={answers.at(-1)?.flatMap(answer => answer.citations) ?? []} />}
      <div className="chat-composer">
        <form className="ask-form" onSubmit={submit} role="search">
          <input type="search" aria-label="Ask a question" value={input} onChange={event => setInput(event.target.value)} placeholder={questions.length ? 'Ask a follow-up…' : 'Ask about Scripture…'} required />
          <button className="button button-red" type="submit" aria-label="Search">↑</button>
        </form>
        <p>Scripture research · <Link to="/sources">Sources and editions</Link></p>
      </div>
      {panel && bible && <ResearchPanel bible={bible} citation={panel.citation} initialGroup={panel.group} onClose={() => setPanel(undefined)} />}
    </main>
}
