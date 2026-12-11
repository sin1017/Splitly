import { auditEntry, orderDescription } from '@/features/orders/model/order-audit'
import {
  canEditOrder,
  freezeRound,
  orderTotal,
  reopenRound,
  split,
  type MenuItem,
  type Order,
  type Restaurant,
} from '@/lib/domain'
import { useApp } from '@/lib/use-app'
import { useState } from 'react'
import { toast } from 'sonner'
export function useRestaurantOrders(r: Restaurant) {
  const { data, memberId, update, pending } = useApp()
  const [view, setView] = useState('mine'),
    [editing, setEditing] = useState<{ item: MenuItem; order?: Order } | null>(null)
  const [settings, setSettings] = useState(false),
    [menuView, setMenuView] = useState(false),
    [log, setLog] = useState(false),
    [lock, setLock] = useState(false),
    [summary, setSummary] = useState(false),
    [billing, setBilling] = useState(false),
    [importing, setImporting] = useState(false)
  const [menuEdit, setMenuEdit] = useState<MenuItem | 'new' | null>(null),
    [cancelling, setCancelling] = useState<Order | null>(null),
    [reason, setReason] = useState('')
  const menu = data.menu.filter((i) => i.restaurantId === r.id)
  const orders = data.orders.filter((o) => o.restaurantId === r.id),
    mine = orders.filter((o) => o.ownerId === memberId),
    drafts = mine.filter((o) => !o.submitted && !o.cancelled)
  const shown = view === 'mine' ? mine : orders.filter((o) => o.submitted)
  const myEstimated = orders
    .filter((o) => o.submitted && !o.cancelled && o.participantIds.includes(memberId))
    .reduce(
      (s, o) =>
        s +
        (split(orderTotal(o) + Math.round((orderTotal(o) * r.serviceRate) / 100), o.participantIds).find(
          (x) => x.memberId === memberId,
        )?.amount || 0),
      0,
    )
  async function sendOrders() {
    try {
      await update((current) => {
        const restaurant = current.restaurants.find((x) => x.id === r.id)!
        if (restaurant.locked || !restaurant.memberIds.includes(memberId)) throw new Error('目前不接受點餐。')
        const ready = current.orders.filter(
          (o) => o.restaurantId === r.id && o.ownerId === memberId && !o.submitted && !o.cancelled,
        )
        if (!ready.length) throw new Error('目前沒有尚未送出的餐點。')
        return {
          ...current,
          orders: current.orders.map((o) =>
            ready.some((x) => x.id === o.id) ? { ...o, submitted: true, round: restaurant.round } : o,
          ),
          audit: [
            auditEntry(
              r.id,
              memberId,
              '送出點餐',
              '尚未送出',
              ready.map(orderDescription).join('；'),
              `第 ${restaurant.round} 輪點餐`,
            ),
            ...current.audit,
          ],
        }
      }, `已送出 ${drafts.length} 項餐點`)
    } catch {
      /* Error shown by shared mutation handler. */
    }
  }
  async function changeRound(reopen: boolean) {
    try {
      await update(
        (current) => {
          const next = reopen ? reopenRound(current, r.id, memberId) : freezeRound(current, r.id, memberId)
          return {
            ...next,
            audit: [
              auditEntry(
                r.id,
                memberId,
                reopen ? `重新開放第 ${r.round + 1} 輪` : `鎖定第 ${r.round} 輪`,
                reopen ? '已鎖定' : '點餐開放中',
                reopen ? '接受新加點，原單仍鎖定' : '本輪已送出餐點維持鎖定',
                reopen ? '重新開放加點' : '準備向店家送單',
              ),
              ...current.audit,
            ],
          }
        },
        reopen ? '已開放加點，原單維持鎖定' : '已鎖定本輪點餐',
      )
      setLock(false)
    } catch {
      /* Shared error toast. */
    }
  }
  async function cancel() {
    if (!cancelling) return
    const required = cancelling.submitted && (cancelling.frozen || cancelling.ownerId !== memberId)
    if (required && !reason.trim()) {
      toast.error('請填寫取消原因')
      return
    }
    try {
      await update(
        (current) => {
          const original = current.orders.find((o) => o.id === cancelling.id)!
          const restaurant = current.restaurants.find((x) => x.id === r.id)!
          if (!canEditOrder(current, restaurant, original, memberId))
            throw new Error('這筆餐點目前不可修改。')
          return {
            ...current,
            orders: original.submitted
              ? current.orders.map((o) => (o.id === original.id ? { ...o, cancelled: true } : o))
              : current.orders.filter((o) => o.id !== original.id),
            audit: original.submitted
              ? [
                  auditEntry(
                    r.id,
                    memberId,
                    '取消餐點',
                    orderDescription(original),
                    '已取消，不納入訂餐金額',
                    reason || '調整自己的點餐',
                  ),
                  ...current.audit,
                ]
              : current.audit,
          }
        },
        cancelling.submitted ? '已取消餐點，原紀錄仍保留' : '已刪除草稿',
      )
      setCancelling(null)
    } catch {
      /* Shared error toast. */
    }
  }
  return {
    data,
    memberId,
    update,
    pending,
    view,
    setView,
    editing,
    setEditing,
    settings,
    setSettings,
    menuView,
    setMenuView,
    log,
    setLog,
    lock,
    setLock,
    summary,
    setSummary,
    billing,
    setBilling,
    importing,
    setImporting,
    menuEdit,
    setMenuEdit,
    cancelling,
    setCancelling,
    reason,
    setReason,
    menu,
    mine,
    drafts,
    shown,
    myEstimated,
    sendOrders,
    changeRound,
    cancel,
  }
}
