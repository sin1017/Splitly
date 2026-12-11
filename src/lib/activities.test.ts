import { describe, expect, it } from 'vitest'
import { createSeed } from '@/mocks/seed'
import { activityFieldsFrom, addActivity, deleteActivity, editActivity } from './activities'

describe('activity editing', () => {
  it('updates metadata and adds members without altering old shares or restaurant participants', () => {
    const data = structuredClone(createSeed()),
      activity = data.activities[0]
    data.members.push({ id: 'new-person', name: '新朋友', color: 'sage', tagline: '' })
    const result = editActivity(data, activity.id, activity.hostId, {
      ...activityFieldsFrom(activity),
      name: ' 改名旅行 ',
      location: '高雄',
      start: '2026-12-17',
      end: '2026-12-21',
      memberIds: [...activity.memberIds, 'new-person'],
      closed: true,
    })
    expect(result.activities[0]).toMatchObject({
      name: '改名旅行',
      location: '高雄',
      start: '2026-12-17',
      end: '2026-12-21',
      closed: true,
    })
    expect(result.expenses).toEqual(data.expenses)
    expect(result.orders).toEqual(data.orders)
    expect(result.payments).toEqual(data.payments)
    expect(result.restaurants).toEqual(data.restaurants)
  })
  it('rejects non-host edits, invalid dates, unknown members, and removing the host', () => {
    const data = structuredClone(createSeed()),
      a = data.activities[0],
      fields = activityFieldsFrom(a)
    expect(() => editActivity(data, a.id, 'an', fields)).toThrow('只有活動主揪')
    expect(() => editActivity(data, a.id, a.hostId, { ...fields, start: '2026-02-30' })).toThrow(
      '有效的開始日期',
    )
    expect(() => editActivity(data, a.id, a.hostId, { ...fields, end: '2026-12-17' })).toThrow('結束日期')
    expect(() => editActivity(data, a.id, a.hostId, { ...fields, memberIds: ['an'] })).toThrow('主揪必須保留')
    expect(() =>
      editActivity(data, a.id, a.hostId, { ...fields, memberIds: [...fields.memberIds, 'unknown'] }),
    ).toThrow('成員不存在')
  })
  it('prevents shrinking the date range past existing restaurants or expenses', () => {
    const data = structuredClone(createSeed()),
      a = data.activities[0]
    expect(() =>
      editActivity(data, a.id, a.hostId, { ...activityFieldsFrom(a), start: '2026-12-20' }),
    ).toThrow('必須涵蓋')
  })
  it('blocks removal of members referenced by financial or order records', () => {
    const data = structuredClone(createSeed()),
      a = data.activities[0]
    expect(() =>
      editActivity(data, a.id, a.hostId, {
        ...activityFieldsFrom(a),
        memberIds: a.memberIds.filter((id) => id !== 'an'),
      }),
    ).toThrow('已有點餐、代付、分攤或付款紀錄')
  })
  it('removes unused participants from the activity and its restaurant roster without changing shares', () => {
    const data = structuredClone(createSeed()),
      a = data.activities[0]
    data.members.push({ id: 'unused', name: '未參與', color: 'sage', tagline: '' })
    a.memberIds.push('unused')
    data.restaurants[0].memberIds.push('unused')
    const result = editActivity(data, a.id, a.hostId, {
      ...activityFieldsFrom(a),
      memberIds: a.memberIds.filter((id) => id !== 'unused'),
    })
    expect(result.activities[0].memberIds).not.toContain('unused')
    expect(result.restaurants[0].memberIds).not.toContain('unused')
    expect(result.expenses).toEqual(data.expenses)
    expect(result.members).toEqual(data.members)
  })
  it('validates new activities using the same rules as edited activities', () => {
    const data = structuredClone(createSeed()),
      fields = activityFieldsFrom(data.activities[0])
    expect(() => addActivity(data, 'new-id', 'zhe', { ...fields, name: ' ' })).toThrow('活動名稱')
    expect(() => addActivity(data, data.activities[0].id, 'zhe', fields)).toThrow('已存在')
    expect(addActivity(data, 'new-id', 'zhe', fields).activities[0].id).toBe('new-id')
  })
})
describe('activity deletion', () => {
  it('only allows the host and removes all activity records while preserving other activities and collection settings', () => {
    const data = structuredClone(createSeed()),
      a = data.activities[0]
    const ids = new Set(data.restaurants.filter((r) => r.activityId === a.id).map((r) => r.id))
    expect(() => deleteActivity(data, a.id, 'an')).toThrow('只有活動主揪')
    const result = deleteActivity(data, a.id, a.hostId)
    expect(result.activities).toEqual(data.activities.filter((x) => x.id !== a.id))
    expect(result.restaurants.some((r) => r.activityId === a.id)).toBe(false)
    expect(result.menu.some((item) => ids.has(item.restaurantId))).toBe(false)
    expect(result.orders.some((o) => ids.has(o.restaurantId))).toBe(false)
    expect(result.expenses).toEqual(data.expenses.filter((e) => e.activityId !== a.id))
    expect(result.payments).toEqual(data.payments.filter((p) => p.activityId !== a.id))
    expect(result.audit).toEqual(data.audit.filter((entry) => !ids.has(entry.restaurantId)))
    expect(result.members).toEqual(data.members)
    expect(result.collections).toEqual(data.collections)
    expect(() => deleteActivity(result, a.id, a.hostId)).toThrow('不存在')
  })
})
