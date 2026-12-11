import { money, orderTotal, type Order } from '@/lib/domain'

export function auditEntry(
  restaurantId: string,
  actorId: string,
  action: string,
  before: string,
  after: string,
  reason: string,
) {
  return {
    id: crypto.randomUUID(),
    restaurantId,
    actorId,
    action,
    before,
    after,
    reason,
    time: new Date().toISOString(),
  }
}

export function orderDescription(o: Order) {
  return `${o.name} × ${o.quantity} · ${money(orderTotal(o))}${o.sugar ? ` · ${o.sugar}/${o.ice}` : ''} · ${o.note || '無備註'}`
}
