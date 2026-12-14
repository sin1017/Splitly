import { useMemberName } from '@/lib/use-member-name'
import { Avatar, Info, Modal, Status } from '@/components/shared'
import { ExpenseActions } from '@/features/expenses/ui/expense-actions'
import { ExpenseHistory } from '@/features/expenses/ui/expense-history'
import { money, type Expense } from '@/lib/domain'
import { useApp } from '@/lib/use-app'
import { Link } from '@tanstack/react-router'
import { FileText } from 'lucide-react'

export function ExpenseDetail({ expense, onClose }: { expense: Expense; onClose: () => void }) {
  const displayMemberName = useMemberName()
  const { data } = useApp()
  const e = data.expenses.find((record) => record.id === expense.id) || expense
  const name = (id: string) => displayMemberName(id)
  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title={e.name}
      description={`${e.date} · ${name(e.creatorId)}記錄`}
    >
      <div className="form-stack">
        <div className="flex items-center justify-between gap-3">
          <Status>{e.category}</Status>
          <ExpenseActions expense={e} onDeleted={onClose} />
        </div>
        {e.restaurantId && (
          <Info tone="neutral">
            <div className="flex flex-col gap-2">
              <p>餐廳金額需在點餐頁由餐廳建立者或主揪核算異動，費用頁僅供查看。</p>
              <Link
                to="/orders"
                search={{ restaurant: e.restaurantId }}
                onClick={onClose}
                className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline underline-offset-4"
              >
                前往餐廳點餐頁
              </Link>
            </div>
          </Info>
        )}
        <div className="text-[2rem] text-[#3a6e4d] font-semibold tracking-[-0.045em] [&>span]:block [&>span]:text-xs [&>span]:text-[#9cad9c] [&>span]:tracking-[0] [&>span]:mt-1.5 [&>span]:font-normal">
          {money(e.total)}
          <span>實付總額</span>
        </div>
        <div className="detail-lines">
          <div>
            <span>費用金額</span>
            <strong>{money(e.base)}</strong>
          </div>
          <div>
            <span>服務費</span>
            <strong>{money(e.service)}</strong>
          </div>
        </div>
        <section className="section-stack">
          <h3>代付明細</h3>
          {e.payers.map((p) => (
            <div className="allocation-row" key={p.memberId}>
              <Avatar member={data.members.find((m) => m.id === p.memberId)} small />
              <span>{name(p.memberId)}</span>
              <strong>{money(p.amount)}</strong>
            </div>
          ))}
        </section>
        <section className="section-stack">
          <h3>分攤明細</h3>
          {e.shares.map((p) => (
            <div className="allocation-row" key={p.memberId}>
              <Avatar member={data.members.find((m) => m.id === p.memberId)} small />
              <span>{name(p.memberId)}</span>
              <strong>{money(p.amount)}</strong>
            </div>
          ))}
        </section>
        <ExpenseHistory expenseId={e.id} />
        {e.note && (
          <Info tone="neutral">
            <FileText className="size-4 shrink-0" />
            {e.note}
          </Info>
        )}
      </div>
    </Modal>
  )
}
