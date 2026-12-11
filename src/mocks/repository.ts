import { z } from 'zod'
// 範例資料只供測試使用；一般執行與正式部署不載入 seed。
// import { createSeed } from './seed'
import { createEmptyData } from '@/lib/initial-data'
import type { Data } from '@/lib/domain'

const id = z.string().min(1)
const amount = z.number().int().nonnegative()
const allocation = z.object({ memberId: id, amount })
const expenseSchema = z.object({
  id,
  activityId: id,
  name: z.string(),
  category: z.string(),
  date: z.string(),
  base: amount,
  service: amount,
  total: amount,
  payers: z.array(allocation),
  shares: z.array(allocation),
  creatorId: id,
  note: z.string(),
  restaurantId: id.optional(),
})
const schema: z.ZodType<Data> = z.object({
  version: z.literal(1),
  members: z.array(z.object({ id, name: z.string(), color: z.string(), tagline: z.string() })),
  activities: z.array(
    z.object({
      id,
      name: z.string(),
      location: z.string(),
      purpose: z.enum(['旅行', '聚餐', '其他']),
      start: z.string(),
      end: z.string(),
      hostId: id,
      memberIds: z.array(id),
      closed: z.boolean(),
    }),
  ),
  restaurants: z.array(
    z.object({
      id,
      activityId: id,
      name: z.string(),
      title: z.string(),
      date: z.string(),
      creatorId: id,
      memberIds: z.array(id),
      serviceRate: z.number(),
      round: z.number().int().positive(),
      locked: z.boolean(),
      payerId: id.nullable(),
      menuUrl: z.string().nullable(),
      menuPhotos: z.array(z.object({ name: z.string(), url: z.string() })).optional(),
    }),
  ),
  menu: z.array(
    z.object({
      id,
      restaurantId: id,
      name: z.string(),
      category: z.string().transform((value) => (value === '一起分享' ? '小菜' : value)),
      description: z.string().max(1000).optional(),
      price: amount,
      drink: z.boolean(),
      available: z.boolean(),
    }),
  ),
  orders: z.array(
    z.object({
      id,
      restaurantId: id,
      itemId: id,
      ownerId: id,
      name: z.string(),
      price: amount,
      quantity: z.number().int().positive(),
      participantIds: z.array(id).min(1),
      note: z.string(),
      sugar: z.string(),
      ice: z.string(),
      submitted: z.boolean(),
      frozen: z.boolean(),
      cancelled: z.boolean(),
      round: z.number().int().positive(),
    }),
  ),
  expenses: z.array(expenseSchema),
  payments: z.array(
    z.object({
      id,
      activityId: id,
      fromId: id,
      toId: id,
      amount,
      status: z.enum(['reported', 'confirmed']),
      method: z.enum(['bank', 'cash', 'linepay']),
      last5: z.string(),
      note: z.string(),
    }),
  ),
  collections: z.array(
    z.object({
      memberId: id,
      bank: z.boolean(),
      cash: z.boolean(),
      linepay: z.boolean(),
      bankCode: z.string(),
      account: z.string(),
      linepayNote: z.string(),
    }),
  ),
  expenseAudit: z
    .array(
      z.object({
        id,
        activityId: id,
        expenseId: id,
        actorId: id,
        time: z.string(),
        action: z.enum(['edit', 'delete']),
        reason: z.string(),
        before: expenseSchema,
        after: expenseSchema.nullable(),
      }),
    )
    .optional(),
  audit: z.array(
    z.object({
      id,
      restaurantId: id,
      actorId: id,
      time: z.string(),
      action: z.string(),
      before: z.string(),
      after: z.string(),
      reason: z.string(),
    }),
  ),
})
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
