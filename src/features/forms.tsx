import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Plus, Trash2, Utensils, Receipt, CalendarDays } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Choice, Info, MemberPicker, Modal, SubmitButton } from '@/components/shared'
import { useApp } from '@/lib/use-app'
import {
  canEditOrder,
  canManage,
  money,
  split,
  toCents,
  validateExpense,
  type Activity,
  type Expense,
  type MenuItem,
  type Order,
  type Restaurant,
} from '@/lib/domain'

const presets = ['早餐', '午餐', '晚餐', '住宿', '交通', '門票', '飲料', '其他']
const expenseSchema = z.object({
  customName: z.string().max(80),
  date: z.string().min(1, '請選擇日期'),
  amount: z.string().min(1, '請填寫金額'),
  note: z.string().max(1000),
})
type ExpenseFields = z.infer<typeof expenseSchema>
export function NewButton({ compact = false }: { compact?: boolean }) {
  const [view, setView] = useState<'choose' | 'expense' | 'restaurant' | null>(null)
  return (
    <>
      <Button onClick={() => setView('choose')}>
        <Plus />
        {compact ? '新增' : '新增項目'}
      </Button>
      <Modal
        open={view === 'choose'}
        onOpenChange={(open) => !open && setView(null)}
        title="一起把這次活動安排好"
        description="依照目前的情況，選擇新增方式。"
      >
        <div className="add-options">
          <button onClick={() => setView('restaurant')}>
            <span className="feature-icon green">
              <Utensils />
            </span>
            <div>
              <h3>發起點餐</h3>
              <p>先加入餐廳與菜單，讓大家一起點餐。金額與代付者稍後再確認。</p>
              <span>餐廳・早餐・飲料</span>
            </div>
            <Plus />
          </button>
          <button onClick={() => setView('expense')}>
            <span className="feature-icon blue">
              <Receipt />
            </span>
            <div>
              <h3>記錄已發生的支出</h3>
              <p>已經有人代付了？記下金額，選擇實際分攤的人。</p>
              <span>交通・住宿・門票・其他費用</span>
            </div>
            <Plus />
          </button>
        </div>
      </Modal>
      {view === 'expense' && <ExpenseForm onClose={() => setView(null)} />}
      {view === 'restaurant' && <RestaurantForm onClose={() => setView(null)} />}
    </>
  )
}
export function ExpenseForm({ onClose }: { onClose: () => void }) {
  const { data, activityId, memberId, update } = useApp()
  const activity = data.activities.find((a) => a.id === activityId)!
  const [preset, setPreset] = useState('交通'),
    [rate, setRate] = useState('0'),
    [customRate, setCustomRate] = useState('5')
  const [ids, setIds] = useState(
    activity.memberIds.filter((id) => !data.members.find((m) => m.id === id)?.tagline.startsWith('只')),
  )
  const [mode, setMode] = useState('equal'),
    [values, setValues] = useState<Record<string, string>>({})
  const [payers, setPayers] = useState([{ memberId, amount: '' }]),
    [error, setError] = useState('')
  const form = useForm<ExpenseFields>({
    resolver: zodResolver(expenseSchema),
    defaultValues: { customName: '', date: activity.start, amount: '', note: '' },
  })
  const amount = form.watch('amount')
  const percentage = Number(rate === 'custom' ? customRate : rate)
  const previewBase = /^\d+(?:\.\d{1,2})?$/.test(amount) ? Math.round(Number(amount) * 100) : 0
  const previewTotal =
    previewBase + Math.round((previewBase * (Number.isFinite(percentage) ? percentage : 0)) / 100)
  const options = activity.memberIds.map((id) => ({
    value: id,
    label: data.members.find((m) => m.id === id)!.name,
  }))
  async function submit(fields: ExpenseFields) {
    try {
      setError('')
      const name = preset === '其他' ? fields.customName.trim() : preset
      if (!name) throw new Error('請填寫其他名目。')
      if (fields.date < activity.start || fields.date > activity.end)
        throw new Error('支出日期需在活動日期範圍內。')
      if (!ids.length) throw new Error('請至少選擇一位分攤成員。')
      if (!/^\d+(?:\.\d{1,2})?$/.test(rate === 'custom' ? customRate : rate) || percentage > 100)
        throw new Error('服務費請填 0–100%。')
      const base = toCents(fields.amount),
        service = Math.round((base * percentage) / 100),
        total = base + service
      const shares =
        mode === 'custom'
          ? ids.map((id) => ({ memberId: id, amount: toCents(values[id] || '0') }))
          : split(total, ids, mode === 'weights' ? ids.map((id) => Number(values[id] || '1')) : undefined)
      const expense: Expense = {
        id: crypto.randomUUID(),
        activityId,
        name,
        category: preset,
        date: fields.date,
        base,
        service,
        total,
        shares,
        payers: payers.map((p) => ({
          memberId: p.memberId,
          amount: payers.length === 1 ? total : toCents(p.amount),
        })),
        creatorId: memberId,
        note: fields.note,
      }
      validateExpense(expense)
      await update(
        (current) => ({ ...current, expenses: [expense, ...current.expenses] }),
        '已新增支出，分攤與結算已更新',
      )
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : '請確認欄位')
    }
  }
  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title="新增支出"
      description="記錄已經發生的費用，每個人只分攤自己參與的部分。"
      wide
    >
      <form onSubmit={form.handleSubmit(submit)} className="form-stack">
        <div className="form-grid">
          <Choice
            label="名稱"
            value={preset}
            onChange={setPreset}
            options={presets.map((value) => ({ value, label: value }))}
          />
          <div className="field">
            <label htmlFor="expense-date">日期</label>
            <Input
              id="expense-date"
              type="date"
              min={activity.start}
              max={activity.end}
              {...form.register('date')}
            />
          </div>
        </div>
        {preset === '其他' && (
          <div className="field">
            <label htmlFor="custom-name">其他名目</label>
            <Input id="custom-name" placeholder="例如：行李寄放、停車費" {...form.register('customName')} />
          </div>
        )}
        <div className="form-grid">
          <div className="field">
            <label htmlFor="expense-amount">費用金額（新台幣）</label>
            <Input id="expense-amount" inputMode="decimal" placeholder="0.00" {...form.register('amount')} />
            {form.formState.errors.amount && (
              <p className="field-error">{form.formState.errors.amount.message}</p>
            )}
          </div>
          <Choice
            label="服務費"
            value={rate}
            onChange={setRate}
            options={[
              { value: '0', label: '不收服務費' },
              { value: '10', label: '10%' },
              { value: 'custom', label: '自訂比例' },
            ]}
          />
        </div>
        {rate === 'custom' && (
          <div className="field">
            <label htmlFor="service-rate">自訂服務費（%）</label>
            <Input
              id="service-rate"
              inputMode="decimal"
              value={customRate}
              onChange={(e) => setCustomRate(e.target.value)}
            />
          </div>
        )}
        <div className="amount-preview">
          <span>
            實付總額 <small>含服務費 {money(previewTotal - previewBase)}</small>
          </span>
          <strong>{money(previewTotal)}</strong>
        </div>
        <section className="form-section">
          <div className="field-row">
            <h3>誰先代付？</h3>
            <Button
              type="button"
              variant="ghost"
              disabled={payers.length >= activity.memberIds.length}
              onClick={() => {
                const next = activity.memberIds.find((id) => !payers.some((p) => p.memberId === id))
                if (next) setPayers([...payers, { memberId: next, amount: '' }])
              }}
            >
              <Plus />
              增加代付者
            </Button>
          </div>
          {payers.map((p, i) => (
            <div className="payer-row" key={i}>
              <Choice
                label={i === 0 ? '主要代付者' : '其他代付者'}
                value={p.memberId}
                onChange={(id) => setPayers(payers.map((x, j) => (j === i ? { ...x, memberId: id } : x)))}
                options={options}
              />
              <div className="field">
                <label htmlFor={'payer-' + i}>代付金額</label>
                <Input
                  id={'payer-' + i}
                  inputMode="decimal"
                  value={payers.length === 1 ? (previewTotal / 100).toString() : p.amount}
                  readOnly={payers.length === 1}
                  onChange={(e) =>
                    setPayers(payers.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)))
                  }
                />
              </div>
              {payers.length > 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="移除代付者"
                  onClick={() => setPayers(payers.filter((_, j) => j !== i))}
                >
                  <Trash2 />
                </Button>
              )}
            </div>
          ))}
          <p className="helper">記錄人與代付者可以不同；正式版替他人代記時，需由代付者確認。</p>
        </section>
        <MemberPicker ids={activity.memberIds} selected={ids} onChange={setIds} />
        <Choice
          label="如何分攤？"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'equal', label: '均分', hint: '由勾選的人平均分攤' },
            { value: 'weights', label: '按份數分攤' },
            { value: 'custom', label: '自訂每人金額' },
          ]}
        />
        {mode !== 'equal' && (
          <div className="split-values">
            {ids.map((id) => (
              <div key={id}>
                <label htmlFor={'split-' + id}>
                  {data.members.find((m) => m.id === id)?.name}
                  {mode === 'weights' ? '的份數' : '的金額'}
                </label>
                <Input
                  id={'split-' + id}
                  inputMode="decimal"
                  value={values[id] ?? (mode === 'weights' ? '1' : '')}
                  onChange={(e) => setValues({ ...values, [id]: e.target.value })}
                />
              </div>
            ))}
          </div>
        )}
        <div className="field">
          <label htmlFor="expense-note">
            備註 <span>選填</span>
          </label>
          <Textarea id="expense-note" placeholder="補充這筆費用的細節…" {...form.register('note')} />
        </div>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-footer">
          <Button variant="outline" type="button" onClick={onClose}>
            取消
          </Button>
          <SubmitButton>儲存支出</SubmitButton>
        </div>
      </form>
    </Modal>
  )
}
export function RestaurantForm({ onClose, existing }: { onClose: () => void; existing?: Restaurant }) {
  const { data, memberId, activityId, update } = useApp()
  const activity = data.activities.find((a) => a.id === activityId)!
  const [name, setName] = useState(existing?.name || ''),
    [title, setTitle] = useState(
      existing && !['早餐', '午餐', '晚餐', '飲料'].includes(existing.title)
        ? '其他'
        : existing?.title || '晚餐',
    ),
    [customTitle, setCustomTitle] = useState(existing?.title || ''),
    [date, setDate] = useState(existing?.date || activity.start)
  const [ids, setIds] = useState(existing?.memberIds || activity.memberIds),
    [rate, setRate] = useState(
      existing && ![0, 10].includes(existing.serviceRate) ? 'custom' : String(existing?.serviceRate || 0),
    ),
    [customRate, setCustomRate] = useState(
      existing && ![0, 10].includes(existing.serviceRate) ? String(existing.serviceRate) : '',
    ),
    [payerId, setPayerId] = useState(existing?.payerId || ''),
    [reason, setReason] = useState(''),
    [error, setError] = useState('')
  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    try {
      if (title === '其他' && !customTitle.trim()) throw new Error('請填寫自訂名稱。')
      if (!name.trim() || !ids.length) throw new Error('請填寫餐廳名稱並選擇參與成員。')
      if (date < activity.start || date > activity.end) throw new Error('日期需在活動期間內。')
      if (existing && !reason.trim()) throw new Error('請填寫異動原因。')
      const rawRate = rate === 'custom' ? customRate.trim() : rate
      if (!/^\d+(?:\.\d{1,2})?$/.test(rawRate) || Number(rawRate) > 100)
        throw new Error('服務費請填寫 0–100% 的比例，最多兩位小數。')
      const id = existing?.id || crypto.randomUUID()
      const r: Restaurant = {
        id,
        activityId,
        creatorId: existing?.creatorId || memberId,
        name: name.trim(),
        title: title === '其他' ? customTitle.trim() : title,
        date,
        memberIds: ids,
        serviceRate: Number(rawRate),
        round: existing?.round || 1,
        locked: existing?.locked || false,
        payerId: payerId || null,
        menuUrl: existing?.menuUrl || null,
        menuPhotos: existing?.menuPhotos,
      }
      await update(
        (current) => {
          if (existing && !canManage(current, existing, memberId)) throw new Error('沒有餐廳管理權限。')
          return {
            ...current,
            restaurants: existing
              ? current.restaurants.map((x) => (x.id === id ? r : x))
              : [...current.restaurants, r],
            audit: existing
              ? [
                  {
                    id: crypto.randomUUID(),
                    restaurantId: id,
                    actorId: memberId,
                    time: new Date().toISOString(),
                    action: '編輯餐廳設定',
                    before: `${existing.name}・${existing.title}・${existing.date}・服務費 ${existing.serviceRate}%・代付 ${existing.payerId || '尚未指定'}・成員 ${existing.memberIds.join('、')}`,
                    after: `${r.name}・${r.title}・${r.date}・服務費 ${r.serviceRate}%・代付 ${r.payerId || '尚未指定'}・成員 ${r.memberIds.join('、')}`,
                    reason,
                  },
                  ...current.audit,
                ]
              : current.audit,
          }
        },
        existing ? '已更新餐廳設定' : '已建立點餐，接著加入菜單品項',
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
      title={existing ? '編輯餐廳設定' : '發起點餐'}
      description="先讓大家點餐，實付金額與代付者可以稍後核算。"
      wide
    >
      <form className="form-stack" onSubmit={submit}>
        <div className="field">
          <label htmlFor="restaurant-name">餐廳名稱</label>
          <Input
            id="restaurant-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="例如：巷口牛肉麵"
            maxLength={80}
            required
          />
        </div>
        <div className="form-grid">
          <Choice
            label="名稱"
            value={title}
            onChange={setTitle}
            options={['早餐', '午餐', '晚餐', '飲料', '其他'].map((value) => ({ value, label: value }))}
          />
          <div className="field">
            <label htmlFor="restaurant-date">日期</label>
            <Input
              id="restaurant-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              min={activity.start}
              max={activity.end}
              required
            />
          </div>
        </div>
        {title === '其他' && (
          <div className="field">
            <label htmlFor="restaurant-custom-title">自訂名稱</label>
            <Input
              id="restaurant-custom-title"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              required
              maxLength={80}
            />
          </div>
        )}
        <Choice
          label="服務費"
          value={rate}
          onChange={setRate}
          options={[
            { value: '0', label: '不收服務費' },
            { value: '10', label: '10%' },
            { value: 'custom', label: '自訂比例' },
          ]}
        />
        {rate === 'custom' && (
          <div className="field">
            <label htmlFor="restaurant-service-rate">自訂服務費（%）</label>
            <Input
              id="restaurant-service-rate"
              inputMode="decimal"
              value={customRate}
              onChange={(e) => setCustomRate(e.target.value)}
              placeholder="例如：5、7.5、12"
              required
            />
            <p className="helper">支援 0–100%，最多兩位小數；點餐預估與核算會使用這個比例。</p>
          </div>
        )}
        <MemberPicker label="參與成員" ids={activity.memberIds} selected={ids} onChange={setIds} />
        {existing && (
          <>
            <Choice
              label="主要代付者"
              value={payerId}
              onChange={setPayerId}
              options={[
                { value: '', label: '尚未指定' },
                ...activity.memberIds.map((value) => ({
                  value,
                  label: data.members.find((m) => m.id === value)!.name,
                })),
              ]}
            />
            <div className="field">
              <label htmlFor="restaurant-reason">異動原因</label>
              <Textarea
                id="restaurant-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
              />
            </div>
          </>
        )}
        <Info>
          餐廳建立者與主揪可以管理菜單、鎖定與重新開放點餐。建立時不要求金額、代付者或整筆分攤方式。
        </Info>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-footer">
          <Button type="button" variant="outline" onClick={onClose}>
            取消
          </Button>
          <SubmitButton>{existing ? '儲存設定' : '建立點餐'}</SubmitButton>
        </div>
      </form>
    </Modal>
  )
}
export function ActivityForm({ onClose, onCreated }: { onClose: () => void; onCreated?: () => void }) {
  const { data, memberId, update, setActivityId } = useApp()
  const [name, setName] = useState(''),
    [purpose, setPurpose] = useState('旅行'),
    [start, setStart] = useState('2026-12-18'),
    [end, setEnd] = useState('2026-12-20'),
    [ids, setIds] = useState([memberId]),
    [error, setError] = useState('')
  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    try {
      if (!name.trim() || !start || !end || end < start) throw new Error('請確認名稱與日期範圍。')
      const activity: Activity = {
        id: crypto.randomUUID(),
        name: name.trim(),
        location: '一起出發',
        purpose: purpose as Activity['purpose'],
        start,
        end,
        memberIds: [...new Set([memberId, ...ids])],
        hostId: memberId,
        closed: false,
      }
      await update((current) => ({ ...current, activities: [activity, ...current.activities] }), '已建立活動')
      setActivityId(activity.id)
      onClose()
      onCreated?.()
    } catch (e) {
      setError(e instanceof Error ? e.message : '無法儲存')
    }
  }
  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title="建立新活動"
      description="一場旅行，或只是想和朋友好好吃一頓。"
    >
      <form className="form-stack" onSubmit={submit}>
        <span className="feature-icon green">
          <CalendarDays />
        </span>
        <div className="field">
          <label htmlFor="activity-name">活動名稱</label>
          <Input
            id="activity-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="例如：台南，慢慢玩"
            required
            maxLength={80}
          />
        </div>
        <Choice
          label="活動目的"
          value={purpose}
          onChange={(value) => {
            setPurpose(value)
            if (value === '聚餐') setEnd(start)
          }}
          options={['旅行', '聚餐', '其他'].map((value) => ({ value, label: value }))}
        />
        <div className="form-grid">
          <div className="field">
            <label htmlFor="activity-start">開始日期</label>
            <Input
              id="activity-start"
              type="date"
              value={start}
              onChange={(e) => {
                setStart(e.target.value)
                if (purpose === '聚餐') setEnd(e.target.value)
              }}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="activity-end">結束日期</label>
            <Input
              id="activity-end"
              type="date"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
              min={start}
              required
            />
          </div>
        </div>
        <MemberPicker
          ids={data.members.map((m) => m.id)}
          selected={ids}
          onChange={setIds}
          label="一起參加的人"
        />
        {error && <p className="field-error">{error}</p>}
        <div className="form-footer">
          <Button type="button" variant="outline" onClick={onClose}>
            取消
          </Button>
          <SubmitButton>建立活動</SubmitButton>
        </div>
      </form>
    </Modal>
  )
}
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
        <div className="order-item-preview">
          <div>
            <h3>{existing?.name || item.name}</h3>
            <p>{item.category}</p>
          </div>
          <strong>{money(price)}</strong>
        </div>
        <div className="quantity-row">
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
        <div className="field">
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
          <div className="field">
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
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-footer">
          <span className="footer-amount">
            小計 <strong>{money(price * (quantity || 0))}</strong>
          </span>
          <SubmitButton>{existing ? '儲存修改' : '加入點餐草稿'}</SubmitButton>
        </div>
      </form>
    </Modal>
  )
}
