import { useCallback, useEffect, useRef, useState } from 'react'
import { readReplyText, type LocalPrompt, type LocalRequest, type LocalWorkerMessage } from './localQwen'

type State =
  | { phase: 'disabled' | 'unsupported' | 'error' | 'ready' | 'stopping' }
  | { phase: 'writing'; tokens: number; draft?: string }
  | { phase: 'loading'; text: string; percent?: number }

type Pending = { id: number; resolve: (value: string | undefined) => void; cancelled?: boolean }

export function useLocalQwen() {
  const [state, setState] = useState<State>({ phase: 'disabled' })
  const [notice, setNotice] = useState('')
  const worker = useRef<Worker | undefined>(undefined)
  const pending = useRef<Pending | undefined>(undefined)
  const counter = useRef(0)
  const watchdog = useRef<number | undefined>(undefined)
  const startupWatchdog = useRef<number | undefined>(undefined)
  useEffect(() => () => {
    window.clearTimeout(watchdog.current)
    window.clearTimeout(startupWatchdog.current)
    worker.current?.terminate()
    worker.current = undefined
    pending.current?.resolve(undefined)
    pending.current = undefined
  }, [])

  const dispose = useCallback(() => {
    window.clearTimeout(watchdog.current)
    window.clearTimeout(startupWatchdog.current)
    worker.current?.terminate()
    worker.current = undefined
    pending.current?.resolve(undefined)
    pending.current = undefined
  }, [])

  const resetDeadline = useCallback((id: number, waitMs: number, stopping = false) => {
    window.clearTimeout(watchdog.current)
    watchdog.current = window.setTimeout(() => {
      if (pending.current?.id !== id) return
      dispose()
      setState({ phase: 'disabled' })
      setNotice(stopping
        ? 'Explanation stopped. Scripture results are unchanged.'
        : 'Local AI stopped after no response. Scripture results are unchanged. Re-enable it to retry; Chrome or Edge may work better on this device.')
    }, waitMs)
  }, [dispose])

  const enable = useCallback((remember: boolean) => {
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
      const resetStartupDeadline = () => {
        window.clearTimeout(startupWatchdog.current)
        startupWatchdog.current = window.setTimeout(() => {
          if (worker.current !== active) return
          dispose()
          setState({ phase: 'error' })
          setNotice('The model stopped making progress. Try again or continue to Bible search.')
        }, 120_000)
      }
      resetStartupDeadline()
      active.onmessage = ({ data }: MessageEvent<LocalWorkerMessage>) => {
        if (worker.current !== active) return
        if (data.kind === 'progress') {
          resetStartupDeadline()
          setState({ phase: 'loading', text: data.text, percent: data.percent })
        } else if (data.kind === 'ready') {
          window.clearTimeout(startupWatchdog.current)
          setState({ phase: 'ready' })
        }
        else if (data.kind === 'initialization-error') {
          dispose()
          setState({ phase: data.unsupported ? 'unsupported' : 'error' })
          if (!data.unsupported) {
            const reason = {
              graphics: 'The browser could not start WebGPU.',
              runtime: 'The on-device runtime could not start.',
              download: 'The model files could not finish loading.',
              session: 'The model files loaded, but the browser could not start Liquid.',
            } as const
            if (data.stage) setNotice(reason[data.stage] + ' Bible search still works.')
          }
        } else if (data.kind === 'generation-progress' && pending.current?.id === data.id && !pending.current.cancelled) {
          resetDeadline(data.id, 35_000)
          setState({ phase: 'writing', tokens: data.tokens, draft: typeof data.draft === 'string' ? readReplyText(data.draft) : undefined })
        } else if (data.kind === 'result' && pending.current?.id === data.id) {
          window.clearTimeout(watchdog.current)
          const current = pending.current
          pending.current = undefined
          const text = typeof data.text === 'string' ? readReplyText(data.text) : undefined
          current.resolve(data.stopped || current.cancelled ? undefined : text)
          setState({ phase: 'ready' })
          if (data.stopped || current.cancelled) setNotice('Explanation stopped. Scripture results are unchanged.')
          else if (data.error) setNotice('The browser could not generate an explanation. Scripture results are unchanged. Try again, or test in Chrome or Edge.')
          else if (!text) setNotice('The on-device model did not produce a readable explanation. The verified Scripture results are still available.')
        }
      }
      active.onerror = (event) => {
        if (worker.current !== active) return
        console.warn('[Local AI] Model worker failed', event.message)
        dispose()
        setState({ phase: 'error' })
        setNotice('The on-device worker stopped. Bible search still works.')
      }
      active.postMessage({ kind: 'enable', remember } satisfies LocalRequest)
    } catch { dispose(); setState({ phase: 'error' }) }
  }, [dispose, resetDeadline])

  function generate(prompt: LocalPrompt): Promise<string | undefined> {
    if (state.phase !== 'ready' || !worker.current || pending.current) return Promise.resolve(undefined)
    setNotice('')
    setState({ phase: 'writing', tokens: 0 })
    return new Promise(resolve => {
      const id = ++counter.current
      pending.current = { id, resolve }
      resetDeadline(id, 60_000)
      try { worker.current!.postMessage({ kind: 'generate', id, prompt } satisfies LocalRequest) }
      catch { dispose(); setState({ phase: 'error' }) }
    })
  }

  const stop = useCallback(() => {
    if (pending.current && worker.current) {
      pending.current.cancelled = true
      setState({ phase: 'stopping' })
      resetDeadline(pending.current.id, 5_000, true)
      try { worker.current.postMessage({ kind: 'stop', id: pending.current.id } satisfies LocalRequest) }
      catch { dispose(); setState({ phase: 'disabled' }) }
    }
  }, [dispose, resetDeadline])

  function disable() { dispose(); setNotice(''); setState({ phase: 'disabled' }) }
  return { state, notice, enable, disable, generate, stop }
}
