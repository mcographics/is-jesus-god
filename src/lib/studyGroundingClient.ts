import { requiresStudyScope, type StudyEvidenceRequest, type StudyEvidenceResponse } from './studyGrounding'

export function requestStudyEvidence(
  request: StudyEvidenceRequest,
  signal: AbortSignal,
): Promise<StudyEvidenceResponse> {
  const empty = { evidence: [], exactScope: requiresStudyScope(request.query) }
  if (signal.aborted) return Promise.resolve(empty)
  return new Promise(resolve => {
    let worker: Worker
    try { worker = new Worker(new URL('./studyGrounding.worker.ts', import.meta.url), { type: 'module' }) }
    catch { resolve(empty); return }
    const cleanup = (response: StudyEvidenceResponse) => {
      worker.terminate()
      clearTimeout(timeout)
      signal.removeEventListener('abort', abort)
      resolve(response)
    }
    const abort = () => cleanup(empty)
    const timeout = setTimeout(() => cleanup({ ...empty, incomplete: true }), 25_000)
    signal.addEventListener('abort', abort, { once: true })
    worker.onmessage = ({ data }: MessageEvent<StudyEvidenceResponse>) => cleanup(data)
    worker.onerror = () => cleanup({ ...empty, incomplete: true })
    try { worker.postMessage(request) } catch { cleanup({ ...empty, incomplete: true }) }
  })
}
