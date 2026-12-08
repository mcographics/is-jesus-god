import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSharedQwen } from '../lib/localQwenContext'
import './LandingEntry.css'

export default function LandingEntry() {
  const navigate = useNavigate()
  const ai = useSharedQwen()
  const [opened, setOpened] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const opening = useRef(false)
  const { phase } = ai.state

  useEffect(() => {
    const el = dialog.current
    if (opened && el && !el.open) el.showModal()
  }, [opened])

  useEffect(() => {
    if (opened && (phase === 'ready' || phase === 'writing')) navigate('/welcome')
  }, [opened, phase, navigate])

  function startModel() {
    let remember = false
    try { remember = localStorage.getItem('ijg-remember-qwen-model') === 'yes' } catch { /* Use transient loading. */ }
    ai.enable(remember)
  }

  function enter() {
    if (opening.current) return
    opening.current = true
    setOpened(true)
    if (phase === 'disabled') startModel()
  }

  const failed = phase === 'error' || phase === 'unsupported'

  return <>
    <button className="landing-enter" type="button" onClick={enter}>Enter <span aria-hidden="true">↗</span></button>
    <dialog ref={dialog} className="landing-entry-panel" aria-labelledby="landing-entry-title"
      onCancel={event => { event.preventDefault(); if (failed) navigate('/welcome') }}>
      <h2 id="landing-entry-title">{failed ? 'Local AI unavailable' : 'Site loading'}</h2>
      {failed ? <>
        <p role="status">{ai.notice || (phase === 'unsupported'
          ? 'This browser cannot run the on-device model. Bible search still works.'
          : 'The on-device model could not load. Bible search still works.')}</p>
        <div className="landing-entry-actions">
          {phase === 'error' && <button type="button" className="button button-quiet" onClick={startModel}>Try again</button>}
          <button type="button" className="button button-red" onClick={() => navigate('/welcome')}>Continue without AI</button>
        </div>
      </> : <progress aria-label="Site loading progress" max={100} value={ai.state.phase === 'loading' ? ai.state.percent : undefined} />}
    </dialog>
  </>
}
