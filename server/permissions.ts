import { z } from 'zod'
import {
  balances,
  transfers,
  canEditOrder,
  canManage,
  validateExpense,
  type Data,
  type Restaurant,
} from '../src/lib/domain'
import { activityFieldsFrom, editActivity } from '../src/lib/activities'
import { canDeleteExpense, canEditExpense, canEditRestaurantExpense } from '../src/lib/expense-management'
import { insist } from './types'
export const same = (a: unknown, b: unknown): boolean => {
  if (a === b) return true
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false
  if (Array.isArray(a) || Array.isArray(b))
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => same(x, b[i]))
  const left = a as Record<string, unknown>,
    right = b as Record<string, unknown>
  const keys = Object.keys(left).filter((k) => left[k] !== undefined),
    other = Object.keys(right).filter((k) => right[k] !== undefined)
  return keys.length === other.length && keys.every((k) => same(left[k], right[k]))
}
export function changed<T extends { id: string }>(before: T[], after: T[]) {
  const old = new Map(before.map((x) => [x.id, x])),
    next = new Map(after.map((x) => [x.id, x]))
  return [...new Set([...old.keys(), ...next.keys()])]
    .filter((id) => !same(old.get(id), next.get(id)))
    .map((id) => ({ before: old.get(id), after: next.get(id) }))
}
function unique(ids: string[]) {
  return new Set(ids).size === ids.length
}
export function integrity(data: Data) {
  const a = data.activities[0]
  insist(a && data.activities.length === 1, '活動資料錯誤', 400)
  insist(
    a.name.trim() &&
      a.name.length <= 80 &&
      z.iso.date().safeParse(a.start).success &&
      z.iso.date().safeParse(a.end).success &&
      a.start <= a.end,
    '活動名稱或日期錯誤',
    400,
  )
  insist(
    a.memberIds.length > 0 &&
      a.memberIds.length <= 100 &&
      unique(a.memberIds) &&
      a.memberIds.includes(a.hostId),
    '活動成員錯誤',
    400,
  )
  const belongs = (id: string) => a.memberIds.includes(id),
    inDates = (date: string) => z.iso.date().safeParse(date).success && date >= a.start && date <= a.end
  for (const key of [
    'restaurants',
    'menu',
    'orders',
    'expenses',
    'payments',
    'audit',
    'expenseAudit',
  ] as const)
    insist(unique((data[key] || []).map((x) => x.id)), '紀錄不可重複', 400)
  insist(
    data.restaurants.length <= 100 && data.menu.length <= 2000,
    '活動資料已達安全容量上限，請分開建立活動',
    413,
  )
  const restaurants = new Map(data.restaurants.map((r) => [r.id, r])),
    menu = new Map(data.menu.map((m) => [m.id, m]))
  for (const r of data.restaurants)
    insist(
      r.activityId === a.id &&
        inDates(r.date) &&
        belongs(r.creatorId) &&
        r.memberIds.length > 0 &&
        unique(r.memberIds) &&
        r.memberIds.every(belongs) &&
        (!r.payerId || belongs(r.payerId)) &&
        r.serviceRate >= 0 &&
        r.serviceRate <= 100 &&
        (r.menuPhotos?.length || 0) <= 4 &&
        r.menuUrl === null,
      '餐廳日期、成員或服務費錯誤',
      400,
    )
  for (const m of data.menu)
    insist(
      restaurants.has(m.restaurantId) && m.name.trim() && m.name.length <= 80 && m.price <= 1_000_000_000,
      '菜單資料錯誤',
      400,
    )
  for (const o of data.orders) {
    const r = restaurants.get(o.restaurantId),
      item = menu.get(o.itemId)
    insist(
      r &&
        item?.restaurantId === r.id &&
        r.memberIds.includes(o.ownerId) &&
        unique(o.participantIds) &&
        o.participantIds.every((id) => r.memberIds.includes(id)) &&
        Number.isSafeInteger(o.price * o.quantity) &&
        o.price * o.quantity <= 1_000_000_000 &&
        o.round <= r.round &&
        (!o.frozen || o.submitted),
      '點餐成員、輪次或金額錯誤',
      400,
    )
  }
  for (const e of data.expenses) {
    validateExpense(e)
    insist(
      e.activityId === a.id &&
        inDates(e.date) &&
        belongs(e.creatorId) &&
        [...e.shares, ...e.payers].every((p) => belongs(p.memberId)) &&
        (!e.restaurantId || restaurants.has(e.restaurantId)),
      '費用日期或成員錯誤',
      400,
    )
  }
  insist(
    unique(data.expenses.filter((e) => e.restaurantId).map((e) => e.restaurantId!)),
    '同間餐廳只能核算一筆支出',
    400,
  )
  for (const p of data.payments)
    insist(
      p.activityId === a.id &&
        belongs(p.fromId) &&
        belongs(p.toId) &&
        p.fromId !== p.toId &&
        p.amount > 0 &&
        (!p.last5 || (p.method === 'bank' && /^\d{5}$/.test(p.last5))),
      '收付款資料錯誤',
      400,
    )
  for (const log of data.audit)
    insist(restaurants.has(log.restaurantId) && belongs(log.actorId), '異動紀錄錯誤', 400)
  for (const log of data.expenseAudit || [])
    insist(log.activityId === a.id && belongs(log.actorId), '費用異動紀錄錯誤', 400)
}
function immutable<T extends object>(old: T, next: T, fields: (keyof T)[]) {
  insist(
    fields.every((k) => same(old[k], next[k])),
    '不可變更紀錄的擁有者或來源',
  )
}
export function authorize(before: Data, next: Data, actor: string) {
  const a = next.activities[0],
    oldActivity = before.activities[0],
    host = a.hostId === actor
  integrity(next)
  if (!oldActivity) insist(host, '只能建立自己主揪的活動')
  else {
    insist(oldActivity.memberIds.includes(actor), '你未參與這個活動')
    if (!same(oldActivity, a)) {
      insist(oldActivity.hostId === actor && a.hostId === oldActivity.hostId, '只有主揪可以修改活動')
      editActivity({ ...before, members: next.members }, a.id, actor, activityFieldsFrom(a))
    }
  }
  const restaurant = (id: string): Restaurant => {
    const r = before.restaurants.find((r) => r.id === id) || next.restaurants.find((r) => r.id === id)
    insist(r, '找不到餐廳', 400)
    return r
  }
  const manage = (id: string) =>
    canManage({ ...next, activities: oldActivity ? [oldActivity] : [a] }, restaurant(id), actor)
  for (const c of changed(before.restaurants, next.restaurants)) {
    insist(c.after, '餐廳請透過刪除活動移除')
    if (c.before) {
      insist(manage(c.before.id), '只有主揪與餐廳建立者可修改餐廳')
      immutable(c.before, c.after, ['activityId', 'creatorId'])
      const delta = c.after.round - c.before.round
      insist(delta === 0 || (delta === 1 && c.before.locked && !c.after.locked), '點餐輪次錯誤', 400)
    } else insist(c.after.creatorId === actor, '餐廳建立者必須是自己')
  }
  for (const c of changed(before.menu, next.menu)) {
    insist(c.after, '請以停售方式停用品項')
    insist(manage(c.after.restaurantId), '沒有菜單管理權限')
    if (c.before) immutable(c.before, c.after, ['restaurantId'])
  }
  for (const c of changed(before.orders, next.orders)) {
    const old = c.before,
      o = c.after,
      r = restaurant((old || o)!.restaurantId)
    if (!old) {
      const item = next.menu.find((m) => m.id === o!.itemId)
      insist(
        o &&
          o.ownerId === actor &&
          !r.locked &&
          !o.frozen &&
          !o.cancelled &&
          !o.submitted &&
          o.round === r.round &&
          item?.available &&
          o.price === item.price &&
          o.name === item.name,
        '只能新增自己的有效點餐草稿',
      )
    } else {
      // Locking a round may only freeze submitted orders; it cannot modify the meal.
      const freezing =
        manage(r.id) &&
        !r.locked &&
        next.restaurants.find((x) => x.id === r.id)?.locked &&
        old.submitted &&
        o &&
        same({ ...old, frozen: true }, o)
      insist(freezing || canEditOrder(before, r, old, actor), '這筆點餐已鎖定或沒有編輯權限')
      if (o) {
        immutable(old, o, ['restaurantId', 'itemId', 'ownerId', 'price', 'name', 'round'])
        insist(o.frozen === old.frozen || freezing, '不能自行更改鎖定狀態')
        insist(!old.submitted || o.submitted, '已送出餐點不可退回草稿')
        insist(!o.cancelled || old.submitted, '草稿應直接刪除')
      } else insist(!old.submitted, '已送出餐點只能取消並保留紀錄')
    }
  }
  for (const c of changed(before.orders, next.orders)) {
    if (c.before?.submitted || c.after?.submitted)
      insist(
        next.audit.some(
          (log) =>
            !before.audit.some((x) => x.id === log.id) &&
            log.restaurantId === (c.before || c.after)!.restaurantId,
        ),
        '送出或修改點餐必須保留異動紀錄',
        400,
      )
  }
  for (const c of changed(before.expenses, next.expenses)) {
    const old = c.before,
      e = c.after
    if (!old) {
      insist(e?.creatorId === actor, '支出建立者必須是自己')
      if (e.restaurantId)
        insist(manage(e.restaurantId) && restaurant(e.restaurantId).locked, '請由餐廳管理者鎖定後核算')
    } else {
      if (e) {
        immutable(old, e, ['activityId', 'creatorId', 'restaurantId'])
        insist(
          old.restaurantId
            ? canEditRestaurantExpense(before, old, actor) && restaurant(old.restaurantId).locked
            : canEditExpense(before, old, actor),
          '沒有支出編輯權限',
        )
      } else insist(canDeleteExpense(before, old, actor), '只有主揪可刪除支出')
      const logs = (next.expenseAudit || []).filter(
        (l) => !(before.expenseAudit || []).some((x) => x.id === l.id) && l.expenseId === old.id,
      )
      insist(
        logs.length === 1 &&
          logs[0].actorId === actor &&
          logs[0].reason.trim() &&
          same(logs[0].before, old) &&
          same(logs[0].after, e || null) &&
          logs[0].action === (e ? 'edit' : 'delete'),
        '修改或刪除支出必須保留正確的異動紀錄',
        400,
      )
    }
  }
  for (const c of changed(before.payments, next.payments)) {
    insist(c.after, '付款紀錄不能直接刪除')
    const p = c.after,
      old = c.before
    if (!old) {
      insist(
        p.status === 'reported' ? p.fromId === actor : p.toId === actor,
        '只有付款人可回報、收款人可確認收款',
      )
      const planned = transfers(balances(before, a.id)).find(
        (t) => t.fromId === p.fromId && t.toId === p.toId,
      )
      const pending = next.payments
        .filter(
          (x) =>
            x.id !== p.id &&
            x.activityId === a.id &&
            x.fromId === p.fromId &&
            x.toId === p.toId &&
            x.status === 'reported',
        )
        .reduce((sum, x) => sum + x.amount, 0)
      insist(planned && p.amount <= planned.amount - pending, '付款超過目前剩餘金額', 400)
    } else {
      immutable(old, p, ['activityId', 'fromId', 'toId', 'amount', 'method', 'last5'])
      insist(actor === old.toId, '只有收款人可確認或撤銷收款')
    }
  }
  for (const log of (next.expenseAudit || []).filter(
    (l) => !(before.expenseAudit || []).some((x) => x.id === l.id),
  )) {
    insist(
      changed(before.expenses, next.expenses).some(
        (c) =>
          c.before &&
          log.expenseId === c.before.id &&
          same(log.before, c.before) &&
          same(log.after, c.after || null) &&
          log.action === (c.after ? 'edit' : 'delete'),
      ),
      '不能新增不對應實際費用異動的紀錄',
      400,
    )
  }
  const related = new Set([
    ...changed(before.restaurants, next.restaurants).map((c) => (c.before || c.after)!.id),
    ...changed(before.menu, next.menu).map((c) => (c.before || c.after)!.restaurantId),
    ...changed(before.orders, next.orders).map((c) => (c.before || c.after)!.restaurantId),
    ...changed(before.expenses, next.expenses)
      .map((c) => (c.before || c.after)!.restaurantId)
      .filter(Boolean),
  ])
  for (const log of next.audit.filter((l) => !before.audit.some((x) => x.id === l.id)))
    insist(related.has(log.restaurantId), '異動紀錄必須對應實際操作', 400)
  for (const key of ['audit', 'expenseAudit'] as const) {
    const old = before[key] || [],
      logs = next[key] || []
    insist(
      old.every((log) => logs.some((n) => same(n, log))) &&
        (old.length === 0 || same(logs.slice(-old.length), old)),
      '不能修改、刪除或重排既有異動紀錄',
    )
    for (const log of logs.filter((l) => !old.some((x) => x.id === l.id)))
      insist(log.actorId === actor && log.reason.trim(), '異動紀錄必須記錄操作人與原因', 400)
  }
  for (const c of changed(before.restaurants, next.restaurants))
    if (c.before)
      insist(
        next.audit.some(
          (log) => !before.audit.some((x) => x.id === log.id) && log.restaurantId === c.before!.id,
        ),
        '餐廳異動必須保留紀錄',
        400,
      )
  for (const c of changed(before.menu, next.menu))
    if (c.before)
      insist(
        next.audit.some(
          (log) => !before.audit.some((x) => x.id === log.id) && log.restaurantId === c.before!.restaurantId,
        ),
        '菜單異動必須保留紀錄',
        400,
      )
}
export function stampAudits(before: Data, next: Data) {
  const time = new Date().toISOString()
  return {
    ...next,
    audit: next.audit.map((l) => (before.audit.some((x) => x.id === l.id) ? l : { ...l, time })),
    expenseAudit: (next.expenseAudit || []).map((l) =>
      (before.expenseAudit || []).some((x) => x.id === l.id) ? l : { ...l, time },
    ),
  }
}
