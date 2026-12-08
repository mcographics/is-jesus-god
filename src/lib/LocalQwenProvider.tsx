import { useEffect, type ReactNode } from 'react'
import { useLocalQwen } from './useLocalQwen'
import { LocalQwenContext } from './localQwenContext'

export function LocalQwenProvider({ children }: { children: ReactNode }) {
  const local = useLocalQwen()
  const { enable } = local
  useEffect(() => {
    const startup = window.setTimeout(() => {
      let remember = false
      try { remember = localStorage.getItem('ijg-remember-qwen-model') === 'yes' } catch { /* Use transient loading. */ }
      enable(remember)
    }, 0)
    return () => window.clearTimeout(startup)
  }, [enable])
  return <LocalQwenContext.Provider value={local}>{children}</LocalQwenContext.Provider>
}
