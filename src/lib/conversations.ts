type Thread = { id: string; questions: string[] }
export const storageKey = 'scripture-conversations-v1'
export function readThreads(): Thread[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    return Array.isArray(value) ? value.filter(item => item && typeof item.id === 'string' && Array.isArray(item.questions) && item.questions.every((question: unknown) => typeof question === 'string')) : []
  } catch { return [] }
}

