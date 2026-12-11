import { describe, expect, it } from 'vitest'
import { createSeed } from '@/mocks/seed'
import { balances, confirmPayment } from './domain'
import {
  canDeleteExpense,
  canEditExpense,
  deleteExpense,
  editExpense,
  editRestaurantExpense,
  canEditRestaurantExpense,
  editExpenseAmount,
} from './expense-management'

function fixture() {
  const data = structuredClone(createSeed())
  const expense = data.expenses[0]
  expense.creatorId = 'an'
  return { data, expense }
}
describe('expense permissions and audit history', () => {
  it('lets the creator and host edit, but reserves deletion for the host', () => {
    const { data, expense } = fixture()
    expect(canEditExpense(data, expense, 'an')).toBe(true)
    expect(canEditExpense(data, expense, 'zhe')).toBe(true)
    expect(canEditExpense(data, expense, 'mei')).toBe(false)
    expect(canDeleteExpense(data, expense, 'an')).toBe(false)
    expect(canDeleteExpense(data, expense, 'zhe')).toBe(true)
    expect(() => editExpenseAmount(data, expense.id, 'mei', expense.base, expense.service, '修改')).toThrow(
      '只有支出建立者或主揪',
    )
    expect(() => deleteExpense(data, expense.id, 'an', '刪除')).toThrow('只有主揪')
  })
  it('requires a reason, validates money, and preserves the original creator when the host edits', () => {
    const { data, expense } = fixture()
    expect(() => editExpenseAmount(data, expense.id, 'an', 20000, 0, ' ')).toThrow('異動原因')
    expect(() => editExpenseAmount(data, expense.id, 'an', -1, 0, '修改')).toThrow('有效金額')
    expect(() => deleteExpense(data, expense.id, 'zhe', '')).toThrow('異動原因')
    const result = editExpenseAmount(data, expense.id, 'zhe', 20001, 100, '更新帳單')
    const edited = result.expenses.find((e) => e.id === expense.id)!
    expect(edited.creatorId).toBe('an')
    expect(edited.total).toBe(20101)
    expect(edited.shares.reduce((s, p) => s + p.amount, 0)).toBe(edited.total)
    expect(edited.payers.reduce((s, p) => s + p.amount, 0)).toBe(edited.total)
    expect(result.expenseAudit?.[0]).toMatchObject({
      actorId: 'zhe',
      reason: '更新帳單',
      action: 'edit',
      before: expense,
      after: edited,
    })
    expect(canEditExpense(result, edited, 'an')).toBe(true)
    expect(data.expenses[0]).toEqual(expense)
  })
  it('keeps confirmed repayments and preserves full snapshots after an edited expense is deleted', () => {
    const { data, expense } = fixture()
    const paid = confirmPayment(data, 'p1', 'zhe')
    const edited = editExpenseAmount(paid, expense.id, 'an', 20000, 0, '實際帳單較低')
    const removed = deleteExpense(edited, expense.id, 'zhe', '重複登錄')
    expect(removed.expenses.some((e) => e.id === expense.id)).toBe(false)
    expect(removed.payments).toEqual(paid.payments)
    expect(removed.expenseAudit).toHaveLength(2)
    expect(removed.expenseAudit?.[0]).toMatchObject({
      action: 'delete',
      actorId: 'zhe',
      reason: '重複登錄',
      after: null,
      before: { total: 20000 },
    })
    expect(removed.expenseAudit?.[1].before).toEqual(expense)
    expect(balances(removed, expense.activityId).reduce((sum, r) => sum + r.net, 0)).toBe(0)
  })
  it('keeps restaurant expenses read-only in expenses and uses the restaurant creator for billing permission', () => {
    const { data, expense } = fixture()
    const restaurant = data.restaurants[0]
    restaurant.locked = true
    expense.restaurantId = restaurant.id
    expense.creatorId = 'mei'
    const next = { ...expense, creatorId: 'zhe' }
    for (const actor of ['an', 'zhe', 'mei']) {
      expect(canEditExpense(data, expense, actor)).toBe(false)
      expect(() => editExpenseAmount(data, expense.id, actor, 20000, 0, '修改')).toThrow('點餐頁')
      expect(() => editExpense(data, expense.id, actor, next, '修改')).toThrow('點餐頁')
    }
    expect(canEditRestaurantExpense(data, expense, 'an')).toBe(true)
    expect(canEditRestaurantExpense(data, expense, 'zhe')).toBe(true)
    expect(canEditRestaurantExpense(data, expense, 'mei')).toBe(false)
    expect(() => editRestaurantExpense(data, expense.id, 'mei', next, '重新核算')).toThrow(
      '只有餐廳建立者或主揪',
    )
    const changed = editRestaurantExpense(data, expense.id, 'an', next, '重新核算')
    expect(changed.expenses[0].creatorId).toBe('mei')
    expect(changed.audit[0]).toMatchObject({
      restaurantId: expense.restaurantId,
      actorId: 'an',
      action: '修改支出金額',
      reason: '重新核算',
    })
    expect(changed.expenseAudit?.[0].reason).toBe('重新核算')
    expect(canDeleteExpense(data, expense, 'an')).toBe(false)
    expect(canDeleteExpense(data, expense, 'zhe')).toBe(true)
    restaurant.locked = false
    expect(() => editRestaurantExpense(data, expense.id, 'an', next, '重新核算')).toThrow('請先鎖定')
  })
})
