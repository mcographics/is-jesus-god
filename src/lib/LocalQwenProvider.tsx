import { type ReactNode } from 'react'
import { useLocalQwen } from './useLocalQwen'
import { LocalQwenContext } from './localQwenContext'

export function LocalQwenProvider({ children }: { children: ReactNode }) {
  const local = useLocalQwen()
  return <LocalQwenContext.Provider value={local}>{children}</LocalQwenContext.Provider>
}
