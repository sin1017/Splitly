import { useState, type FormEvent } from 'react'
import { Settings, Pencil, Trash2, History } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu'
import { Info, Modal, SubmitButton } from '@/components/shared'
import { useApp } from '@/lib/use-app'
import {
  canDeleteExpense,
  canEditExpense,
  deleteExpense,
  editExpenseAmount,
  rescaleAllocations,
} from '@/lib/expense-management'
import { money, toCents, type Expense } from '@/lib/domain'

export function ExpenseActions({ expense, onDeleted }: { expense: Expense; onDeleted: () => void }) {
  const { data, memberId, update, pending } = useApp()
  const [editing, setEditing] = useState(false),
    [deleting, setDeleting] = useState(false)
  const [reason, setReason] = useState(''),
    [error, setError] = useState('')
  if (!canEditExpense(data, expense, memberId) && !canDeleteExpense(data, expense, memberId)) return null
  async function remove(event: FormEvent) {
    event.preventDefault()
    setError('')
    try {
      await update(
        (current) => deleteExpense(current, expense.id, memberId, reason),
        '已刪除支出並保留異動紀錄',
      )
      setDeleting(false)
      onDeleted()
    } catch (e) {
      setError(e instanceof Error ? e.message : '無法刪除支出。')
    }
  }
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button type="button" variant="outline" size="icon" className="size-11" />}
          aria-label={`支出設定：${expense.name}`}
          title="支出設定"
          disabled={pending}
        >
          <Settings />
        </DropdownMenuTrigger>
        <DropdownMenuContent aria-label="支出管理">
          {canEditExpense(data, expense, memberId) && (
            <DropdownMenuItem onClick={() => setEditing(true)}>
              <Pencil />
              編輯金額
            </DropdownMenuItem>
          )}
          {canDeleteExpense(data, expense, memberId) && (
            <DropdownMenuItem
              className="text-destructive data-highlighted:bg-destructive/10 data-highlighted:text-destructive"
              onClick={() => {
                setReason('')
                setError('')
                setDeleting(true)
              }}
            >
              <Trash2 />
              刪除支出
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {editing && <ExpenseAmountForm expense={expense} onClose={() => setEditing(false)} />}
      <Modal
        open={deleting}
        onOpenChange={(open) => !pending && setDeleting(open)}
        title="刪除支出？"
        description={expense.name}
      >
        <form className="flex flex-col gap-5" onSubmit={remove}>
          <Info tone="amber">
            刪除 {money(expense.total)}{' '}
            的支出後，活動總費用與結算會重新計算。原始內容及刪除原因會保留於異動紀錄，已確認的還款不會刪除。
          </Info>
          {expense.restaurantId && (
            <Info tone="neutral">餐廳菜單與點餐不會刪除，這間餐廳會恢復為待核算入帳。</Info>
          )}
          <label htmlFor="delete-expense-reason" className="text-sm font-medium">
            刪除原因（必填）
          </label>
          <Textarea
            id="delete-expense-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
            maxLength={1000}
          />
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-3">
            <Button type="button" variant="outline" disabled={pending} onClick={() => setDeleting(false)}>
              保留支出
            </Button>
            <Button
              type="submit"
              className="bg-destructive text-white hover:bg-destructive/90"
              disabled={pending}
            >
              確認刪除支出
            </Button>
          </div>
        </form>
      </Modal>
    </>
  )
}
function ExpenseAmountForm({ expense, onClose }: { expense: Expense; onClose: () => void }) {
  const { data, memberId, update } = useApp()
  const [base, setBase] = useState(String(expense.base / 100)),
    [service, setService] = useState(String(expense.service / 100))
  const [reason, setReason] = useState(''),
    [error, setError] = useState('')
  let preview: {
    total: number
    shares: ReturnType<typeof rescaleAllocations>
    payers: ReturnType<typeof rescaleAllocations>
  } | null = null
  try {
    const total = toCents(base) + toCents(service)
    if (total > 0)
      preview = {
        total,
        shares: rescaleAllocations(total, expense.shares),
        payers: rescaleAllocations(total, expense.payers),
      }
  } catch {
    /* Show validation on submit. */
  }
  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    try {
      await update(
        (current) =>
          editExpenseAmount(current, expense.id, memberId, toCents(base), toCents(service), reason),
        '已更新金額、分攤與結算，異動紀錄已保存',
      )
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : '無法修改金額。')
    }
  }
  return (
    <Modal open onOpenChange={(open) => !open && onClose()} title="編輯支出金額" description={expense.name}>
      <form className="flex flex-col gap-5" onSubmit={submit}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <label htmlFor="edit-expense-base">費用金額（不含服務費）</label>
            <Input
              id="edit-expense-base"
              value={base}
              inputMode="decimal"
              onChange={(e) => setBase(e.target.value)}
              required
            />
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor="edit-expense-service">服務費金額</label>
            <Input
              id="edit-expense-service"
              value={service}
              inputMode="decimal"
              onChange={(e) => setService(e.target.value)}
              required
            />
          </div>
        </div>
        <p className="text-base font-semibold">
          修改後實付總額：{preview ? money(preview.total) : '請輸入有效金額'}
        </p>
        <Info tone="neutral">
          沿用原本各人的代付與分攤比例重新分配金額。已確認的還款會保留，剩餘應收付會重新計算。
        </Info>
        {preview && (
          <div className="grid gap-4 sm:grid-cols-2">
            {(['payers', 'shares'] as const).map((key) => (
              <section key={key}>
                <h3 className="mb-2 text-sm font-semibold">{key === 'payers' ? '代付預覽' : '分攤預覽'}</h3>
                <ul className="space-y-2">
                  {preview![key].map((p) => (
                    <li className="flex justify-between gap-3 text-sm" key={p.memberId}>
                      <span>{data.members.find((m) => m.id === p.memberId)?.name}</span>
                      <span>{money(p.amount)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
        <label htmlFor="edit-expense-reason" className="text-sm font-medium">
          異動原因（必填）
        </label>
        <Textarea
          id="edit-expense-reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          required
          maxLength={1000}
        />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-3">
          <Button type="button" variant="outline" onClick={onClose}>
            取消
          </Button>
          <SubmitButton>儲存支出金額</SubmitButton>
        </div>
      </form>
    </Modal>
  )
}
export function ExpenseHistory({ expenseId }: { expenseId?: string }) {
  const { data, activityId } = useApp()
  const entries = (data.expenseAudit || []).filter(
    (e) => e.activityId === activityId && (!expenseId || e.expenseId === expenseId),
  )
  if (!entries.length) return null
  const allocations = (expense: Expense, key: 'payers' | 'shares') =>
    expense[key]
      .map((p) => `${data.members.find((m) => m.id === p.memberId)?.name || p.memberId} ${money(p.amount)}`)
      .join('、')
  return (
    <section className="mt-5 rounded-xl border border-border bg-card p-4 md:p-5" aria-label="支出異動紀錄">
      <h2 className="flex items-center gap-2 text-base">
        <History className="size-4" />
        支出異動紀錄
      </h2>
      <ul className="mt-3 divide-y divide-border">
        {entries.map((entry) => (
          <li className="py-4" key={entry.id}>
            <div className="flex flex-wrap justify-between gap-2">
              <h3 className="text-sm font-semibold">
                {entry.action === 'edit' ? '編輯金額' : '刪除支出'}・{entry.before.name}
              </h3>
              <time className="text-sm text-muted-foreground" dateTime={entry.time}>
                {new Date(entry.time).toLocaleString('zh-TW')}
              </time>
            </div>
            <p className="mt-1 text-sm">
              {data.members.find((m) => m.id === entry.actorId)?.name || entry.actorId}・{entry.reason}
            </p>
            <p className="mt-1 text-sm">
              {money(entry.before.total)} →{' '}
              {entry.after ? money(entry.after.total) : '已刪除（原始紀錄保留）'}
            </p>
            <details className="mt-2 text-sm">
              <summary className="cursor-pointer text-primary">查看修改前後明細</summary>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                {(
                  [
                    ['修改前', entry.before],
                    ['修改後', entry.after],
                  ] as const
                ).map(([label, value]) => (
                  <div key={label}>
                    <h4 className="font-semibold">{label}</h4>
                    {value ? (
                      <>
                        <p>
                          費用 {money(value.base)}・服務費 {money(value.service)}
                        </p>
                        <p>代付：{allocations(value, 'payers')}</p>
                        <p>分攤：{allocations(value, 'shares')}</p>
                      </>
                    ) : (
                      <p>支出已刪除，未刪除實際還款。</p>
                    )}
                  </div>
                ))}
              </div>
            </details>
          </li>
        ))}
      </ul>
    </section>
  )
}
