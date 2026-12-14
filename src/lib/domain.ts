export type Id = string
export type Method = 'bank' | 'cash' | 'linepay'
export type Member = { id: Id; name: string; color: string; tagline: string }
export type Allocation = { memberId: Id; amount: number }
export type Activity = {
  id: Id
  name: string
  location: string
  purpose: '旅行' | '聚餐' | '其他'
  start: string
  end: string
  hostId: Id
  memberIds: Id[]
  closed: boolean
}
export type Restaurant = {
  id: Id
  activityId: Id
  name: string
  title: string
  date: string
  creatorId: Id
  memberIds: Id[]
  serviceRate: number
  round: number
  locked: boolean
  payerId: Id | null
  menuPhotos?: { name: string; url: string }[]
  menuUrl: string | null
}
export type MenuItem = {
  id: Id
  restaurantId: Id
  name: string
  category: string
  recognizedCategory?: boolean
  description?: string
  price: number
  drink: boolean
  available: boolean
}
export type Order = {
  id: Id
  restaurantId: Id
  itemId: Id
  ownerId: Id
  name: string
  price: number
  quantity: number
  participantIds: Id[]
  note: string
  sugar: string
  ice: string
  submitted: boolean
  frozen: boolean
  cancelled: boolean
  round: number
}
export type Expense = {
  id: Id
  activityId: Id
  name: string
  category: string
  date: string
  base: number
  service: number
  total: number
  payers: Allocation[]
  shares: Allocation[]
  creatorId: Id
  note: string
  restaurantId?: Id
}
export type Payment = {
  id: Id
  activityId: Id
  fromId: Id
  toId: Id
  amount: number
  status: 'reported' | 'confirmed'
  method: Method
  last5: string
  note: string
}
export type Collection = {
  memberId: Id
  bank: boolean
  cash: boolean
  linepay: boolean
  bankCode: string
  account: string
  linepayNote: string
}
export type Audit = {
  id: Id
  restaurantId: Id
  actorId: Id
  time: string
  action: string
  before: string
  after: string
  reason: string
}
export type ExpenseAudit = {
  id: Id
  activityId: Id
  expenseId: Id
  actorId: Id
  time: string
  action: 'edit' | 'delete'
  reason: string
  before: Expense
  after: Expense | null
}
export type Data = {
  version: 1
  members: Member[]
  activities: Activity[]
  restaurants: Restaurant[]
  menu: MenuItem[]
  orders: Order[]
  expenses: Expense[]
  payments: Payment[]
  collections: Collection[]
  audit: Audit[]
  expenseAudit?: ExpenseAudit[]
}
export type Balance = { memberId: Id; share: number; paid: number; net: number }
export type Transfer = { fromId: Id; toId: Id; amount: number }

export function split(total: number, ids: Id[], weights = ids.map(() => 1)): Allocation[] {
  if (
    !Number.isSafeInteger(total) ||
    total < 0 ||
    !ids.length ||
    new Set(ids).size !== ids.length ||
    weights.length !== ids.length ||
    weights.some((w) => !Number.isFinite(w) || w <= 0)
  )
    throw new Error('請確認分攤成員與金額。')
  const sum = weights.reduce((a, b) => a + b, 0)
  const raw = weights.map((w) => (total * w) / sum)
  const values = raw.map(Math.floor)
  const remainder = total - values.reduce((a, b) => a + b, 0)
  const priority = raw
    .map((v, i) => ({ i, fraction: v - values[i] }))
    .sort((a, b) => b.fraction - a.fraction || a.i - b.i)
  for (let i = 0; i < remainder; i++) values[priority[i].i]++
  return ids.map((memberId, i) => ({ memberId, amount: values[i] }))
}
export const orderTotal = (o: Order) => o.price * o.quantity
export const restaurantTotal = (data: Data, id: Id) =>
  data.orders
    .filter((o) => o.restaurantId === id && o.submitted && !o.cancelled)
    .reduce((s, o) => s + orderTotal(o), 0)
export const canManage = (data: Data, r: Restaurant, memberId: Id) =>
  r.creatorId === memberId || data.activities.find((a) => a.id === r.activityId)?.hostId === memberId
export const canEditOrder = (data: Data, r: Restaurant, o: Order, memberId: Id) =>
  !o.cancelled && (canManage(data, r, memberId) || (o.ownerId === memberId && !r.locked && !o.frozen))
