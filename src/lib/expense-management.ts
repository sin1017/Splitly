import { canManage, split, validateExpense, money, type Allocation, type Data, type Expense } from './domain'

export const canEditExpense = (data: Data, expense: Expense, actorId: string) =>
  !expense.restaurantId &&
  (expense.creatorId === actorId ||
    data.activities.find((a) => a.id === expense.activityId)?.hostId === actorId)
export const canDeleteExpense = (data: Data, expense: Expense, actorId: string) =>
  data.activities.find((a) => a.id === expense.activityId)?.hostId === actorId

export function rescaleAllocations(total: number, allocations: Allocation[]): Allocation[] {
  const positive = allocations.filter((a) => a.amount > 0)
  const scaled = split(
    total,
    positive.map((a) => a.memberId),
    positive.map((a) => a.amount),
  )
  return allocations.map((a) => ({
    ...a,
    amount: scaled.find((x) => x.memberId === a.memberId)?.amount || 0,
  }))
}
function appendAudit(
  data: Data,
  before: Expense,
  after: Expense | null,
  actorId: string,
  reason: string,
): Data {
  if (!reason.trim()) throw new Error('請填寫異動原因。')
  const time = new Date().toISOString()
  return {
    ...data,
    expenseAudit: [
      {
        id: crypto.randomUUID(),
        activityId: before.activityId,
        expenseId: before.id,
        actorId,
        time,
        action: after ? ('edit' as const) : ('delete' as const),
        reason: reason.trim(),
        before: structuredClone(before),
        after: after ? structuredClone(after) : null,
      },
      ...(data.expenseAudit || []),
    ],
    audit: before.restaurantId
      ? [
          {
            id: crypto.randomUUID(),
            restaurantId: before.restaurantId,
            actorId,
            time,
            action: after ? '修改支出金額' : '刪除支出',
            before: money(before.total),
            after: after ? money(after.total) : '已刪除支出，保留異動紀錄',
            reason: reason.trim(),
          },
          ...data.audit,
        ]
      : data.audit,
  }
}
export const canEditRestaurantExpense = (data: Data, expense: Expense, actorId: string) => {
  const restaurant = data.restaurants.find(
    (r) => r.id === expense.restaurantId && r.activityId === expense.activityId,
  )
  return !!restaurant && canManage(data, restaurant, actorId)
}
export function editExpense(data: Data, id: string, actorId: string, next: Expense, reason: string): Data {
  const before = data.expenses.find((e) => e.id === id)
  if (!before) throw new Error('支出不存在或已被刪除。')
  if (before.restaurantId) throw new Error('餐廳金額請至點餐頁核算異動。')
  if (!canEditExpense(data, before, actorId)) throw new Error('只有支出建立者或主揪可以編輯金額。')
  return applyExpenseEdit(data, before, actorId, next, reason)
}
export function editRestaurantExpense(
  data: Data,
  id: string,
  actorId: string,
  next: Expense,
  reason: string,
): Data {
  const before = data.expenses.find((e) => e.id === id)
  if (!before) throw new Error('支出不存在或已被刪除。')
  if (!canEditRestaurantExpense(data, before, actorId))
    throw new Error('只有餐廳建立者或主揪可以異動餐廳金額。')
  const restaurant = data.restaurants.find((r) => r.id === before.restaurantId)!
  if (!restaurant.locked) throw new Error('請先鎖定點餐，再核算餐廳金額。')
  return applyExpenseEdit(data, before, actorId, next, reason)
}
function applyExpenseEdit(data: Data, before: Expense, actorId: string, next: Expense, reason: string): Data {
  const id = before.id
  const after = {
    ...next,
    id: before.id,
    activityId: before.activityId,
    creatorId: before.creatorId,
    restaurantId: before.restaurantId,
  }
  validateExpense(after)
  const activity = data.activities.find((a) => a.id === before.activityId)
  if (!activity || [...after.payers, ...after.shares].some((p) => !activity.memberIds.includes(p.memberId)))
    throw new Error('代付與分攤成員必須屬於這個活動。')
  return appendAudit(
    { ...data, expenses: data.expenses.map((e) => (e.id === id ? after : e)) },
    before,
    after,
    actorId,
    reason,
  )
}
export function editExpenseAmount(
  data: Data,
  id: string,
  actorId: string,
  base: number,
  service: number,
  reason: string,
): Data {
  const before = data.expenses.find((e) => e.id === id)
  if (!before) throw new Error('支出不存在或已被刪除。')
  if (before.restaurantId) throw new Error('餐廳金額請至點餐頁核算異動。')
  const total = base + service
  if (![base, service, total].every((n) => Number.isSafeInteger(n) && n >= 0) || total <= 0)
    throw new Error('請輸入有效金額，實付總額需大於 0。')
  return editExpense(
    data,
    id,
    actorId,
    {
      ...before,
      base,
      service,
      total,
      payers: rescaleAllocations(total, before.payers),
      shares: rescaleAllocations(total, before.shares),
    },
    reason,
  )
}
export function deleteExpense(data: Data, id: string, actorId: string, reason: string): Data {
  const before = data.expenses.find((e) => e.id === id)
  if (!before) throw new Error('支出不存在或已被刪除。')
  if (!canDeleteExpense(data, before, actorId)) throw new Error('只有主揪可以刪除支出。')
  return appendAudit(
    { ...data, expenses: data.expenses.filter((e) => e.id !== id) },
    before,
    null,
    actorId,
    reason,
  )
}
