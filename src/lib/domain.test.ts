import { describe, expect, it } from 'vitest'
import { createSeed } from '@/mocks/seed'
import {
  balances,
  canEditOrder,
  canManage,
  confirmPayment,
  undoPayment,
  freezeRound,
  reopenRound,
  split,
  toCents,
  transfers,
  validateExpense,
} from './domain'

describe('money and shared expenses', () => {
  it('allocates every cent with a deterministic remainder', () => {
    expect(split(100, ['a', 'b', 'c'])).toEqual([
      { memberId: 'a', amount: 34 },
      { memberId: 'b', amount: 33 },
      { memberId: 'c', amount: 33 },
    ])
    expect(split(120000, ['a', 'b', 'c'], [2, 1, 1]).map((a) => a.amount)).toEqual([60000, 30000, 30000])
    expect(() => split(100, ['a', 'a'])).toThrow()
    expect(() => split(100, ['a'], [0])).toThrow()
    expect(() => toCents('10.123')).toThrow()
    expect(toCents('180.05')).toBe(18005)
  })
  it('excludes dinner-only members from travel costs and balances the ledger', () => {
    const data = createSeed(),
      rows = balances(data, 'tainan')
    expect(rows.find((r) => r.memberId === 'an')).toEqual({
      memberId: 'an',
      share: 221000,
      paid: 48000,
      net: -173000,
    })
    expect(rows.find((r) => r.memberId === 'ming')?.share).toBe(0)
    expect(rows.reduce((s, row) => s + row.net, 0)).toBe(0)
    expect(transfers(rows).reduce((s, t) => s + t.amount, 0)).toBe(499000)
    expect(balances(data, 'yilan').every((r) => !r.net)).toBe(true)
  })
  it('rejects mismatched payers and shares rather than saving an inconsistent expense', () => {
    const expense = createSeed().expenses[0]
    expect(() => validateExpense(expense)).not.toThrow()
    expect(() => validateExpense({ ...expense, payers: [{ memberId: 'an', amount: 100 }] })).toThrow(
      '代付合計',
    )
    expect(() => validateExpense({ ...expense, shares: [{ memberId: 'an', amount: 100 }] })).toThrow(
      '分攤合計',
    )
  })
})
describe('restaurant permissions and ordering rounds', () => {
  it('gives the host and creator management rights, independently of the payer', () => {
    const data = createSeed(),
      r = data.restaurants[0]
    expect(r.payerId).toBeNull()
    expect(canManage(data, r, 'an')).toBe(true)
    expect(canManage(data, r, 'zhe')).toBe(true)
    expect(canManage(data, r, 'mei')).toBe(false)
  })
  it('keeps old orders frozen when the next round is reopened', () => {
    const data = createSeed(),
      r = data.restaurants[0],
      old = data.orders[0],
      current = data.orders[2]
    expect(canEditOrder(data, r, old, 'an')).toBe(true) // Creator may correct locked orders.
    expect(canEditOrder(data, r, old, 'mei')).toBe(false)
    expect(canEditOrder(data, r, current, 'mei')).toBe(true)
    const frozen = freezeRound(data, r.id, 'an')
    expect(canEditOrder(frozen, frozen.restaurants[0], frozen.orders[2], 'mei')).toBe(false)
    const reopened = reopenRound(frozen, r.id, 'an')
    expect(reopened.restaurants[0].round).toBe(3)
    expect(reopened.orders[2].frozen).toBe(true)
    expect(canEditOrder(reopened, reopened.restaurants[0], reopened.orders[2], 'mei')).toBe(false)
    expect(() => reopenRound(frozen, r.id, 'mei')).toThrow('只有主揪')
  })
})
describe('payment confirmation', () => {
  it('only settles a reported payment when its receiver confirms it, exactly once', () => {
    const data = createSeed()
    expect(balances(data, 'tainan').find((r) => r.memberId === 'an')?.net).toBe(-173000)
    expect(() => confirmPayment(data, 'p1', 'an')).toThrow('只有收款人')
    const confirmed = confirmPayment(data, 'p1', 'zhe')
    expect(balances(confirmed, 'tainan').find((r) => r.memberId === 'an')?.net).toBe(-123000)
    expect(balances(confirmed, 'tainan').find((r) => r.memberId === 'zhe')?.net).toBe(449000)
    expect(confirmPayment(confirmed, 'p1', 'zhe')).toBe(confirmed)
    expect(balances(confirmed, 'tainan').reduce((s, r) => s + r.net, 0)).toBe(0)
  })
})

it('restores both balances on receipt undo, with receiver authorization and an audit note', () => {
  const data = createSeed()
  const confirmed = confirmPayment(data, 'p1', 'zhe')
  expect(() => undoPayment(confirmed, 'p1', 'an')).toThrow('只有收款人')
  const restored = undoPayment(confirmed, 'p1', 'zhe')
  expect(balances(restored, 'tainan')).toEqual(balances(data, 'tainan'))
  expect(restored.payments.find((p) => p.id === 'p1')?.note).toContain('撤銷確認')
  expect(undoPayment(restored, 'p1', 'zhe')).toBe(restored)
})