export function balances(data: Data, activityId: Id): Balance[] {
  const a = data.activities.find((a) => a.id === activityId)
  const rows = (a?.memberIds ?? []).map((memberId) => ({ memberId, share: 0, paid: 0, net: 0 }))
  for (const e of data.expenses.filter((e) => e.activityId === activityId)) {
    for (const allocation of e.shares) {
      const row = rows.find((r) => r.memberId === allocation.memberId)
      if (row) row.share += allocation.amount
    }
    for (const allocation of e.payers) {
      const row = rows.find((r) => r.memberId === allocation.memberId)
      if (row) row.paid += allocation.amount
    }
  }
  for (const row of rows) row.net = row.paid - row.share
  for (const p of data.payments.filter((p) => p.activityId === activityId && p.status === 'confirmed')) {
    const from = rows.find((r) => r.memberId === p.fromId),
      to = rows.find((r) => r.memberId === p.toId)
    if (from && to) {
      from.net += p.amount
      to.net -= p.amount
    }
  }
  return rows
}
export function transfers(rows: Balance[]): Transfer[] {
  const debtors = rows.filter((r) => r.net < 0).map((r) => ({ id: r.memberId, amount: -r.net }))
  const creditors = rows.filter((r) => r.net > 0).map((r) => ({ id: r.memberId, amount: r.net }))
  const result: Transfer[] = []
  let i = 0,
    j = 0
  while (i < debtors.length && j < creditors.length) {
    const amount = Math.min(debtors[i].amount, creditors[j].amount)
    if (amount) result.push({ fromId: debtors[i].id, toId: creditors[j].id, amount })
    debtors[i].amount -= amount
    creditors[j].amount -= amount
    if (!debtors[i].amount) i++
    if (!creditors[j].amount) j++
  }
  return result
}
export function validateExpense(e: Expense) {
  if (
    !e.name.trim() ||
    !e.shares.length ||
    !e.payers.length ||
    !Number.isSafeInteger(e.total) ||
    e.total <= 0
  )
    throw new Error('請填寫名稱、有效金額、代付者與分攤成員。')
  if (
    e.total !== e.base + e.service ||
    [e.base, e.service, ...e.shares.map((x) => x.amount), ...e.payers.map((x) => x.amount)].some(
      (n) => !Number.isSafeInteger(n) || n < 0,
    )
  )
    throw new Error('金額格式不正確。')
  if (
    new Set(e.shares.map((x) => x.memberId)).size !== e.shares.length ||
    new Set(e.payers.map((x) => x.memberId)).size !== e.payers.length
  )
    throw new Error('成員不可重複。')
  if (e.shares.reduce((s, x) => s + x.amount, 0) !== e.total) throw new Error('分攤合計必須等於實付總額。')
  if (e.payers.reduce((s, x) => s + x.amount, 0) !== e.total) throw new Error('代付合計必須等於實付總額。')
}
export function freezeRound(data: Data, id: Id, actorId: Id): Data {
  const r = data.restaurants.find((r) => r.id === id)
  if (!r || !canManage(data, r, actorId)) throw new Error('只有主揪與餐廳建立者可以鎖定點餐。')
  if (r.locked) throw new Error('這一輪已鎖定。')
  return {
    ...data,
    restaurants: data.restaurants.map((x) => (x.id === id ? { ...x, locked: true } : x)),
    orders: data.orders.map((o) => (o.restaurantId === id && o.submitted ? { ...o, frozen: true } : o)),
  }
}
export function reopenRound(data: Data, id: Id, actorId: Id): Data {
  const r = data.restaurants.find((r) => r.id === id)
  if (!r || !canManage(data, r, actorId)) throw new Error('只有主揪與餐廳建立者可以開放加點。')
  if (!r.locked) throw new Error('目前已開放點餐。')
  return {
    ...data,
    restaurants: data.restaurants.map((x) => (x.id === id ? { ...x, locked: false, round: x.round + 1 } : x)),
  }
}
export function confirmPayment(data: Data, id: Id, actorId: Id): Data {
  const p = data.payments.find((p) => p.id === id)
  if (!p || p.toId !== actorId) throw new Error('只有收款人可以確認收到款項。')
  if (p.status === 'confirmed') return data
  return { ...data, payments: data.payments.map((x) => (x.id === id ? { ...x, status: 'confirmed' } : x)) }
}
export function toCents(value: string): number {
  if (!/^\d+(?:\.\d{1,2})?$/.test(value.trim())) throw new Error('金額最多填寫兩位小數。')
  const result = Math.round(Number(value) * 100)
  if (!Number.isSafeInteger(result) || result < 0 || result > 1_000_000_000)
    throw new Error('請輸入有效金額。')
  return result
}
export const money = (cents: number, symbol = true) =>
  (symbol ? 'NT$ ' : '') + (cents / 100).toLocaleString('zh-TW', { maximumFractionDigits: 2 })
export const shortDate = (date: string) => date.slice(5).replace('-', '/')

export function undoPayment(data: Data, id: Id, actorId: Id): Data {
  const payment = data.payments.find((p) => p.id === id)
  if (!payment || payment.toId !== actorId) throw new Error('只有收款人可以撤銷收款確認。')
  if (payment.status !== 'confirmed') return data
  return {
    ...data,
    payments: data.payments.map((p) =>
      p.id === id
        ? {
            ...p,
            status: 'reported',
            note: `${p.note}\n${new Date().toISOString()} 收款人撤銷確認，恢復待確認。`.trim(),
          }
        : p,
    ),
  }
}
