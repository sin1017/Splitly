// 範例資料只供測試使用；一般執行與正式部署不載入 seed。
// import { createSeed } from './seed'
import { createEmptyData } from '@/lib/initial-data'
import type { Data } from '@/lib/domain'

import { ledgerSchema as schema } from '@/shared/ledger-schema'

export const MOCK_ENABLED = import.meta.env.MODE === 'test'
const KEY = MOCK_ENABLED ? 'splitly-react-demo-v1' : 'splitly-local-v1'
async function initialData(): Promise<Data> {
  if (import.meta.env.MODE === 'test') {
    const { createSeed } = await import('./seed')
    return createSeed()
  }
  return createEmptyData()
}
let memory: Data | null = null
export const demoStorage = { warning: '' }
const wait = () => new Promise((resolve) => setTimeout(resolve, 160))

async function read(): Promise<Data> {
  if (memory) return structuredClone(memory)
  try {
    const stored = localStorage.getItem(KEY)
    if (stored) {
      const result = schema.safeParse(JSON.parse(stored))
      if (result.success) {
        memory = result.data
        return structuredClone(memory)
      }
    }
  } catch {
    demoStorage.warning = '瀏覽器無法保存資料，本次操作僅在目前頁面有效。'
  }
  memory = await initialData()
  return structuredClone(memory)
}
function write(data: Data) {
  memory = schema.parse(data)
  try {
    localStorage.setItem(KEY, JSON.stringify(memory))
  } catch {
    demoStorage.warning = '本次操作未能保存至瀏覽器，請勿關閉頁面。'
  }
  return structuredClone(memory)
}
export const mockRepository = {
  async load() {
    await wait()
    return read()
  },
  async update(recipe: (current: Data) => Data) {
    await wait()
    return write(recipe(await read()))
  },
  async reset() {
    await wait()
    return write(await initialData())
  },
}
