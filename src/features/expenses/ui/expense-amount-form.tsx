import { useMemberName } from '@/lib/use-member-name'
import { Info, Modal, SubmitButton } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { money, toCents, type Expense } from '@/lib/domain'
import { editExpenseAmount, rescaleAllocations } from '@/lib/expense-management'
import { useApp } from '@/lib/use-app'
import { useState, type FormEvent } from 'react'

export function ExpenseAmountForm({ expense, onClose }: { expense: Expense; onClose: () => void }) {
  const displayMemberName = useMemberName()
  const { memberId, update } = useApp()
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
                      <span>{displayMemberName(p.memberId)}</span>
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
        <div className="action-row">
          <Button type="button" variant="outline" onClick={onClose}>
            取消
          </Button>
          <SubmitButton>儲存支出金額</SubmitButton>
        </div>
      </form>
    </Modal>
  )
}
