import { Choice, MemberPicker, Modal, SubmitButton } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { canEditOrder, money, type MenuItem, type Order, type Restaurant } from '@/lib/domain'
import { useApp } from '@/lib/use-app'
import { useState } from 'react'

export function OrderForm({
  restaurant,
  item,
  existing,
  onClose,
}: {
  restaurant: Restaurant
  item: MenuItem
  existing?: Order
  onClose: () => void
}) {
  const { memberId, update } = useApp()
  const [quantity, setQuantity] = useState(existing?.quantity || 1),
    [sharing, setSharing] = useState(existing && existing.participantIds.length > 1 ? 'shared' : 'personal'),
    [ids, setIds] = useState(existing?.participantIds || [memberId]),
    [note, setNote] = useState(existing?.note || ''),
    [sugar, setSugar] = useState(existing?.sugar || '微糖'),
    [ice, setIce] = useState(existing?.ice || '少冰'),
    [reason, setReason] = useState(''),
    [error, setError] = useState('')
  const price = existing?.price ?? item.price
  const needsReason = existing?.submitted && (existing.frozen || existing.ownerId !== memberId)
  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    try {
      if (
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 99 ||
        (sharing === 'shared' && !ids.length)
      )
        throw new Error('請確認數量與分攤成員。')
      if (needsReason && !reason.trim()) throw new Error('修正他人或已鎖定餐點，請填寫原因。')
      await update(
        (current) => {
          const r = current.restaurants.find((x) => x.id === restaurant.id)!
          const original = existing ? current.orders.find((x) => x.id === existing.id) : undefined
          if (!original && !current.menu.find((i) => i.id === item.id)?.available)
            throw new Error('這個品項目前不供應。')
          if (
            original
              ? !canEditOrder(current, r, original, memberId)
              : r.locked || !r.memberIds.includes(memberId)
          )
            throw new Error('點餐權限或鎖定狀態已改變，請重新確認。')
          const order: Order = {
            id: existing?.id || crypto.randomUUID(),
            restaurantId: r.id,
            itemId: item.id,
            ownerId: existing?.ownerId || memberId,
            name: existing?.name || item.name,
            price,
            quantity,
            participantIds: sharing === 'personal' ? [existing?.ownerId || memberId] : ids,
            note,
            sugar: item.drink ? sugar : '',
            ice: item.drink ? ice : '',
            submitted: original?.submitted || false,
            frozen: original?.frozen || false,
            cancelled: false,
            round: original?.round || r.round,
          }
          return {
            ...current,
            orders: original
              ? current.orders.map((x) => (x.id === original.id ? order : x))
              : [...current.orders, order],
            audit: original?.submitted
              ? [
                  {
                    id: crypto.randomUUID(),
                    restaurantId: r.id,
                    actorId: memberId,
                    time: new Date().toISOString(),
                    action: '修改點餐',
                    before: `${original.name} × ${original.quantity}・${money(original.price * original.quantity)}・${original.sugar}/${original.ice}・${original.note || '無備註'}・分攤 ${original.participantIds.join('、')}`,
                    after: `${order.name} × ${order.quantity}・${money(price * quantity)}・${order.sugar}/${order.ice}・${note || '無備註'}・分攤 ${order.participantIds.join('、')}`,
                    reason: reason || '調整自己的點餐',
                  },
                  ...current.audit,
                ]
              : current.audit,
          }
        },
        existing ? '已更新點餐' : '已加入草稿',
      )
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : '無法儲存')
    }
  }
  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title={existing ? '編輯點餐' : item.name}
      description={existing ? '既有餐點保留原單價，所有已送出異動可追蹤。' : restaurant.name}
    >
      <form className="form-stack" onSubmit={submit}>
        <div className="flex items-center justify-between panel-frame rounded-[10px] p-[19px] [&_p]:text-xs [&_p]:text-[#9ca99b] [&_p]:mt-[5px] [&>strong]:text-[#5a7e5f] [&>strong]:font-[550]">
          <div>
            <h3>{existing?.name || item.name}</h3>
            <p>{item.category}</p>
          </div>
          <strong>{money(price)}</strong>
        </div>
        <div className="flex items-center justify-between gap-4 [&>label]:text-sm [&>label]:text-[#688067] [&>div]:flex [&>div]:items-center [&>div]:gap-[9px] [&_input]:w-15 [&_input]:text-center [&_button]:w-10 [&_button]:p-2!">
          <label htmlFor="order-quantity">數量</label>
          <div>
            <Button
              type="button"
              variant="outline"
              aria-label="減少數量"
              disabled={quantity <= 1}
              onClick={() => setQuantity(quantity - 1)}
            >
              −
            </Button>
            <Input
              id="order-quantity"
              type="number"
              min={1}
              max={99}
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
            />
            <Button
              type="button"
              variant="outline"
              aria-label="增加數量"
              disabled={quantity >= 99}
              onClick={() => setQuantity(quantity + 1)}
            >
              ＋
            </Button>
          </div>
        </div>
        {item.drink && (
          <div className="form-grid">
            <Choice
              label="甜度"
              value={sugar}
              onChange={setSugar}
              options={['正常糖', '半糖', '微糖', '無糖'].map((value) => ({ value, label: value }))}
            />
            <Choice
              label="冰量"
              value={ice}
              onChange={setIce}
              options={['正常冰', '少冰', '去冰', '熱飲'].map((value) => ({ value, label: value }))}
            />
          </div>
        )}
        <Choice
          label="這份餐點由誰享用？"
          value={sharing}
          onChange={setSharing}
          options={[
            { value: 'personal', label: '個人獨享' },
            { value: 'shared', label: '指定成員共享', hint: '可全選，再取消不參加的人' },
          ]}
        />
        {sharing === 'shared' && <MemberPicker ids={restaurant.memberIds} selected={ids} onChange={setIds} />}
        <div className="form-field">
          <label htmlFor="order-note">
            特殊要求／備註 <span>選填</span>
          </label>
          <Textarea
            id="order-note"
            placeholder="例如：不加香菜、醬料另外放"
            value={note}
            maxLength={500}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
        {existing?.submitted && (
          <div className="form-field">
            <label htmlFor="order-reason">
              修改原因 <span>{needsReason ? '必填' : '選填'}</span>
            </label>
            <Textarea
              id="order-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="例如：餐點未到、店家更換餐點"
              required={needsReason}
            />
          </div>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <span className="mr-auto flex flex-col text-[0.7rem] text-[#9ca895] gap-1 [&>strong]:text-[1.1rem] [&>strong]:text-[#4a784c]">
            小計 <strong>{money(price * (quantity || 0))}</strong>
          </span>
          <SubmitButton>{existing ? '儲存修改' : '加入點餐草稿'}</SubmitButton>
        </div>
      </form>
    </Modal>
  )
}
