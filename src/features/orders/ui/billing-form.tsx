import { Choice, Info, Modal, SubmitButton } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { buildShares } from '@/features/orders/model/build-shares'
import { auditEntry } from '@/features/orders/model/order-audit'
import {
  canManage,
  money,
  restaurantTotal,
  toCents,
  validateExpense,
  type Expense,
  type Restaurant,
} from '@/lib/domain'
import { editRestaurantExpense } from '@/lib/expense-management'
import { useApp } from '@/lib/use-app'
import { useState, type FormEvent } from 'react'

export function BillingForm({ restaurant: r, onClose }: { restaurant: Restaurant; onClose: () => void }) {
  const { data, activityId, memberId, update } = useApp(),
    existing = data.expenses.find((e) => e.restaurantId === r.id)
  const subtotal = restaurantTotal(data, r.id),
    estimated = subtotal + Math.round((subtotal * r.serviceRate) / 100)
  const [amount, setAmount] = useState(String((existing?.total ?? estimated) / 100)),
    [payer, setPayer] = useState(existing?.payers[0]?.memberId || r.payerId || ''),
    [note, setNote] = useState(existing?.note || ''),
    [reason, setReason] = useState(''),
    [extraPayers, setExtraPayers] = useState(
      (existing?.payers.slice(1) || []).map((p) => ({
        memberId: p.memberId,
        amount: String(p.amount / 100),
      })),
    ),
    [manualShares, setManualShares] = useState(false),
    [shareAmounts, setShareAmounts] = useState<Record<string, string>>({}),
    [error, setError] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    try {
      const total = toCents(amount)
      const others = extraPayers.map((p) => ({ memberId: p.memberId, amount: toCents(p.amount) }))
      const primaryAmount = total - others.reduce((sum, p) => sum + p.amount, 0)
      if (primaryAmount < 0) throw new Error('代付合計不可超過實付總額。')
      if (!payer) throw new Error('請選擇實際代付者。')
      if (!total) throw new Error('請填寫有效的實付金額。')
      if (existing && !reason.trim()) throw new Error('請填寫異動原因。')
      await update((current) => {
        const restaurant = current.restaurants.find((x) => x.id === r.id)!
        if (!canManage(current, restaurant, memberId) || !restaurant.locked)
          throw new Error('請先鎖定點餐，並確認管理權限。')
        const record: Expense = {
          id: existing?.id || crypto.randomUUID(),
          restaurantId: r.id,
          activityId,
          name: r.name + '・' + r.title,
          category: '餐飲',
          date: r.date,
          base: total,
          service: 0,
          total,
          payers: [{ memberId: payer, amount: primaryAmount }, ...others],
          shares: manualShares
            ? r.memberIds.map((memberId) => ({ memberId, amount: toCents(shareAmounts[memberId] || '0') }))
            : buildShares(current, r, total),
          creatorId: existing?.creatorId || memberId,
          note: note || `依餐點與共享名單分攤，含服務費 ${r.serviceRate}%。`,
        }
        validateExpense(record)
        const next = existing
          ? editRestaurantExpense(current, existing.id, memberId, record, reason)
          : {
              ...current,
              expenses: [record, ...current.expenses],
              audit: [
                auditEntry(
                  r.id,
                  memberId,
                  '確認實付帳單',
                  '點餐預估 ' + money(estimated),
                  '正式入帳 ' + money(total),
                  note || '核對店家帳單',
                ),
                ...current.audit,
              ],
            }
        return {
          ...next,
          restaurants: next.restaurants.map((x) => (x.id === r.id ? { ...x, payerId: payer } : x)),
        }
      }, '帳單已納入分帳，已確認還款會保留')
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : '無法核算')
    }
  }
  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title="核對餐廳帳單"
      description="以實際帳單為準，確認後才納入活動結算。"
    >
      <form className="form-stack" onSubmit={submit}>
        <div className="detail-lines">
          <div>
            <span>餐點小計</span>
            <strong>{money(subtotal)}</strong>
          </div>
          <div>
            <span>預估服務費</span>
            <strong>{money(estimated - subtotal)}</strong>
          </div>
          <div>
            <span>預估總額</span>
            <strong>{money(estimated)}</strong>
          </div>
        </div>
        <div className="form-field">
          <label htmlFor="bill-total">實際付款總額（含服務費／折扣）</label>
          <Input
            id="bill-total"
            value={amount}
            inputMode="decimal"
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>
        <Choice
          label="實際代付者"
          value={payer}
          onChange={setPayer}
          options={data.activities
            .find((a) => a.id === activityId)!
            .memberIds.map((value) => ({ value, label: data.members.find((m) => m.id === value)!.name }))}
        />
        {extraPayers.map((p, index) => (
          <div className="form-stack" key={index}>
            <Choice
              label={`其他代付者 ${index + 1}`}
              value={p.memberId}
              onChange={(value) =>
                setExtraPayers(extraPayers.map((x, i) => (i === index ? { ...x, memberId: value } : x)))
              }
              options={data.activities
                .find((a) => a.id === activityId)!
                .memberIds.map((value) => ({ value, label: data.members.find((m) => m.id === value)!.name }))}
            />
            <label htmlFor={`bill-payer-${index}`}>代付金額</label>
            <Input
              id={`bill-payer-${index}`}
              inputMode="decimal"
              value={p.amount}
              onChange={(e) =>
                setExtraPayers(
                  extraPayers.map((x, i) => (i === index ? { ...x, amount: e.target.value } : x)),
                )
              }
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => setExtraPayers(extraPayers.filter((_, i) => i !== index))}
            >
              移除此代付者
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          onClick={() => setExtraPayers([...extraPayers, { memberId: '', amount: '' }])}
        >
          新增共同代付者
        </Button>
        <p className="muted-note">主要代付者支付扣除其他代付後的餘額；代付者不可重複。</p>
        <Choice
          label="核算分攤方式"
          value={manualShares ? 'custom' : 'orders'}
          onChange={(value) => {
            setManualShares(value === 'custom')
            if (value === 'custom') {
              try {
                setShareAmounts(
                  Object.fromEntries(
                    (existing?.shares || buildShares(data, r, toCents(amount))).map((p) => [
                      p.memberId,
                      String(p.amount / 100),
                    ]),
                  ),
                )
              } catch {
                setShareAmounts({})
              }
            }
          }}
          options={[
            { value: 'orders', label: '依餐點與共享名單比例' },
            { value: 'custom', label: '自訂各人分攤金額' },
          ]}
        />
        {manualShares &&
          r.memberIds.map((id) => (
            <div className="form-field" key={id}>
              <label htmlFor={`bill-share-${id}`}>
                {data.members.find((m) => m.id === id)?.name} 分攤金額
              </label>
              <Input
                id={`bill-share-${id}`}
                inputMode="decimal"
                value={shareAmounts[id] || '0'}
                onChange={(e) => setShareAmounts({ ...shareAmounts, [id]: e.target.value })}
              />
            </div>
          ))}
        <Info>實付差額預設按餐點比例分配，也可自訂各人金額；分攤合計必須等於實付總額。已有還款會保留。</Info>
        <div className="form-field">
          <label htmlFor="bill-note">核算備註・選填</label>
          <Textarea
            id="bill-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="例如：店家折扣、餐點取消、帳單調整"
          />
        </div>
        {existing && (
          <div className="flex flex-col gap-2">
            <label htmlFor="bill-change-reason">異動原因（必填）</label>
            <Textarea
              id="bill-change-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
              maxLength={1000}
            />
          </div>
        )}
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        <div className="form-actions">
          <Button type="button" variant="outline" onClick={onClose}>
            取消
          </Button>
          <SubmitButton>{existing ? '更新正式帳單' : '確認並納入結算'}</SubmitButton>
        </div>
      </form>
    </Modal>
  )
}
