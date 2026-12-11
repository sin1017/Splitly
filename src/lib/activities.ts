import { z } from 'zod'
import type { Activity, Data } from './domain'

const activityFields = z.object({
  name: z.string().trim().min(1, '請填寫活動名稱。').max(80, '活動名稱最多 80 字。'),
  location: z.string().trim().max(80, '地點最多 80 字。'),
  purpose: z.enum(['旅行', '聚餐', '其他']),
  start: z.iso.date('請填寫有效的開始日期。'),
  end: z.iso.date('請填寫有效的結束日期。'),
  memberIds: z.array(z.string().min(1)).min(1, '請至少保留一位成員。'),
  closed: z.boolean(),
})
export type ActivityFields = z.infer<typeof activityFields>

function validateFields(data: Data, fields: ActivityFields, hostId: string): ActivityFields {
  const result = activityFields.safeParse(fields)
  if (!result.success) throw new Error(result.error.issues[0].message)
  const value = result.data
  if (value.end < value.start) throw new Error('結束日期不可早於開始日期。')
  if (!value.memberIds.includes(hostId)) throw new Error('主揪必須保留在活動名單內。')
  if (new Set(value.memberIds).size !== value.memberIds.length) throw new Error('成員名單不可重複。')
  if (value.memberIds.some((id) => !data.members.some((m) => m.id === id)))
    throw new Error('成員不存在，請重新確認名單。')
  return value
}
function managedActivity(data: Data, id: string, actorId: string) {
  const activity = data.activities.find((a) => a.id === id)
  if (!activity) throw new Error('活動不存在或已被刪除。')
  if (activity.hostId !== actorId) throw new Error('只有活動主揪可以編輯或刪除活動。')
  return activity
}
export function addActivity(data: Data, id: string, actorId: string, fields: ActivityFields): Data {
  if (data.activities.some((a) => a.id === id)) throw new Error('活動已存在。')
  const value = validateFields(data, fields, actorId)
  return { ...data, activities: [{ ...value, id, hostId: actorId }, ...data.activities] }
}
export function editActivity(data: Data, id: string, actorId: string, fields: ActivityFields): Data {
  const activity = managedActivity(data, id, actorId)
  const value = validateFields(data, fields, activity.hostId)
  const restaurants = data.restaurants.filter((r) => r.activityId === id)
  const restaurantIds = new Set(restaurants.map((r) => r.id))
  const expenses = data.expenses.filter((e) => e.activityId === id)
  if ([...restaurants, ...expenses].some((record) => record.date < value.start || record.date > value.end)) {
    throw new Error('活動日期必須涵蓋既有餐廳與支出的日期；請先調整相關紀錄。')
  }
  const removed = activity.memberIds.filter((memberId) => !value.memberIds.includes(memberId))
  const referenced = new Set<string>()
  for (const r of restaurants) {
    referenced.add(r.creatorId)
    if (r.payerId) referenced.add(r.payerId)
  }
  for (const o of data.orders.filter((o) => restaurantIds.has(o.restaurantId))) {
    referenced.add(o.ownerId)
    o.participantIds.forEach((id) => referenced.add(id))
  }
  for (const e of expenses) {
    referenced.add(e.creatorId)
    ;[...e.payers, ...e.shares].forEach((p) => referenced.add(p.memberId))
  }
  for (const p of data.payments.filter((p) => p.activityId === id)) {
    referenced.add(p.fromId)
    referenced.add(p.toId)
  }
  const blocked = removed.filter((id) => referenced.has(id))
  if (blocked.length) {
    const names = blocked.map((id) => data.members.find((m) => m.id === id)?.name || id).join('、')
    throw new Error(`${names} 已有點餐、代付、分攤或付款紀錄，請先處理相關紀錄再移除。`)
  }
  if (restaurants.some((r) => !r.memberIds.some((id) => value.memberIds.includes(id)))) {
    throw new Error('每間餐廳需至少保留一位參與者，請先調整餐廳名單。')
  }
  return {
    ...data,
    activities: data.activities.map((a) => (a.id === id ? { ...a, ...value } : a)),
    // New members never inherit old orders or shares; unused removed participants leave restaurant rosters.
    restaurants: data.restaurants.map((r) =>
      r.activityId === id ? { ...r, memberIds: r.memberIds.filter((id) => value.memberIds.includes(id)) } : r,
    ),
  }
}
export function deleteActivity(data: Data, id: string, actorId: string): Data {
  managedActivity(data, id, actorId)
  const restaurantIds = new Set(data.restaurants.filter((r) => r.activityId === id).map((r) => r.id))
  return {
    ...data,
    activities: data.activities.filter((a) => a.id !== id),
    restaurants: data.restaurants.filter((r) => r.activityId !== id),
    menu: data.menu.filter((item) => !restaurantIds.has(item.restaurantId)),
    orders: data.orders.filter((o) => !restaurantIds.has(o.restaurantId)),
    expenses: data.expenses.filter((e) => e.activityId !== id),
    payments: data.payments.filter((p) => p.activityId !== id),
    audit: data.audit.filter((a) => !restaurantIds.has(a.restaurantId)),
    expenseAudit: data.expenseAudit?.filter((a) => a.activityId !== id),
  }
}
export function activityFieldsFrom(activity: Activity): ActivityFields {
  const { name, location, purpose, start, end, memberIds, closed } = activity
  return { name, location, purpose, start, end, memberIds, closed }
}
