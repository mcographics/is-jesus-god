import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSharedQwen } from '../lib/localQwenContext'
import './LandingEntry.css'

const splashLimitMs = 3_000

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
    if (!opened) return
    // Give the model a short head start, but never make access to Scripture
    // wait for a large download or for the browser's GPU to answer.
    const timer = window.setTimeout(() => navigate('/welcome'), splashLimitMs)
    return () => window.clearTimeout(timer)
  }, [opened, navigate])

  useEffect(() => {
    if (!opened || phase === 'loading' || phase === 'disabled') return
    const timer = window.setTimeout(() => navigate('/welcome'), 350)
    return () => window.clearTimeout(timer)
  }, [opened, phase, navigate])

  function enter() {
    if (opening.current) return
    opening.current = true
    setOpened(true)
    if (phase === 'disabled' || phase === 'unsupported' || phase === 'error') {
      let remember = false
      try { remember = localStorage.getItem('ijg-remember-qwen-model') === 'yes' } catch { /* Use transient loading. */ }
      ai.enable(remember)
    }
  }

  return <>
    <button className="landing-enter" type="button" onClick={enter}>Enter <span aria-hidden="true">↗</span></button>
    <dialog ref={dialog} className="landing-entry-panel" aria-labelledby="landing-entry-title"
      onCancel={event => { event.preventDefault(); navigate('/welcome') }}>
      <h2 id="landing-entry-title">Site loading</h2>
      <progress aria-label="Site loading progress" max={100} value={ai.state.phase === 'loading' ? ai.state.percent : undefined} />
    </dialog>
  </>
}
