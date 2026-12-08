import { useState } from 'react'
import { modelCacheName } from '../lib/localQwen'
import type { useLocalQwen } from '../lib/useLocalQwen'
import './LocalQwenControls.css'

const rememberPreference = 'ijg-remember-qwen-model'

export default function LocalQwenControls({ ai }: { ai: ReturnType<typeof useLocalQwen> }) {
  const [remember, setRemember] = useState(() => {
    try { return localStorage.getItem(rememberPreference) === 'yes' }
    catch { return false }
  })
  const [cacheNotice, setCacheNotice] = useState('')
  const { state } = ai
  const active = state.phase === 'ready' || state.phase === 'writing' || state.phase === 'stopping'
  const waiting = state.phase === 'loading'

  function rememberModel(value: boolean) {
    setRemember(value)
    try {
      if (value) localStorage.setItem(rememberPreference, 'yes')
      else localStorage.removeItem(rememberPreference)
    } catch { /* Private browsing may block preferences. */ }
  }

  async function deleteCache() {
    try {
      if (!('caches' in window)) { setCacheNotice('This browser does not expose model storage.'); return }
      const removed = await caches.delete(modelCacheName)
      rememberModel(false)
      setCacheNotice(removed ? 'Saved model removed. Conversation history was not changed.' : 'There is no saved model in this browser.')
    } catch { setCacheNotice('The saved model could not be removed from this browser.') }
  }

  return <details className="local-qwen">
    <summary>Local AI {active ? '· enabled' : waiting ? '· loading' : '· optional'}</summary>
    <p>Run Qwen on this device. The first load transfers about 500 MB from Hugging Face and its download servers. There’s no app to install, no file in Downloads, and your questions are not sent to the model host. This needs HTTPS or localhost and compatible WebGPU graphics.</p>
    <p>Scripture search works without AI. AI explanations can be wrong; use the verified verses to check them.</p>
    {!waiting && !active && <label className="local-qwen-remember">
      <input type="checkbox" checked={remember} disabled={!('caches' in window)} onChange={event => rememberModel(event.target.checked)}/>
      Remember model on this browser
    </label>}
    {!waiting && !active && <p>Off by default. Checking the box remembers your choice and allows the site to keep the model in this browser. The browser may still reuse ordinary web downloads.</p>}
    <div className="local-qwen-actions">
      {!waiting && !active && <button type="button" className="button button-quiet" onClick={() => { setCacheNotice(''); ai.enable(remember) }}>{state.phase === 'error' ? 'Retry local AI' : 'Enable local AI'}</button>}
      {!waiting && !active && 'caches' in window && <button type="button" className="button button-quiet" onClick={() => void deleteCache()}>Remove saved model</button>}
      {waiting && <button type="button" className="button button-quiet" onClick={ai.disable}>Cancel model load</button>}
      {(state.phase === 'writing' || state.phase === 'stopping') && <button type="button" className="button button-quiet" onClick={ai.stop} disabled={state.phase === 'stopping'}>Stop explanation</button>}
      {active && <button type="button" className="button button-quiet" onClick={ai.disable}>Disable local AI</button>}
    </div>
    {state.phase === 'loading' && <p role="status">{state.text}{state.percent === undefined ? '' : ' ' + state.percent + '%'}{state.percent !== undefined && <progress aria-label="Qwen model loading" max={100} value={state.percent}/>}</p>}
    {state.phase === 'unsupported' && <p role="alert">Local AI is unavailable here. It needs a secure page and a WebGPU device with 16-bit shader support. Bible search still works.</p>}
    {state.phase === 'error' && <p role="alert">Qwen could not load or stopped unexpectedly. Retry on a compatible device. Bible search still works.</p>}
    {state.phase === 'ready' && <p role="status">Qwen is ready. New questions will get an explanation when Scripture search finds supporting passages.</p>}
    {state.phase === 'writing' && <p role="status">Writing an explanation on this device…</p>}
    {state.phase === 'stopping' && <p role="status">Stopping the explanation…</p>}
    {ai.notice && <p role="status">{ai.notice}</p>}
    {cacheNotice && <p role="status">{cacheNotice}</p>}
  </details>
}
