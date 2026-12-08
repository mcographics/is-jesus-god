import { modelCacheName, modelName, modelRevision, qwenMessages, readReplyText, type LocalRequest, type LocalWorkerMessage } from './localQwen'
import type { InterruptableStoppingCriteria, PretrainedModelOptions, TextGenerationPipeline } from '@huggingface/transformers'
import wasmURL from '../../node_modules/@huggingface/transformers/dist/ort-wasm-simd-threaded.jsep.wasm?url'
import wasmModuleURL from '../../node_modules/@huggingface/transformers/dist/ort-wasm-simd-threaded.jsep.mjs?url'

let model: TextGenerationPipeline | undefined
let criteria: typeof InterruptableStoppingCriteria | undefined
let active: { id: number; stop: InterruptableStoppingCriteria; cancelled: boolean } | undefined
let initializing = false
const send = (message: LocalWorkerMessage) => self.postMessage(message)

async function enable(remember: boolean) {
  if (model || initializing) return
  initializing = true
  try {
    const gpu = (self.navigator as unknown as {
      gpu?: { requestAdapter(): Promise<{ features: ReadonlySet<string> } | null> }
    }).gpu
    const adapter = await gpu?.requestAdapter()
    if (!adapter?.features.has('shader-f16')) {
      send({ kind: 'initialization-error', unsupported: true })
      return
    }
    send({ kind: 'progress', text: 'Preparing the local runtime…' })
    const { env, pipeline, InterruptableStoppingCriteria } = await import('@huggingface/transformers')
    env.allowLocalModels = false
    env.allowRemoteModels = true
    env.remoteHost = 'https://huggingface.co/'
    env.useBrowserCache = false
    env.useFSCache = false
    env.useCustomCache = false
    if (remember && 'caches' in self) {
      try {
        env.customCache = await self.caches.open(modelCacheName)
        env.useCustomCache = true
      } catch {
        send({ kind: 'progress', text: 'Model storage is unavailable; loading for this session only…' })
      }
    }
    if (env.backends.onnx.wasm) {
      // Serve ONNX's matching binary and loader from this site, never as a runtime CDN script.
      env.backends.onnx.wasm.numThreads = 1
      env.backends.onnx.wasm.wasmPaths = {
        wasm: new URL(wasmURL, self.location.href).href,
        mjs: new URL(wasmModuleURL, self.location.href).href,
      }
    }
    criteria = InterruptableStoppingCriteria
    const makeGenerator = pipeline as unknown as (
      task: 'text-generation', modelId: string, options: PretrainedModelOptions,
    ) => Promise<TextGenerationPipeline>
    model = await makeGenerator('text-generation', modelName, {
      revision: modelRevision,
      device: 'webgpu',
      dtype: 'q4f16',
      progress_callback: item => {
        if (item.status === 'progress' && item.file.endsWith('.onnx') && item.total > 0) {
          send({ kind: 'progress', text: 'Loading the Qwen model…', percent: Math.max(0, Math.min(100, Math.round(item.progress))) })
        } else if (item.status === 'done' && item.file.endsWith('.onnx')) {
          send({ kind: 'progress', text: 'Model data loaded. Preparing the graphics device…' })
        }
      },
    })
    send({ kind: 'ready' })
  } catch {
    send({ kind: 'initialization-error' })
  } finally { initializing = false }
}

self.addEventListener('message', async (event: MessageEvent<LocalRequest>) => {
  const message = event.data
  if (message.kind === 'enable') { await enable(message.remember); return }
  if (message.kind === 'stop') {
    if (active?.id === message.id) { active.cancelled = true; active.stop.interrupt() }
    return
  }
  if (!model || !criteria || active) { send({ kind: 'result', id: message.id, error: true }); return }
  const job = { id: message.id, stop: new criteria(), cancelled: false }
  active = job
  try {
    // The pipeline's public config type omits this documented Model.generate option.
    const generation = {
      max_new_tokens: 140,
      do_sample: false,
      return_full_text: false,
      stopping_criteria: job.stop,
    }
    const results = await model(qwenMessages(message.prompt), generation)
    const first = results[0] as { generated_text?: string | { role: string; content: string }[] } | undefined
    const completion = first?.generated_text
    const tail = Array.isArray(completion) ? completion.at(-1) : undefined
    const output = typeof completion === 'string' ? completion : tail?.role === 'assistant' ? tail.content : undefined
    send({ kind: 'result', id: job.id, stopped: job.cancelled, text: !job.cancelled && typeof output === 'string' ? readReplyText(output) : undefined })
  } catch {
    send({ kind: 'result', id: job.id, stopped: job.cancelled, error: !job.cancelled })
  } finally { active = undefined }
})
