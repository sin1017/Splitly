import { Modal, Status } from '@/components/shared'
import { money, orderTotal, restaurantTotal, type Restaurant } from '@/lib/domain'
import { useApp } from '@/lib/use-app'
export function OrderSummary({
  restaurant: r,
  open,
  onOpenChange,
}: {
  restaurant: Restaurant
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { data, memberId } = useApp()
  const orders = data.orders.filter((o) => o.restaurantId === r.id)
  const subtotal = restaurantTotal(data, r.id)
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="大家的點餐"
      description="只列入有效、已送出的餐點，草稿與取消餐點不計。"
      wide
    >
      <div className="form-stack">
        {orders
          .filter((o) => o.submitted && !o.cancelled)
          .map((o) => (
            <div
              className="flex justify-between gap-3.5 py-3 px-0 border-b border-solid border-b-border [&_h3]:mt-[9px] [&_h3]:mb-[5px] [&_h3]:mx-0 [&_h3]:text-[0.95rem] [&_p]:text-xs [&_p]:text-[#94a183] max-md:[&_p]:text-sm max-md:[&_p]:leading-[1.8] [&>strong]:whitespace-nowrap [&>strong]:text-[0.9rem]"
              key={o.id}
            >
              <div>
                <Status>第 {o.round} 輪</Status>
                <h3>
                  {o.name} × {o.quantity}
                </h3>
                <p>
                  {o.ownerId === memberId ? '我' : data.members.find((m) => m.id === o.ownerId)?.name} ·{' '}
                  {o.sugar && `${o.sugar}/${o.ice}`} {o.note}
                </p>
              </div>
              <strong>{money(orderTotal(o))}</strong>
            </div>
          ))}
        <div className="amount-preview">
          <span>餐點小計</span>
          <strong>{money(subtotal)}</strong>
        </div>
      </div>
    </Modal>
  )
}
