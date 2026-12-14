import { useMemberName } from '@/lib/use-member-name'
import { money, type Expense } from '@/lib/domain'
import { useApp } from '@/lib/use-app'
import { History } from 'lucide-react'

export function ExpenseHistory({ expenseId }: { expenseId?: string }) {
  const displayMemberName = useMemberName()
  const { data, activityId } = useApp()
  const entries = (data.expenseAudit || []).filter(
    (e) => e.activityId === activityId && (!expenseId || e.expenseId === expenseId),
  )
  if (!entries.length) return null
  const allocations = (expense: Expense, key: 'payers' | 'shares') =>
    expense[key].map((p) => `${displayMemberName(p.memberId) || p.memberId} ${money(p.amount)}`).join('、')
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
              {displayMemberName(entry.actorId) || entry.actorId}・{entry.reason}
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
