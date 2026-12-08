import { createContext, useContext } from 'react'
import type { useLocalQwen } from './useLocalQwen'

export const LocalQwenContext = createContext<ReturnType<typeof useLocalQwen> | undefined>(undefined)

export function useSharedQwen() {
  const local = useContext(LocalQwenContext)
  if (!local) throw new Error('Local Qwen requires the site provider.')
  return local
}
