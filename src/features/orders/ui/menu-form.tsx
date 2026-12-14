import { menuCategories } from '../model/menu-categories'
import { Choice, Modal, SubmitButton } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { auditEntry } from '@/features/orders/model/order-audit'
import { canManage, money, toCents, type MenuItem, type Restaurant } from '@/lib/domain'
import { useApp } from '@/lib/use-app'
import { useState, type FormEvent } from 'react'

export function MenuForm({
  restaurant: r,
  item,
  onClose,
}: {
  restaurant: Restaurant
  item?: MenuItem
  onClose: () => void
}) {
  const { memberId, update } = useApp()
  const [name, setName] = useState(item?.name || ''),
    [price, setPrice] = useState(item ? String(item.price / 100) : ''),
    [category, setCategory] = useState(item?.category === '一起分享' ? '小菜' : item?.category || '主食'),
    [description, setDescription] = useState(item?.description || ''),
    [available, setAvailable] = useState(item?.available ?? true),
    [reason, setReason] = useState(''),
    [error, setError] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    try {
      const amount = toCents(price)
      if (!name.trim() || (item && !reason.trim())) throw new Error('請填寫品項名稱與修改原因。')
      await update((current) => {
        if (!canManage(current, r, memberId)) throw new Error('沒有菜單管理權限')
        const next: MenuItem = {
          id: item?.id || crypto.randomUUID(),
          restaurantId: r.id,
          name: name.trim(),
          price: amount,
          category,
          recognizedCategory: !!item?.recognizedCategory && category !== '其他',
          description: description.trim(),
          drink: category === '飲料',
          available,
        }
        return {
          ...current,
          menu: item ? current.menu.map((i) => (i.id === item.id ? next : i)) : [...current.menu, next],
          audit: [
            auditEntry(
              r.id,
              memberId,
              item ? '編輯菜單品項' : '新增菜單品項',
              item
                ? `${item.name}・${money(item.price)}・${item.category}・${item.description || '無餐點說明'}`
                : '尚未建立',
              `${name}・${money(amount)}・${category}・${description.trim() || '無餐點說明'}・${available ? '供應中' : '售完'}`,
              reason || '建立菜單',
            ),
            ...current.audit,
          ],
        }
      }, '已更新菜單，既有點餐保留原單價')
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : '無法儲存')
    }
  }
  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title={item ? '編輯菜單品項' : '新增菜單品項'}
      description="品項更新只影響後續點餐，既有訂單會保留原單價。"
    >
      <form className="form-stack" onSubmit={submit}>
        <div className="form-field">
          <label htmlFor="item-name">品項名稱</label>
          <Input
            id="item-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={80}
          />
        </div>
        <div className="form-grid">
          <div className="form-field">
            <label htmlFor="item-price">單價</label>
            <Input
              id="item-price"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              inputMode="decimal"
              required
            />
          </div>
          <Choice
            label="分類"
            value={category}
            onChange={setCategory}
            options={[...new Set([...menuCategories, category])].map((value) => ({
              value,
              label: value,
            }))}
          />
        </div>
        <div className="form-field">
          <label htmlFor="item-description">餐點說明／注意事項・選填</label>
          <Textarea
            id="item-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={1000}
            placeholder="例如：含牛肉、微辣、含花生或奶製品；也可填寫風味與食材介紹"
          />
        </div>
        <label className="flex items-center gap-3 min-h-11 text-sm text-[#6d846b]">
          <Checkbox checked={available} onCheckedChange={(checked) => setAvailable(!!checked)} />
          目前可以點餐
        </label>
        {item && (
          <div className="form-field">
            <label htmlFor="menu-reason">修改原因</label>
            <Textarea id="menu-reason" value={reason} onChange={(e) => setReason(e.target.value)} required />
          </div>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <Button type="button" variant="outline" onClick={onClose}>
            取消
          </Button>
          <SubmitButton>儲存品項</SubmitButton>
        </div>
      </form>
    </Modal>
  )
}
