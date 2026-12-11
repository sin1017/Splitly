import { restaurantTotal, type Data } from './domain'

// Only submitted, non-cancelled orders count. Confirmed bills are excluded to prevent double counting.
export function pendingRestaurantBills(data: Data, activityId: string) {
  const billed = new Set(
    data.expenses.filter((e) => e.activityId === activityId && e.restaurantId).map((e) => e.restaurantId),
  )
  return data.restaurants
    .filter((r) => r.activityId === activityId && !billed.has(r.id))
    .flatMap((restaurant) => {
      const subtotal = restaurantTotal(data, restaurant.id)
      if (!subtotal) return []
      const service = Math.round((subtotal * restaurant.serviceRate) / 100)
      return [{ restaurant, subtotal, service, total: subtotal + service }]
    })
}
