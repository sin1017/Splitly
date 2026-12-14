import { useMemberName } from '@/lib/use-member-name'
import { Choice, MemberPicker, Modal, SubmitButton } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { money, split, toCents, validateExpense, type Expense } from '@/lib/domain'
import { useApp } from '@/lib/use-app'
import { zodResolver } from '@hookform/resolvers/zod'
import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

const presets = ['早餐', '午餐', '晚餐', '住宿', '交通', '門票', '飲料', '其他']

const expenseSchema = z.object({
  customName: z.string().max(80),
  date: z.string().min(1, '請選擇日期'),
  amount: z.string().min(1, '請填寫金額'),
  note: z.string().max(1000),
})

type ExpenseFields = z.infer<typeof expenseSchema>

export function ExpenseForm({ onClose }: { onClose: () => void }) {
  const displayMemberName = useMemberName()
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
    label: displayMemberName(id),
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
          {preset === '其他' && (
            <div className="form-field">
              <label htmlFor="custom-name">其他名目</label>
              <Input id="custom-name" placeholder="例如：行李寄放、停車費" {...form.register('customName')} />
            </div>
          )}
          <div className="form-field">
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
        <div className="form-grid">
          <div className="form-field">
            <label htmlFor="expense-amount">費用金額（新台幣）</label>
            <Input id="expense-amount" inputMode="decimal" placeholder="0.00" {...form.register('amount')} />
            {form.formState.errors.amount && (
              <p className="form-error">{form.formState.errors.amount.message}</p>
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
          <div className="form-field">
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
        <section className="section-stack">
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
            <div
              className="grid grid-cols-[minmax(0,_1.1fr)_minmax(0,_1fr)_auto] gap-3 items-end max-md:grid-cols-2 [&>button]:mb-[3px] [&>button]:p-2! max-md:[&>button]:col-span-full max-md:[&>button]:justify-self-end max-md:[&_label]:text-sm max-md:[&_.choice-trigger]:text-[0.9375rem] max-md:[&_.choice-trigger]:min-h-[47px]"
              key={i}
            >
              <Choice
                label={i === 0 ? '主要代付者' : '其他代付者'}
                value={p.memberId}
                onChange={(id) => setPayers(payers.map((x, j) => (j === i ? { ...x, memberId: id } : x)))}
                options={options}
              />
              <div className="form-field">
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
          <p className="muted-note">記錄人與代付者可以不同；正式版替他人代記時，需由代付者確認。</p>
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
          <div className="[&_label]:text-sm [&_label]:font-[550] [&_label]:text-[#526b59] [&_label]:leading-normal grid grid-cols-2 gap-3.5 [&>div]:grid [&>div]:gap-2">
            {ids.map((id) => (
              <div key={id}>
                <label htmlFor={'split-' + id}>
                  {displayMemberName(id)}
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
        <div className="form-field">
          <label htmlFor="expense-note">
            備註 <span>選填</span>
          </label>
          <Textarea id="expense-note" placeholder="補充這筆費用的細節…" {...form.register('note')} />
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <Button variant="outline" type="button" onClick={onClose}>
            取消
          </Button>
          <SubmitButton>儲存支出</SubmitButton>
        </div>
      </form>
    </Modal>
  )
}
