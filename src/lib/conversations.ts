import type { LocalReply } from './localQwen'
import { isStudyLink } from './studyGrounding'

export type Thread = { id: string; questions: string[]; aiReplies?: Record<string, LocalReply> }
export const storageKey = 'scripture-conversations-v1'
const activeKey = 'scripture-active-conversation-v1'
const backupFormat = 'is-jesus-god-conversations'

function isThread(value: unknown): value is Thread {
  if (!value || typeof value !== 'object') return false
  const { id, questions, aiReplies } = value as Partial<Thread>
  return typeof id === 'string' && /^[\w-]{1,100}$/.test(id) && Array.isArray(questions)
    && questions.length > 0 && questions.every(question => typeof question === 'string' && question.trim().length > 0)
    && (aiReplies === undefined || (aiReplies && typeof aiReplies === 'object' && !Array.isArray(aiReplies) &&
      Object.entries(aiReplies).every(([key, reply]) => /^(0|[1-9]\d*)$/.test(key) && Number(key) < questions.length &&
        !!reply && typeof reply.text === 'string' && reply.text.length <= 1200 && Array.isArray(reply.citations) && reply.citations.length <= 5 &&
        reply.citations.every(ref => ref && typeof ref.book === 'string' && Number.isInteger(ref.chapter) && typeof ref.verse === 'string') &&
        (reply.sources === undefined || (Array.isArray(reply.sources) && reply.sources.length <= 5 && reply.sources.every(isStudyLink))))))
}

export function readThreads(): Thread[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    return Array.isArray(value) ? value.filter(isThread) : []
  } catch { return [] }
}

export function writeThreads(threads: Thread[]) {
  localStorage.setItem(storageKey, JSON.stringify(threads))
}

export function activeThreadId() {
  try { return localStorage.getItem(activeKey) ?? '' } catch { return '' }
}

export function setActiveThread(id: string) {
  if (id) localStorage.setItem(activeKey, id)
  else localStorage.removeItem(activeKey)
}

export function clearThreads() {
  localStorage.removeItem(storageKey)
  setActiveThread('')
}

export function newThreadId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('')
}

export function makeBackup(threads: Thread[], activeId?: string) {
  return JSON.stringify({ format: backupFormat, version: 1, activeId, threads }, null, 2)
}

export function readBackup(input: string) {
  const data = JSON.parse(input)
  if (data?.format !== backupFormat || data.version !== 1 || !Array.isArray(data.threads)
    || !data.threads.length || !data.threads.every(isThread)) throw new Error('Invalid conversation backup')
  const threads: Thread[] = data.threads
  if (new Set(threads.map(thread => thread.id)).size !== threads.length) throw new Error('Duplicate conversation identifiers')
  return { threads, activeId: threads.some(thread => thread.id === data.activeId) ? String(data.activeId) : threads[0]!.id }
}

export function mergeBackup(current: Thread[], backup: ReturnType<typeof readBackup>, getId = newThreadId) {
  const merged = [...current]
  let activeId = backup.activeId
  for (const thread of backup.threads) {
    const existing = merged.find(item => item.id === thread.id)
    if (existing && JSON.stringify(existing.questions) === JSON.stringify(thread.questions) && JSON.stringify(existing.aiReplies ?? {}) === JSON.stringify(thread.aiReplies ?? {})) continue
    const id = existing ? getId() : thread.id
    if (thread.id === activeId) activeId = id
    merged.unshift({ ...thread, id })
  }
  return { threads: merged, activeId }
}

