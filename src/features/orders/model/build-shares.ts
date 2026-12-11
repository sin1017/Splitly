import { orderTotal, split, type Data, type Restaurant } from '@/lib/domain'

export function buildShares(data: Data, r: Restaurant, total: number) {
  const base: Record<string, number> = {}
  for (const order of data.orders.filter((o) => o.restaurantId === r.id && o.submitted && !o.cancelled))
    for (const a of split(orderTotal(order), order.participantIds))
      base[a.memberId] = (base[a.memberId] || 0) + a.amount
  const ids = Object.keys(base).filter((id) => base[id] > 0)
  return split(
    total,
    ids,
    ids.map((id) => base[id]),
  )
}
