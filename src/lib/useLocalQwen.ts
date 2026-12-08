import { useCallback, useEffect, useRef, useState } from 'react'
import { readReplyText, type LocalPrompt, type LocalRequest, type LocalWorkerMessage } from './localQwen'

type State =
  | { phase: 'disabled' | 'unsupported' | 'error' | 'ready' | 'writing' | 'stopping' }
  | { phase: 'loading'; text: string; percent?: number }

type Pending = { id: number; resolve: (value: string | undefined) => void; cancelled?: boolean }

export function useLocalQwen() {
  const [state, setState] = useState<State>({ phase: 'disabled' })
  const [notice, setNotice] = useState('')
  const worker = useRef<Worker | undefined>(undefined)
  const pending = useRef<Pending | undefined>(undefined)
  const counter = useRef(0)
  useEffect(() => () => {
    worker.current?.terminate()
    worker.current = undefined
    pending.current?.resolve(undefined)
    pending.current = undefined
  }, [])

  const dispose = useCallback(() => {
    worker.current?.terminate()
    worker.current = undefined
    pending.current?.resolve(undefined)
    pending.current = undefined
  }, [])

  function enable(remember: boolean) {
    if (worker.current) return
    setNotice('')
    if (!window.isSecureContext || typeof Worker !== 'function' || !('gpu' in navigator)) {
      setState({ phase: 'unsupported' })
      return
    }
    setState({ phase: 'loading', text: 'Checking this browser’s graphics support…' })
    try {
      const active = new Worker(new URL('./localQwen.worker.ts', import.meta.url), { type: 'module' })
      worker.current = active
      active.onmessage = ({ data }: MessageEvent<LocalWorkerMessage>) => {
        if (worker.current !== active) return
        if (data.kind === 'progress') setState({ phase: 'loading', text: data.text, percent: data.percent })
        else if (data.kind === 'ready') setState({ phase: 'ready' })
        else if (data.kind === 'initialization-error') {
          dispose()
          setState({ phase: data.unsupported ? 'unsupported' : 'error' })
        } else if (data.kind === 'result' && pending.current?.id === data.id) {
          const current = pending.current
          pending.current = undefined
          const text = typeof data.text === 'string' ? readReplyText(data.text) : undefined
          current.resolve(data.stopped || current.cancelled ? undefined : text)
          setState({ phase: 'ready' })
          if (data.stopped || current.cancelled) setNotice('Explanation stopped. Scripture results are unchanged.')
          else if (!text) setNotice('No usable AI explanation was returned. Use the verified Scripture results below.')
        }
      }
      active.onerror = () => {
        if (worker.current !== active) return
        dispose()
        setState({ phase: 'error' })
      }
      active.postMessage({ kind: 'enable', remember } satisfies LocalRequest)
    } catch { dispose(); setState({ phase: 'error' }) }
  }

  function generate(prompt: LocalPrompt): Promise<string | undefined> {
    if (state.phase !== 'ready' || !worker.current || pending.current) return Promise.resolve(undefined)
    setNotice('')
    setState({ phase: 'writing' })
    return new Promise(resolve => {
      const id = ++counter.current
      pending.current = { id, resolve }
      try { worker.current!.postMessage({ kind: 'generate', id, prompt } satisfies LocalRequest) }
      catch { dispose(); setState({ phase: 'error' }) }
    })
  }

  const stop = useCallback(() => {
    if (pending.current && worker.current) {
      pending.current.cancelled = true
      setState({ phase: 'stopping' })
      try { worker.current.postMessage({ kind: 'stop', id: pending.current.id } satisfies LocalRequest) }
      catch { dispose(); setState({ phase: 'disabled' }) }
    }
  }, [dispose])

  function disable() { dispose(); setNotice(''); setState({ phase: 'disabled' }) }
  return { state, notice, enable, disable, generate, stop }
}
