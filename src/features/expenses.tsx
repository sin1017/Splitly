import { useState } from 'react'
import { cashFlowClass } from '@/lib/utils'
import { Search, Receipt, FileText, ArrowUpRight } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Avatar, Empty, Info, Modal, PageHeading, Status } from '@/components/shared'
import { useApp } from '@/lib/use-app'
import { balances, money, shortDate, type Expense } from '@/lib/domain'
import { NewButton } from './forms'
import { ExpenseIcon } from './overview'

export function ExpenseDetail({ expense: e, onClose }: { expense: Expense; onClose: () => void }) {
  const { data } = useApp()
  const name = (id: string) => data.members.find((m) => m.id === id)?.name
  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title={e.name}
      description={`${e.date} · ${name(e.creatorId)}記錄`}
    >
      <div className="form-stack">
        <Status>{e.category}</Status>
        <div className="detail-amount">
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
        <section className="form-section">
          <h3>代付明細</h3>
          {e.payers.map((p) => (
            <div className="allocation-row" key={p.memberId}>
              <Avatar member={data.members.find((m) => m.id === p.memberId)} small />
              <span>{name(p.memberId)}</span>
              <strong>{money(p.amount)}</strong>
            </div>
          ))}
        </section>
        <section className="form-section">
          <h3>分攤明細</h3>
          {e.shares.map((p) => (
            <div className="allocation-row" key={p.memberId}>
              <Avatar member={data.members.find((m) => m.id === p.memberId)} small />
              <span>{name(p.memberId)}</span>
              <strong>{money(p.amount)}</strong>
            </div>
          ))}
        </section>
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
export function ExpensesPage() {
  const { data, activityId, memberId } = useApp()
  const [filter, setFilter] = useState('all'),
    [day, setDay] = useState('all'),
    [query, setQuery] = useState(''),
    [detail, setDetail] = useState<Expense | null>(null)
  const all = data.expenses.filter((e) => e.activityId === activityId),
    dates = [...new Set(all.map((e) => e.date))].sort()
  const rows = all.filter(
    (e) =>
      (filter === 'all' ||
        e.shares.some((x) => x.memberId === memberId) ||
        e.payers.some((x) => x.memberId === memberId)) &&
      (day === 'all' || e.date === day) &&
      (e.name + e.category).includes(query),
  )
  const mine = balances(data, activityId).find((r) => r.memberId === memberId)
  const total = rows.reduce(
    (s, e) => s + (filter === 'mine' ? e.shares.find((x) => x.memberId === memberId)?.amount || 0 : e.total),
    0,
  )
  return (
    <>
      <PageHeading
        title="每一筆，都算得明白。"
        subtitle="查看共同費用，或只看看屬於自己的那一份。"
        action={<NewButton />}
      />
      <div className="expense-toolbar">
        <div className="filter-tabs">
          <button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>
            活動總表
          </button>
          <button className={filter === 'mine' ? 'active' : ''} onClick={() => setFilter('mine')}>
            只看我的
          </button>
        </div>
        <div className="search-input">
          <Search />
          <Input
            aria-label="搜尋支出"
            placeholder="搜尋名稱或類型"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>
      <div className="date-filters">
        <button className={day === 'all' ? 'active' : ''} onClick={() => setDay('all')}>
          全部日期
        </button>
        {dates.map((date) => (
          <button key={date} className={day === date ? 'active' : ''} onClick={() => setDay(date)}>
            {shortDate(date)}
          </button>
        ))}
      </div>
      <section className="surface expense-table-surface">
        <div className="table-heading">
          <div>
            <h2>{filter === 'mine' ? '我的消費與代付' : '共同費用總表'}</h2>
            <p>{rows.length} 筆支出</p>
          </div>
          <strong>{money(total)}</strong>
        </div>
        {rows.length ? (
          <>
            <div className="desktop-expense-table">
              <table>
                <thead>
                  <tr>
                    <th>名稱</th>
                    <th>日期</th>
                    <th>代付者</th>
                    <th>分攤</th>
                    <th className="num">{filter === 'mine' ? '我的分攤' : '金額'}</th>
                    <th>
                      <span className="sr-only">明細</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((e) => (
                    <tr key={e.id}>
                      <td>
                        <button className="table-name" onClick={() => setDetail(e)}>
                          <ExpenseIcon category={e.category} />
                          <span>
                            <strong>{e.name}</strong>
                            <small>{e.category}</small>
                          </span>
                        </button>
                      </td>
                      <td>{shortDate(e.date)}</td>
                      <td>
                        <div className="table-payers">
                          {e.payers.map((p) => (
                            <span key={p.memberId}>
                              <Avatar member={data.members.find((m) => m.id === p.memberId)} small />
                              {data.members.find((m) => m.id === p.memberId)?.name}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td>{e.shares.length} 人</td>
                      <td className="num">
                        <strong>
                          {money(
                            filter === 'mine'
                              ? e.shares.find((x) => x.memberId === memberId)?.amount || 0
                              : e.total,
                          )}
                        </strong>
                      </td>
                      <td>
                        <button
                          className="table-open"
                          aria-label={`查看${e.name}明細`}
                          onClick={() => setDetail(e)}
                        >
                          <ArrowUpRight />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mobile-expense-list">
              {rows.map((e) => (
                <button key={e.id} onClick={() => setDetail(e)}>
                  <div className="mobile-expense-main">
                    <ExpenseIcon category={e.category} />
                    <div>
                      <h3>{e.name}</h3>
                      <p>
                        {shortDate(e.date)} · {e.category}
                      </p>
                    </div>
                  </div>
                  <div className="mobile-expense-meta">
                    <span>
                      {e.payers.map((p) => data.members.find((m) => m.id === p.memberId)?.name).join('、')}
                      代付 · {e.shares.length} 人分攤
                    </span>
                    <strong>
                      {money(
                        filter === 'mine'
                          ? e.shares.find((x) => x.memberId === memberId)?.amount || 0
                          : e.total,
                      )}
                    </strong>
                  </div>
                </button>
              ))}
            </div>
          </>
        ) : (
          <Empty
            icon={Receipt}
            title="還沒有符合的支出"
            description={query ? '試試其他名稱或日期。' : '新增一筆費用，開始一起記帳。'}
            action={!query && <NewButton compact />}
          />
        )}
      </section>
      {filter === 'mine' && mine && (
        <div className="surface personal-summary">
          <span>
            我的應分攤 <strong>{money(mine.share)}</strong>
          </span>
          <span>
            已代付 <strong>{money(mine.paid)}</strong>
          </span>
          <span>
            剩餘{mine.net >= 0 ? '應收' : '應付'}{' '}
            <strong className={cashFlowClass(mine.net)}>{money(Math.abs(mine.net))}</strong>
          </span>
        </div>
      )}
      <Info tone="neutral">
        <Receipt className="size-4 shrink-0" />
        <span>只有已確認的支出會納入結算。餐廳點餐中的金額是預估，核算後才會正式入帳。</span>
      </Info>
      {detail && <ExpenseDetail expense={detail} onClose={() => setDetail(null)} />}
    </>
  )
}
