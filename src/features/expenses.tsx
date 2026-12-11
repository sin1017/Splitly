import { ExpenseActions, ExpenseHistory } from './expense-management'
import { PendingRestaurantBills } from './pending-restaurant-bills'
import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { cashFlowClass } from '@/lib/utils'
import { Search, Receipt, FileText, ArrowUpRight } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Avatar, Empty, Info, Modal, PageHeading, Status } from '@/components/shared'
import { useApp } from '@/lib/use-app'
import { balances, money, shortDate, type Expense } from '@/lib/domain'
import { NewButton } from './forms'
import { ExpenseIcon } from './overview'

export function ExpenseDetail({ expense, onClose }: { expense: Expense; onClose: () => void }) {
  const { data } = useApp()
  const e = data.expenses.find((record) => record.id === expense.id) || expense
  const name = (id: string) => data.members.find((m) => m.id === id)?.name
  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title={e.name}
      description={`${e.date} · ${name(e.creatorId)}記錄`}
    >
      <div className="flex flex-col gap-5.5 max-md:gap-[23px]">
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
        <div className="flex flex-col gap-3 [&>div]:flex [&>div]:items-center [&>div]:justify-between [&>div]:gap-[15px] [&>div]:text-sm [&>div>span]:text-[#8c9d8e] [&>div>strong]:font-medium">
          <div>
            <span>費用金額</span>
            <strong>{money(e.base)}</strong>
          </div>
          <div>
            <span>服務費</span>
            <strong>{money(e.service)}</strong>
          </div>
        </div>
        <section className="border-t border-solid border-t-border pt-5 flex flex-col gap-[15px]">
          <h3>代付明細</h3>
          {e.payers.map((p) => (
            <div
              className="flex gap-2.5 items-center text-sm py-1.5 px-0 max-md:text-base max-md:py-2 [&>strong]:ml-auto [&>strong]:font-medium [&>span:not(.member-avatar)]:text-[#718771]"
              key={p.memberId}
            >
              <Avatar member={data.members.find((m) => m.id === p.memberId)} small />
              <span>{name(p.memberId)}</span>
              <strong>{money(p.amount)}</strong>
            </div>
          ))}
        </section>
        <section className="border-t border-solid border-t-border pt-5 flex flex-col gap-[15px]">
          <h3>分攤明細</h3>
          {e.shares.map((p) => (
            <div
              className="flex gap-2.5 items-center text-sm py-1.5 px-0 max-md:text-base max-md:py-2 [&>strong]:ml-auto [&>strong]:font-medium [&>span:not(.member-avatar)]:text-[#718771]"
              key={p.memberId}
            >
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
        title="活動總費用"
        subtitle="查看共同費用，或只看看屬於自己的那一份。"
        action={<NewButton />}
      />
      <PendingRestaurantBills />
      <div className="flex items-center justify-between gap-5 max-md:items-stretch max-md:gap-[15px] max-md:flex-col [&_.filter-tabs]:mb-0">
        <div className="filter-tabs inline-flex bg-[#edf2ed] rounded-[9px] p-1 gap-1 items-center mb-5.5 [&>button]:py-[9px] [&>button]:px-4.5 [&>button]:rounded-[7px] [&>button]:text-[#90a08d] [&>button]:text-[0.8125rem] [&>button]:whitespace-nowrap max-md:[&>button]:px-4 max-md:[&>button]:text-sm max-md:[&>button]:min-h-10.5 [&>button.active]:bg-white [&>button.active]:text-[#50734f] [&>button.active]:shadow-[0_1px_3px_#253b2520] [&>button>span]:text-[0.65rem] [&>button>span]:opacity-75 [&>button>span]:ml-[7px] max-md:[&>button>span]:text-[0.6875rem] [&.compact]:flex [&.compact]:mt-[17px] [&.compact]:mb-5 [&.compact]:mx-0 [&.compact>button]:flex-1 [&.compact>button]:py-2 [&.compact>button]:px-2.5">
          <button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>
            活動總表
          </button>
          <button className={filter === 'mine' ? 'active' : ''} onClick={() => setFilter('mine')}>
            只看我的
          </button>
        </div>
        <div className="relative w-60 shrink-0 max-md:w-full [&>svg]:absolute [&>svg]:left-[13px] [&>svg]:top-[13px] [&>svg]:text-[#a4b19b] [&>svg]:size-[17px] max-md:[&>svg]:top-3.5 [&>input]:pl-10 [&>input]:text-[0.8rem]! [&>input]:bg-white max-md:[&_input]:text-base!">
          <Search />
          <Input
            aria-label="搜尋支出"
            placeholder="搜尋名稱或類型"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>
      <div className="flex gap-2 my-5.5 mx-0 max-md:my-[19px] max-md:flex-wrap [&>button]:py-2 [&>button]:px-[13px] [&>button]:text-sm [&>button]:rounded-[7px] [&>button]:text-[#6d825b] max-md:[&>button]:min-h-10 [&>button.active]:bg-[#e9f1e4] [&>button.active]:text-[#69865b]">
        <button className={day === 'all' ? 'active' : ''} onClick={() => setDay('all')}>
          全部日期
        </button>
        {dates.map((date) => (
          <button key={date} className={day === date ? 'active' : ''} onClick={() => setDay(date)}>
            {shortDate(date)}
          </button>
        ))}
      </div>
      <section className="surface bg-card border border-solid border-t-border border-r-border border-b-border border-l-border rounded-[15px] p-[25px] max-md:rounded-[12px] max-md:p-5 md:max-[1201px]:p-5.5 pb-[7px] mb-5.5 overflow-hidden max-md:pt-5 max-md:px-[19px]">
        <div className="flex items-center justify-between gap-[15px] pt-0 pb-5 px-0 max-md:border-b max-md:border-solid max-md:border-b-border [&>strong]:text-[1.3rem] [&>strong]:text-[#4f794e] [&>strong]:tracking-[-0.03em] max-md:[&>strong]:text-[1.2rem] [&_p]:text-[0.7rem] [&_p]:text-[#a1aa95] [&_p]:mt-1 max-md:[&_p]:text-xs max-md:[&_p]:mt-[7px]">
          <div>
            <h2>{filter === 'mine' ? '我的消費與代付' : '共同費用總表'}</h2>
            <p>{rows.length} 筆已入帳支出</p>
          </div>
          <strong>{money(total)}</strong>
        </div>
        {rows.length ? (
          <>
            <div className="my-0 mx-[-25px] max-[1201px]:mx-[-22px] max-md:hidden [&_table]:w-full [&_table]:border-collapse [&_table]:text-[0.8125rem] [&_th]:bg-[#f9fbf7] [&_th]:text-[#6a815c] [&_th]:text-[0.8125rem] [&_th]:tracking-[0.04em] [&_th]:py-3.5 [&_th]:px-4 [&_th]:text-left [&_th]:font-[450] [&_th]:border-t [&_th]:border-t-border [&_th]:border-b [&_th]:border-solid [&_th]:border-b-border max-[1201px]:[&_th]:px-[11px] [&_th:first-child]:pl-[25px] [&_td:first-child]:pl-[25px] [&_td]:py-[19px] [&_td]:px-4 [&_td]:border-b [&_td]:border-solid [&_td]:border-b-[#edf2e8] [&_td]:text-[#6d825f] [&_td]:text-sm max-[1201px]:[&_td]:px-[11px] [&_tr:last-child_td]:border-0 [&_tr:last-child_td]:border-solid [&_tr:last-child_td]:border-t-current [&_tr:last-child_td]:border-r-current [&_tr:last-child_td]:border-b-current [&_tr:last-child_td]:border-l-current [&_.num]:text-right [&_.num]:whitespace-nowrap [&_.num]:text-[#425f34] max-[1201px]:[&_.expense-icon]:hidden">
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
                        <button
                          className="flex items-center gap-3 text-left [&_.expense-icon]:size-[35px] [&_.expense-icon]:rounded-[8px] [&_.expense-icon_svg]:size-[17px] [&>span>strong]:block [&>span>strong]:text-[#58724f] [&>span>strong]:text-[0.9375rem] [&_small]:block [&_small]:mt-[5px] [&_small]:text-[0.8125rem] [&_small]:text-[#6f835f]"
                          onClick={() => setDetail(e)}
                        >
                          <ExpenseIcon category={e.category} />
                          <span>
                            <strong>{e.name}</strong>
                            <small>{e.category}</small>
                          </span>
                        </button>
                      </td>
                      <td>{shortDate(e.date)}</td>
                      <td>
                        <div className="grid gap-[5px] [&>span]:flex [&>span]:items-center [&>span]:gap-[7px] [&>span]:whitespace-nowrap [&>span]:text-[0.8125rem] [&>span]:text-[#6f835f] [&_.member-avatar]:size-[23px] [&_.member-avatar]:text-[0.6rem]">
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
                          className="p-[7px] [&>svg]:size-[15px] [&>svg]:text-[#b6c0a9]"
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
            <div className="hidden max-md:flex max-md:flex-col max-md:[&>button]:py-5 max-md:[&>button]:px-0 max-md:[&>button]:border-b max-md:[&>button]:border-solid max-md:[&>button]:border-b-border max-md:[&>button]:text-left max-md:[&>button:last-child]:border-b-0 max-md:[&>button:last-child]:border-solid max-md:[&>button:last-child]:border-b-current">
              {rows.map((e) => (
                <button key={e.id} onClick={() => setDetail(e)}>
                  <div className="max-md:flex max-md:gap-[13px] max-md:items-center max-md:[&_.expense-icon]:size-[39px] max-md:[&_.expense-icon]:rounded-[10px] max-md:[&>div]:min-w-0 max-md:[&>div]:flex-1 max-md:[&_h3]:text-[0.95rem] max-md:[&_h3]:leading-[1.7] max-md:[&_p]:text-xs max-md:[&_p]:text-[#a0ad90] max-md:[&_p]:mt-[5px]">
                    <ExpenseIcon category={e.category} />
                    <div>
                      <h3>{e.name}</h3>
                      <p>
                        {shortDate(e.date)} · {e.category}
                      </p>
                    </div>
                  </div>
                  <div className="max-md:flex max-md:items-end max-md:justify-between max-md:gap-[15px] max-md:mt-4.5 [&>span]:text-[0.8125rem] [&>span]:text-[#6f835f] max-md:[&>span]:leading-[1.7] max-md:[&>strong]:whitespace-nowrap max-md:[&>strong]:text-[1.05rem] max-md:[&>strong]:text-[#66844d]">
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
            title="還沒有任何支出"
            description={query ? '試試其他名稱或日期。' : ''}
            action={!query && <NewButton compact />}
          />
        )}
      </section>
      {filter === 'mine' && mine && (
        <div className="surface bg-card border border-solid border-t-border border-r-border border-b-border border-l-border rounded-[15px] p-[25px] max-md:rounded-[12px] max-md:p-5 md:max-[1201px]:p-5.5 flex justify-between gap-5 mb-5.5 max-md:gap-3.5 max-md:flex-wrap [&>span]:flex [&>span]:flex-col [&>span]:gap-2.5 [&>span]:text-xs [&>span]:text-[#94a187] max-md:[&>span]:gap-[9px] [&_strong]:text-[1.2rem] [&_strong]:text-[#5e7d51] max-md:[&_strong]:text-[1.05rem]">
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
      <ExpenseHistory />
      {detail && <ExpenseDetail expense={detail} onClose={() => setDetail(null)} />}
    </>
  )
}
