import { Info, Modal } from '@/components/shared'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Textarea } from '@/components/ui/textarea'
import { ExpenseAmountForm } from '@/features/expenses/ui/expense-amount-form'
import { money, type Expense } from '@/lib/domain'
import { canDeleteExpense, canEditExpense, deleteExpense } from '@/lib/expense-management'
import { useApp } from '@/lib/use-app'
import { Pencil, Settings, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'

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
          <div className="action-row">
            <Button type="button" variant="outline" disabled={pending} onClick={() => setDeleting(false)}>
              保留支出
            </Button>
            <Button type="submit" variant="danger" disabled={pending}>
              確認刪除支出
            </Button>
          </div>
        </form>
      </Modal>
    </>
  )
}
