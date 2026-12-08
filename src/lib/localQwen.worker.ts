import { modelCacheName, modelName, modelRevision, studyMessages, usableLocalProse, type LocalRequest, type LocalWorkerMessage, type ModelStartupStage } from './localQwen'
import type { InterruptableStoppingCriteria, PretrainedModelOptions, TextGenerationPipeline, TextStreamer } from '@huggingface/transformers'
import wasmURL from '../../node_modules/@huggingface/transformers/dist/ort-wasm-simd-threaded.jsep.wasm?url'
import wasmModuleURL from '../../node_modules/@huggingface/transformers/dist/ort-wasm-simd-threaded.jsep.mjs?url'

let model: TextGenerationPipeline | undefined
let criteria: typeof InterruptableStoppingCriteria | undefined
let streamerType: typeof TextStreamer | undefined
let active: { id: number; stop: InterruptableStoppingCriteria; cancelled: boolean } | undefined
let initializing = false
const send = (message: LocalWorkerMessage) => self.postMessage(message)

async function enable(remember: boolean) {
  if (model || initializing) return
  initializing = true
  let stage: ModelStartupStage = 'graphics'
  try {
    const gpu = (self.navigator as unknown as {
      gpu?: { requestAdapter(): Promise<{ features: ReadonlySet<string> } | null> }
    }).gpu
    const adapter = await gpu?.requestAdapter()
    if (!adapter) {
      send({ kind: 'initialization-error', unsupported: true })
      return
    }
    stage = 'runtime'
    send({ kind: 'progress', text: 'Preparing the local runtime…' })
    const { env, pipeline, InterruptableStoppingCriteria, TextStreamer } = await import('@huggingface/transformers')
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
    streamerType = TextStreamer
    const makeGenerator = pipeline as unknown as (
      task: 'text-generation', modelId: string, options: PretrainedModelOptions,
    ) => Promise<TextGenerationPipeline>
    stage = 'download'
    model = await makeGenerator('text-generation', modelName, {
      revision: modelRevision,
      device: 'webgpu',
      dtype: 'q4',
      // Bind the pinned external tensor file explicitly. The implicit loader in
      // Transformers.js 3.8.1 can leave the initialization promise pending on a failed fetch.
      use_external_data_format: false,
      session_options: { externalData: [{ path: 'model_q4.onnx_data', data: 'onnx/model_q4.onnx_data' }] },
      // Track the large external weights, not just the small ONNX graph.
      progress_callback: item => {
        if (item.status === 'progress' && item.file.endsWith('.onnx_data') && item.total > 0) {
          send({ kind: 'progress', text: 'Loading the Liquid model…', percent: Math.max(0, Math.min(100, Math.round(item.progress))) })
        } else if (item.status === 'done' && item.file.endsWith('.onnx_data')) {
          stage = 'session'
          send({ kind: 'progress', text: 'Model data loaded. Preparing the graphics device…' })
        }
      },
    })
    send({ kind: 'ready' })
  } catch (error) {
    // DevTools only; startup does not receive any visitor question or history.
    console.warn('[Local AI] Liquid startup failed at ' + stage, error)
    send({ kind: 'initialization-error', stage })
  } finally { initializing = false }
}

self.addEventListener('message', async (event: MessageEvent<LocalRequest>) => {
  const message = event.data
  if (message.kind === 'enable') { await enable(message.remember); return }
  if (message.kind === 'stop') {
    if (active?.id === message.id) { active.cancelled = true; active.stop.interrupt() }
    return
  }
  if (!model || !criteria || !streamerType || active) { send({ kind: 'result', id: message.id, error: true }); return }
  const job = { id: message.id, stop: new criteria(), cancelled: false }
  active = job
  try {
    let tokens = 0
    let streamed = ''
    let draft: string | undefined
    const streamer = new streamerType(model.tokenizer, {
      skip_prompt: true,
      token_callback_function: ids => {
        tokens += ids.length
        if (!job.cancelled && (tokens === 1 || tokens % 8 === 0)) send({ kind: 'generation-progress', id: job.id, tokens, draft })
      },
      callback_function: text => {
        streamed += text
        const next = usableLocalProse(streamed, true)
        if (!job.cancelled && next !== draft) {
          draft = next
          send({ kind: 'generation-progress', id: job.id, tokens, draft })
        }
      },
    })
    // The pipeline's public config type omits these documented Model.generate options.
    const generation = {
      max_new_tokens: 100,
      streamer,
      do_sample: false,
      return_full_text: false,
      stopping_criteria: job.stop,
    }
    const results = await model(studyMessages(message.prompt), generation)
    const first = results[0] as { generated_text?: string | { role: string; content: string }[] } | undefined
    const completion = first?.generated_text
    const tail = Array.isArray(completion) ? completion.at(-1) : undefined
    const output = typeof completion === 'string' ? completion : tail?.role === 'assistant' ? tail.content : undefined
    send({ kind: 'result', id: job.id, stopped: job.cancelled, text: !job.cancelled && typeof output === 'string' ? usableLocalProse(output) : undefined })
  } catch {
    send({ kind: 'result', id: job.id, stopped: job.cancelled, error: !job.cancelled })
  } finally { active = undefined }
})
