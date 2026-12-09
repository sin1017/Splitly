import { createContext, useContext } from 'react'
import type { Data } from './domain'

export type Context = {
  data: Data
  memberId: string
  setMemberId: (id: string) => void
  activityId: string
  setActivityId: (id: string) => void
  update: (recipe: (current: Data) => Data, message?: string) => Promise<void>
  pending: boolean
  reset: () => Promise<void>
}
export const AppContext = createContext<Context | null>(null)
export function useApp() {
  const context = useContext(AppContext)
  if (!context) throw new Error('AppProvider is required')
  return context
}
