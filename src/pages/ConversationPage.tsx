import { useEffect, useEffectEvent, useMemo, useRef, useState, type FormEvent, type ChangeEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { labelFor, loadBible, quoteFor, synthesize, type BibleDataset, type Citation } from '../lib/research'
import ResearchPanel, { PassageQuote } from './ResearchPanel'
import TranslationSearch from './TranslationSearch'
import './LocalQwenControls.css'
import { makeLocalPrompt, modelLabel, readReplyText, type LocalReply } from '../lib/localQwen'
import { useSharedQwen } from '../lib/localQwenContext'
import { isStudyLink } from '../lib/studyGrounding'
import { requestStudyEvidence } from '../lib/studyGroundingClient'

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
  const ai = useSharedQwen()
  const [pendingTurn, setPendingTurn] = useState<{ threadId: string; index: number }>()
  const { stop: stopLocalAI, enable: enableLocalAI } = ai
  const [queued, setQueued] = useState<{ id: string; index: number }>()
  const startDirectVisit = useEffectEvent(() => {
    if (ai.state.phase !== 'disabled') return
    let remember = false
    try { remember = localStorage.getItem('ijg-remember-qwen-model') === 'yes' } catch { /* Use transient loading. */ }
    enableLocalAI(remember)
  })
  useEffect(() => {
    const startup = window.setTimeout(() => startDirectVisit(), 0)
    return () => window.clearTimeout(startup)
  }, [])
  useEffect(() => () => { stopLocalAI() }, [stopLocalAI])
  const [aiNote, setAiNote] = useState('')
  const aiTarget = useRef<{ threadId: string; index: number; controller: AbortController } | undefined>(undefined)
  const transcript = useRef<HTMLDivElement>(null)
  const [panel, setPanel] = useState<{ citation: Citation; group?: string }>()
  const query = params.get('q')?.trim()
  const selectedId = params.get('conversation') ?? (query || params.has('new') ? '' : activeThreadId())
  const thread = threads.find(item => item.id === selectedId)
  const questions = useMemo(() => thread?.questions ?? (query ? [query] : []), [thread, query])
  const answers = useMemo(() => bible ? questions.map((question, index) => synthesize(bible, question, questions[index - 1])) : [], [bible, questions])

  const current = useRef({ selectedId, threads })
  useEffect(() => { current.current = { selectedId, threads } }, [selectedId, threads])
  useEffect(() => {
    if (aiTarget.current && aiTarget.current.threadId !== selectedId) {
      aiTarget.current.controller.abort()
      aiTarget.current = undefined
      stopLocalAI()
    }
  }, [selectedId, stopLocalAI])

  useEffect(() => () => { aiTarget.current?.controller.abort(); aiTarget.current = undefined }, [])

  async function startExplanation(id: string, localQuestions: string[], turn: number, replies?: Record<string, LocalReply>) {
    if (ai.state.phase !== 'ready' || aiTarget.current) return
    const target = { threadId: id, index: turn, controller: new AbortController() }
    aiTarget.current = target
    setPendingTurn(target)
    setAiNote('')
    try {
      const source = bible ?? await loadBible()
      if (aiTarget.current !== target) return
      const requested = synthesize(source, localQuestions[turn], localQuestions[turn - 1])
      const citations = requested.flatMap(section => section.citations)
      // A source-limited refusal is not eligible for AI, even when there are earlier verses.
      const previous = turn > 0 && !requested.some(section => section.heading === 'Evidence limits')
        ? synthesize(source, localQuestions[turn - 1], localQuestions[turn - 2]).flatMap(section => section.citations)
        : []
      const baseline = makeLocalPrompt(source, localQuestions, turn, citations, previous, replies)
      const eligible = !requested.some(section => section.heading === 'Evidence limits')
      const retrieved = eligible
        ? await requestStudyEvidence({
          query: localQuestions[turn], hasPassages: !!baseline, earlierReferences: previous, earlierSources: replies?.[turn - 1]?.sources,
        }, target.controller.signal)
        : { evidence: [], exactScope: true }
      if (aiTarget.current !== target || target.controller.signal.aborted) return
      const prompt = retrieved.exactScope && !retrieved.evidence.length ? undefined
        : makeLocalPrompt(source, localQuestions, turn, retrieved.exactScope ? [] : citations,
          retrieved.exactScope ? [] : previous, replies, retrieved.evidence)
      if (!prompt) {
        setAiNote('incomplete' in retrieved && retrieved.incomplete
          ? 'Local AI did not run because the requested study sources could not load on this device. Try Bible search instead.'
          : 'Local AI did not run because search did not find supporting Scripture or study sources for that question.')
        return
      }
      const text = await ai.generate(prompt)
      if (!text || aiTarget.current !== target || current.current.selectedId !== id) return
      const live = current.current.threads
      const latest = live.find(item => item.id === id)
      if (!latest || latest.questions[turn] !== localQuestions[turn]) return
      persist(live.map(item => item.id === id ? {
        ...item, aiReplies: { ...item.aiReplies, [turn]: {
          text, model: modelLabel, citations: prompt.passages.map(passage => passage.citation),
          ...(prompt.study?.length ? { sources: prompt.study.map(study => study.source) } : {}),
        } },
      } : item), id)
    } catch {
      if (aiTarget.current === target) setAiNote('Could not load verified passages for Local AI. Scripture search is still available.')
    } finally {
      if (aiTarget.current === target) aiTarget.current = undefined
      setPendingTurn(active => active === target ? undefined : active)
    }
  }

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

  // Only newly submitted questions are eligible; opening history never runs the model.
  const runQueued = useEffectEvent(() => {
    if (!queued || !thread || queued.id !== thread.id || ai.state.phase !== 'ready' || pendingTurn) return
    setQueued(undefined)
    void startExplanation(thread.id, thread.questions, queued.index, thread.aiReplies)
  })
  useEffect(() => {
    if (!queued || ai.state.phase !== 'ready' || pendingTurn) return
    const task = window.setTimeout(() => runQueued(), 0)
    return () => window.clearTimeout(task)
  }, [queued, thread, ai.state.phase, pendingTurn])

  function newQuestion() {
    setQueued(undefined)
    setInput('')
    setPanel(undefined)
    setCopyStatus('')
    setAiNote('')
    setParams({ new: '1' })
  }

  function openThread(id: string) {
    setQueued(undefined)
    setInput('')
    setPanel(undefined)
    setCopyStatus('')
    setAiNote('')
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
    const localQuestions = [...questions, question]
    const updated = [{ id, questions: localQuestions, aiReplies: thread?.aiReplies }, ...threads.filter(item => item.id !== id)]
    persist(updated, id)
    setInput('')
    setCopyStatus('')
    setParams({ conversation: id })
    setAiNote('')
    if (ai.state.phase === 'disabled') enableLocalAI(false)
    setQueued({ id, index: questions.length })
    requestAnimationFrame(() => document.querySelector('.chat-composer')?.scrollIntoView({ block: 'end' }))
  }

  async function copy(index: number) {
    if (!bible) return
    const text = answers[index].map(section => [section.heading, section.text, ...section.citations.map(citation => `${labelFor(citation)} (${bible.edition}): ${quoteFor(bible, citation)}`)].filter(Boolean).join('\n')).join('\n\n')
    const reply = thread?.aiReplies?.[index]
    const explanation = reply?.text && readReplyText(reply.text)
    const sourceNames = reply?.sources?.filter(isStudyLink).map(study => study.title).join('; ')
    const aiText = explanation ? '\n\nLocal AI explanation' + (reply?.model === modelLabel ? ' (' + modelLabel + ')' : '') + ':\n' + explanation + (sourceNames ? '\nStudy sources: ' + sourceNames : '') : ''
    try { await navigator.clipboard.writeText(text + aiText); setCopyStatus('Response copied.') }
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
      {ai.notice && <p role="status" className="local-qwen">{ai.notice}</p>}
      {aiNote && <p role="status" className="local-qwen">{aiNote}</p>}
      {!questions.length && <div className="chat-start"><h1>Ask a question</h1><p>Explore Scripture and follow the citations. Answers come from the reviewed local collection.</p></div>}
      {questions.length > 0 && <div className="conversation-column" ref={transcript}>
        <h1 className="sr-only">Scripture research conversation</h1>
        {questions.map((question, index) => {
          const reply = thread?.aiReplies?.[index]
          const explanation = reply && readReplyText(reply.text)
          return <section key={index} className="conversation-turn">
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
          {explanation && reply && bible && <section className="local-ai-response" aria-label="Local AI explanation">
            <h2>Local AI explanation{reply.model === modelLabel ? ' · ' + modelLabel : ''}</h2>
            <p>{explanation}</p>
            {!!reply.citations.length && <p>Verified passages used: {reply.citations.filter(citation => quoteFor(bible, citation)).map((citation, i) => <span key={labelFor(citation)}>
              {i ? ' · ' : ''}<button type="button" className="citation-button" data-export-href={'/reader?' + new URLSearchParams({
                book: citation.book, chapter: String(citation.chapter), verse: citation.verse, translation: bible.translationId,
              })} onClick={() => setPanel({ citation })}>{labelFor(citation)}</button>
            </span>)}</p>}
            {!!reply.sources?.length && <p>Study sources used: {reply.sources.filter(isStudyLink).map((study, i) => <span key={study.href}>
              {i ? ' · ' : ''}<Link className="citation-button" to={study.href}>{study.title}</Link>
            </span>)}</p>}
          </section>}
          {queued?.id === selectedId && queued?.index === index && !ai.notice && (ai.state.phase === 'error' || ai.state.phase === 'unsupported') &&
            <p role="status">The on-device model is unavailable. The Scripture results are still available.</p>}
          {queued?.id === selectedId && queued?.index === index && ai.state.phase === 'loading' &&
            <p role="status">Preparing the on-device explanation…</p>}
          {pendingTurn?.threadId === selectedId && pendingTurn?.index === index && ai.state.phase === 'ready' &&
            <p role="status">Finding on-device study sources… <button type="button" className="citation-button" onClick={() => aiTarget.current?.controller.abort()}>Cancel source search</button></p>}
          {pendingTurn?.threadId === selectedId && pendingTurn?.index === index && (ai.state.phase === 'writing' || ai.state.phase === 'stopping') &&
            <><p role="status">{ai.state.phase === 'writing' && ai.state.tokens
              ? 'Writing on this device…' : 'Working on the on-device explanation…'} <button type="button" className="citation-button" onClick={ai.stop} disabled={ai.state.phase === 'stopping'}>Stop</button></p>{ai.state.phase === 'writing' && ai.state.draft &&
              <aside className="local-ai-response" aria-label="Draft local AI explanation"><strong>Draft AI explanation · {modelLabel}</strong><p>{ai.state.draft}</p></aside>}</>}
        </section>})}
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
