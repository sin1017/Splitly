import type { Data } from '../domain'
import { ledgerSchema } from '@/shared/ledger-schema'
import { api, CloudError } from './client'
export interface CloudLedger {
  data: Data
  memberId: string
  unclaimedMemberIds?: string[]
  revisions: Record<string, number>
}
let current: CloudLedger | null = null
let starting: Promise<void> | null = null
let saving = false
async function ensureSession() {
  if (!starting)
    starting = api('/session', { method: 'POST' })
      .then(() => undefined)
      .catch((e) => {
        starting = null
        throw e
      })
  await starting
}
export function cloudMemberId() {
  return current?.memberId || ''
}
export function unclaimedMemberIds() {
  return current?.unclaimedMemberIds || []
}
function remember(value: CloudLedger) {
  current = { ...value, data: ledgerSchema.parse(value.data) }
  return structuredClone(current.data)
}
function same(a: unknown, b: unknown) {
  return JSON.stringify(a) === JSON.stringify(b)
}
function scoped(data: Data, id: string) {
  const restaurants = data.restaurants.filter((r) => r.activityId === id),
    ids = new Set(restaurants.map((r) => r.id))
  return {
    activity: data.activities.find((a) => a.id === id),
    restaurants,
    menu: data.menu.filter((m) => ids.has(m.restaurantId)),
    orders: data.orders.filter((o) => ids.has(o.restaurantId)),
    expenses: data.expenses.filter((e) => e.activityId === id),
    payments: data.payments.filter((p) => p.activityId === id),
    audit: data.audit.filter((a) => ids.has(a.restaurantId)),
    expenseAudit: (data.expenseAudit || []).filter((a) => a.activityId === id),
  }
}
function payload(data: Data, id: string): Data {
  const { activity, ...records } = scoped(data, id)
  return {
    version: 1,
    ...records,
    members: data.members.filter((m) => activity?.memberIds.includes(m.id)),
    activities: activity ? [activity] : [],
    collections: [],
  }
}
async function exclusive<T>(run: () => Promise<T>) {
  if (saving) throw new Error('正在儲存上一筆操作，請稍候')
  saving = true
  try {
    return await run()
  } finally {
    saving = false
  }
}
export const cloudRepository = {
  async load() {
    await ensureSession()
    return remember(await api<CloudLedger>('/ledger'))
  },
  async update(recipe: (data: Data) => Data) {
    return exclusive(async () => {
      if (!current) await cloudRepository.load()
      const base = structuredClone(current!),
        next = ledgerSchema.parse(recipe(structuredClone(base.data)))
      const ids = new Set([...base.data.activities, ...next.activities].map((a) => a.id)),
        changed = [...ids].filter((id) => !same(scoped(base.data, id), scoped(next, id)))
      const profile = next.members.find((m) => m.id === base.memberId),
        oldProfile = base.data.members.find((m) => m.id === base.memberId)
      const collection = next.collections.find((c) => c.memberId === base.memberId),
        oldCollection = base.data.collections.find((c) => c.memberId === base.memberId)
      if (changed.length > 1) throw new Error('請一次修改一個活動')
      const profileChanged = !same(profile, oldProfile) || !same(collection, oldCollection)
      if (changed.length && profileChanged) throw new Error('請分別儲存活動與收款方式')
      let response: CloudLedger
      if (changed.length) {
        const id = changed[0]
        response = await api('/ledger', {
          method: 'POST',
          body: JSON.stringify({
            activityId: id,
            revision: base.revisions[id] ?? null,
            data: payload(next, id),
          }),
        })
      } else if (profileChanged) {
        response = await api('/profile', {
          method: 'PUT',
          body: JSON.stringify({ name: profile?.name || '我', collection }),
        })
      } else return base.data
      return remember(response)
    })
  },
  async reset(): Promise<Data> {
    throw new Error('雲端帳本請從活動設定逐筆刪除，不提供清空所有資料')
  },
  async uploadPhotos(restaurantId: string, files: File[]) {
    return exclusive(async () => {
      const form = new FormData()
      for (const file of files) form.append('photos', file)
      return remember(
        await api<CloudLedger>(`/restaurants/${restaurantId}/photos`, { method: 'POST', body: form }),
      )
    })
  },
  async deletePhoto(id: string) {
    return exclusive(async () => remember(await api<CloudLedger>(`/photos/${id}`, { method: 'DELETE' })))
  },
  async importLocal() {
    return exclusive(async () => {
      const raw = localStorage.getItem('splitly-local-v1')
      if (!raw) throw new Error('此裝置沒有舊本機帳本')
      const data = ledgerSchema.parse(JSON.parse(raw))
      return remember(await api<CloudLedger>('/import', { method: 'POST', body: JSON.stringify(data) }))
    })
  },
  async recover(token: string) {
    await api('/session/recover', { method: 'POST', body: JSON.stringify({ token }) })
    starting = Promise.resolve()
    current = null
    return cloudRepository.load()
  },
  async join(token: string, name: string) {
    return remember(
      await api<CloudLedger>('/invites/join', { method: 'POST', body: JSON.stringify({ token, name }) }),
    )
  },
}
export { CloudError }
