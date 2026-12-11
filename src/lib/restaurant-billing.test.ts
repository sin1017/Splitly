import { expect, it } from 'vitest'
import { createSeed } from '@/mocks/seed'
import { balances } from './domain'
import { pendingRestaurantBills } from './restaurant-billing'

it('shows only submitted uncancelled restaurant orders awaiting a bill, including service', () => {
  const data = structuredClone(createSeed()),
    r = data.restaurants[0],
    order = data.orders[0]
  r.serviceRate = 10
  data.orders = [
    {
      ...order,
      id: 'active',
      restaurantId: r.id,
      price: 10000,
      quantity: 1,
      submitted: true,
      cancelled: false,
    },
    { ...order, id: 'draft', restaurantId: r.id, price: 90000, submitted: false, cancelled: false },
    { ...order, id: 'cancelled', restaurantId: r.id, price: 90000, submitted: true, cancelled: true },
  ]
  data.expenses = []
  expect(pendingRestaurantBills(data, r.activityId)).toEqual([
    { restaurant: r, subtotal: 10000, service: 1000, total: 11000 },
  ])
  expect(pendingRestaurantBills(data, 'another-activity')).toEqual([])
})
it('does not count a confirmed restaurant bill twice, and keeps self-paid self-consumption net at zero', () => {
  const data = structuredClone(createSeed()),
    r = data.restaurants[0],
    template = data.expenses[0]
  data.orders = data.orders.filter((o) => o.restaurantId === r.id)
  data.expenses = [
    {
      ...template,
      activityId: r.activityId,
      restaurantId: r.id,
      total: 11000,
      base: 11000,
      service: 0,
      payers: [{ memberId: 'an', amount: 11000 }],
      shares: [{ memberId: 'an', amount: 11000 }],
    },
  ]
  data.payments = []
  expect(pendingRestaurantBills(data, r.activityId)).toEqual([])
  expect(data.expenses.reduce((total, e) => total + e.total, 0)).toBe(11000)
  expect(balances(data, r.activityId).find((row) => row.memberId === 'an')).toMatchObject({
    paid: 11000,
    share: 11000,
    net: 0,
  })
})
