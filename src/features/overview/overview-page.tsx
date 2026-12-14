import { useMemberName } from '@/lib/use-member-name'
import { AvatarStack, Empty, PageHeading, SectionHeading, Status } from '@/components/shared'
import { ActivityActions } from '@/features/activities/ui/activity-actions'
import { ExpenseDetail } from '@/features/expenses/ui/expense-detail'
import { ExpenseIcon } from '@/features/shared'
import { NewButton } from '@/features/shared'
import { PendingRestaurantBills } from '@/features/shared'
import { balances, money, shortDate, type Expense } from '@/lib/domain'
import { useApp } from '@/lib/use-app'
import { cashFlowClass } from '@/lib/utils'
import { Link } from '@tanstack/react-router'
import {
  ArrowUpRight,
  CalendarDays,
  Compass,
  CreditCard,
  MapPin,
  Receipt,
  Users,
  Utensils,
  Wallet,
} from 'lucide-react'
import { useState } from 'react'

export function OverviewPage() {
  const displayMemberName = useMemberName()
  const { data, memberId, activityId } = useApp()
  const activity = data.activities.find((a) => a.id === activityId)!
  const restaurants = data.restaurants.filter((r) => r.activityId === activityId)
  const expenses = data.expenses.filter((e) => e.activityId === activityId),
    total = expenses.reduce((s, e) => s + e.total, 0)
  const mine = balances(data, activityId).find((r) => r.memberId === memberId) || {
    share: 0,
    paid: 0,
    net: 0,
  }
  const [detail, setDetail] = useState<Expense | null>(null)
  const openRestaurants = restaurants.filter((r) => !r.locked)
  return (
    <>
      <PageHeading
        eyebrow="GOOD TIMES, SHARED FAIRLY"
        title="聚餐、旅行輕鬆分帳"
        action={
          <div className="flex shrink-0 items-center justify-end gap-2">
            <NewButton />
            <ActivityActions activity={activity} />
          </div>
        }
      />
      <section className="relative min-h-[247px] overflow-hidden border border-solid border-t-[#dfeae1] border-r-[#dfeae1] border-b-[#dfeae1] border-l-[#dfeae1] rounded-[16px] bg-[#edf4eb] mb-[25px] py-7 px-8 flex items-center justify-between max-md:min-h-57 max-md:rounded-[13px] max-md:py-[23px] max-md:px-5 md:max-[1201px]:p-[25px] min-[1600px]:min-h-[265px] [&_h2]:text-[1.9rem] [&_h2]:tracking-[-0.035em] [&_h2]:text-[#365a41] [&_h2]:font-semibold max-[375px]:[&_h2]:text-[1.45rem] min-[375px]:max-md:[&_h2]:text-[1.6rem]">
        <div className="relative z-2 max-w-[75%] max-md:max-w-full md:max-[1001px]:max-w-[83%] min-[1001px]:max-[1201px]:max-w-[80%]">
          <div className="flex items-center gap-2.5 text-[#90a28a] text-xs mb-3.5 max-md:text-[0.65rem] max-md:mb-[13px] [&_.status-badge]:bg-[#dae9d7] [&_.status-badge]:text-[#698960] [&_.status-badge]:py-[5px] [&_.status-badge]:px-2.5">
            <Status tone="green">
              {activity.purpose === '旅行' ? '多日旅行' : activity.purpose === '聚餐' ? '聚餐' : '其他'}
            </Status>
          </div>
          <h2>{activity.name}</h2>
          <div className="flex flex-wrap items-center gap-[19px] mt-[17px] max-md:gap-[11px] max-md:mt-[15px] max-[375px]:max-w-full min-[375px]:max-md:max-w-[85%] md:max-[1201px]:gap-3 [&>span]:flex [&>span]:items-center [&>span]:gap-1.5 [&>span]:text-sm [&>span]:text-[#6a7c65] max-md:[&>span]:text-[0.8125rem] [&_svg]:size-3.5 max-md:[&_svg]:size-[13px] max-md:[&>span:first-child]:basis-full">
            <span>
              <CalendarDays />
              {activity.start.replaceAll('-', '.')} — {activity.end.slice(5).replace('-', '.')}
            </span>
            <span>
              <MapPin />
              {activity.location}
            </span>
            <span>
              <Users />
              {activity.memberIds.length} 位同行夥伴
            </span>
          </div>
          <div className="flex items-center gap-3 mt-6 max-md:gap-2 max-md:mt-[19px] max-md:flex-wrap [&>span]:text-[0.6875rem] [&>span]:text-[#8ba181] max-md:[&>span]:text-[#6c825c] md:max-[1201px]:[&>span]:text-[0.625rem] max-md:[&_.member-avatar]:size-[27px] max-md:[&_.member-avatar]:text-[0.65rem] max-md:[&_.avatar-more]:size-[27px]">
            <AvatarStack ids={activity.memberIds} />
          </div>
        </div>
        <div
          className="relative w-57.5 h-50 shrink-0 self-center max-[1001px]:absolute max-md:w-27.5 max-md:scale-55 max-md:origin-top-left max-md:right-[-18px] max-md:opacity-45 max-md:top-2 max-md:pointer-events-none md:max-[1201px]:w-47.5 md:max-[1201px]:scale-85 md:max-[1201px]:origin-right md:max-[1001px]:right-3 md:max-[1001px]:opacity-80"
          aria-hidden="true"
        >
          <div className="absolute top-[-20px] right-0 bottom-0 left-[5px] size-60 border border-solid border-t-[#d7e5d1] border-r-[#d7e5d1] border-b-[#d7e5d1] border-l-[#d7e5d1] rounded-full [&:before]:content-[''] [&:before]:absolute [&:before]:top-5 [&:before]:right-5 [&:before]:bottom-5 [&:before]:left-5 [&:before]:border [&:before]:border-solid [&:before]:border-t-[#e0eadb] [&:before]:border-r-[#e0eadb] [&:before]:border-b-[#e0eadb] [&:before]:border-l-[#e0eadb] [&:before]:rounded-full" />
          <div className="absolute left-9 top-[5px] w-[145px] h-47.5 py-[17px] px-3.5 bg-[#fffcf4] border border-solid border-t-[#dbe2cf] border-r-[#dbe2cf] border-b-[#dbe2cf] border-l-[#dbe2cf] rotate-11 rounded-[8px] shadow-[5px_8px_0_#dce6d3] text-[#728a62] text-center [&>span]:block [&>span]:text-[6px] [&>span]:tracking-[2px] [&>svg]:block [&>svg]:size-15.5 [&>svg]:my-3.5 [&>svg]:mx-auto [&>svg]:text-[#87a075] [&>svg]:stroke-[1] [&>strong]:block [&>strong]:text-[20px] [&>strong]:font-medium [&>strong]:tracking-[0.14em] [&>small]:block [&>small]:text-[5px] [&>small]:tracking-[1px] [&>small]:mt-2">
            <span>SPLITLY / TRAVEL CLUB</span>
            <Compass />
            <strong>{activity.location}</strong>
            <small>GOOD COMPANY, GOOD TRIP.</small>
            <div className="border-t [border-top-style:dashed] border-t-[#cdd8c0] mt-[13px]" />
          </div>
          <span className="absolute right-[5px] top-5 text-[43px] text-[#a9bd8b] rotate-10">✳</span>
          <span className="absolute size-10.5 border border-dashed border-t-[#b6c8a5] border-r-[#b6c8a5] border-b-[#b6c8a5] border-l-[#b6c8a5] rounded-full bottom-3 left-0" />
        </div>
      </section>
      <div className="grid grid-cols-3 gap-[19px] mb-7 max-[375px]:gap-[7px] max-md:mb-5.5 min-[375px]:max-md:gap-[9px]">
        <article className="summary-card">
          <span className="inline-flex items-center justify-center shrink-0 size-[35px] rounded-[10px] bg-[#eff4f0] text-[#4d7b62] absolute top-5 right-[21px] max-[1001px]:hidden max-[1201px]:size-[31px] max-[1201px]:right-[15px] [&.sage]:bg-[#e9f3ec] [&.sage]:text-[#41836a] [&.blue]:bg-[#edf2fb] [&.blue]:text-[#6688b7] [&.peach]:bg-[#fcf0e7] [&.peach]:text-[#bd8a64] [&_svg]:size-[17px] sage">
            <Wallet />
          </span>
          <span className="text-sm text-[#687e61] max-md:text-[0.6875rem]">活動總費用</span>
          <strong>{money(total)}</strong>
          <small>{expenses.length} 筆已入帳支出</small>
        </article>
        <article className="summary-card">
          <span className="inline-flex items-center justify-center shrink-0 size-[35px] rounded-[10px] bg-[#eff4f0] text-[#4d7b62] absolute top-5 right-[21px] max-[1001px]:hidden max-[1201px]:size-[31px] max-[1201px]:right-[15px] [&.sage]:bg-[#e9f3ec] [&.sage]:text-[#41836a] [&.blue]:bg-[#edf2fb] [&.blue]:text-[#6688b7] [&.peach]:bg-[#fcf0e7] [&.peach]:text-[#bd8a64] [&_svg]:size-[17px] blue">
            <Receipt />
          </span>
          <span className="text-sm text-[#687e61] max-md:text-[0.6875rem]">我的應分攤</span>
          <strong>{money(mine.share)}</strong>
          <small>依實際參與與共享計算</small>
        </article>
        <article className="summary-card">
          <span className="inline-flex items-center justify-center shrink-0 size-[35px] rounded-[10px] bg-[#eff4f0] text-[#4d7b62] absolute top-5 right-[21px] max-[1001px]:hidden max-[1201px]:size-[31px] max-[1201px]:right-[15px] [&.sage]:bg-[#e9f3ec] [&.sage]:text-[#41836a] [&.blue]:bg-[#edf2fb] [&.blue]:text-[#6688b7] [&.peach]:bg-[#fcf0e7] [&.peach]:text-[#bd8a64] [&_svg]:size-[17px] peach">
            <CreditCard />
          </span>
          <span className="text-sm text-[#687e61] max-md:text-[0.6875rem]">我的已代付</span>
          <strong>{money(mine.paid)}</strong>
          <small>
            {mine.net < 0 ? '剩餘應付 ' : '剩餘應收 '}
            <span className={cashFlowClass(mine.net)}>{money(Math.abs(mine.net))}</span>
          </small>
        </article>
      </div>
      <PendingRestaurantBills />
      <div className="grid grid-cols-[minmax(0,_1.55fr)_minmax(260px,_1fr)] gap-5.5 mb-6 max-[1001px]:grid-cols-1 max-[1201px]:gap-4.5 max-md:mb-5 min-[1001px]:max-[1201px]:grid-cols-[1.35fr_1fr] min-[1600px]:grid-cols-[1.6fr_1fr]">
        <section className="surface">
          <SectionHeading
            title="一起點餐"
            subtitle="想吃什麼，就一起選吧。"
            action={
              <Link to="/orders" className="inline-link">
                查看全部 <ArrowUpRight />
              </Link>
            }
          />
          {restaurants.length ? (
            restaurants.map((r) => {
              const items = data.orders.filter((o) => o.restaurantId === r.id && o.submitted && !o.cancelled)
              return (
                <Link
                  to="/orders"
                  search={{ restaurant: r.id }}
                  className="flex gap-[15px] items-center border-t border-solid border-t-[#eef1ed] py-[21px] px-0 max-md:gap-[11px] max-md:py-[19px] [&:last-child]:pb-[3px] [&:hover_h3]:text-primary [&>div]:flex-1 [&>div]:min-w-0 [&_p]:text-sm [&_p]:text-[#6a7c65] [&_p]:mb-[5px] max-md:[&_p]:text-xs [&_.tiny]:text-sm [&_.tiny]:text-[#6a7c65] max-md:[&_.tiny]:text-xs [&_h3]:text-[0.9375rem] max-md:[&_h3]:text-sm max-md:[&_.status-badge]:text-[0.625rem]"
                  key={r.id}
                >
                  <span className="grid place-items-center w-[43px] h-[49px] bg-[#f6f5ed] text-[#a3a47a] rounded-[10px] shrink-0 max-md:w-[35px] max-md:h-10.5 [&_svg]:size-5.5 [&_svg]:stroke-[1.5]">
                    <Utensils />
                  </span>
                  <div>
                    <div className="flex items-center gap-2.5 flex-wrap mb-[5px] max-md:gap-[7px] max-md:[&_h3]:text-[0.95rem] max-md:[&_.status-badge]:text-[0.625rem]">
                      <h3>{r.name}</h3>
                      <Status tone={r.locked ? 'neutral' : 'green'}>
                        {r.locked ? '已鎖定' : `第 ${r.round} 輪${r.round > 1 ? '加點' : '點餐'}中`}
                      </Status>
                    </div>
                    <p>
                      {shortDate(r.date)} · {r.title} · {r.memberIds.length} 人參與
                    </p>
                    <span className="tiny text-[0.8125rem] text-muted-foreground">
                      {items.length} 項已送出 · {r.serviceRate ? `服務費 ${r.serviceRate}%` : '免服務費'}
                    </span>
                  </div>
                  <span className="text-[#a6b4a8] max-md:hidden [&>svg]:size-4">
                    <ArrowUpRight />
                  </span>
                </Link>
              )
            })
          ) : (
            <Empty
              icon={Utensils}
              title="還沒有一起點餐的地方"
              description="新增一家餐廳，邀朋友選喜歡的餐點。"
              action={<NewButton compact />}
            />
          )}
        </section>
        <section className="surface pb-[17px] max-[1001px]:hidden">
          <SectionHeading title="這次，還有這些事" />
          <div className="flex gap-[13px] my-6 mx-0 [&_.feature-icon]:size-8.5 [&_.feature-icon]:rounded-[9px] [&_.feature-icon>svg]:size-[17px] [&_h3]:text-[0.8125rem] [&_p]:text-[0.8125rem] [&_p]:text-[#6f835f] [&_p]:mt-[5px] [&_p]:mb-[7px] [&_p]:mx-0 [&_p]:leading-[1.8] [&_a]:text-[0.8125rem] [&_a]:text-[#6f835f]">
            <span className="feature-icon green">
              <Utensils />
            </span>
            <div>
              <h3>
                {openRestaurants.length ? `${openRestaurants.length} 家店開放點餐中` : '點餐已暫時告一段落'}
              </h3>
              <p>
                {openRestaurants.length
                  ? '確認餐點與共享成員，送出你的選擇。'
                  : '主揪與餐廳建立者可以重新開放加點。'}
              </p>
              <Link to="/orders" className="inline-link">
                去點餐 <ArrowUpRight />
              </Link>
            </div>
          </div>
          <div className="flex gap-[13px] my-6 mx-0 [&_.feature-icon]:size-8.5 [&_.feature-icon]:rounded-[9px] [&_.feature-icon>svg]:size-[17px] [&_h3]:text-[0.8125rem] [&_p]:text-[0.8125rem] [&_p]:text-[#6f835f] [&_p]:mt-[5px] [&_p]:mb-[7px] [&_p]:mx-0 [&_p]:leading-[1.8] [&_a]:text-[0.8125rem] [&_a]:text-[#6f835f]">
            <span className="feature-icon peach">
              <CreditCard />
            </span>
            <div>
              <h3>
                {data.payments.filter(
                  (p) => p.activityId === activityId && p.toId === memberId && p.status === 'reported',
                ).length
                  ? '有一筆款項等你確認'
                  : '每一筆，都有清楚的去向'}
              </h3>
              <p>查看代付、分攤與還款，彼此都安心。</p>
              <Link to="/settlement" className="inline-link">
                查看結算 <ArrowUpRight />
              </Link>
            </div>
          </div>
          <div className="border-t [border-top-style:dashed] border-t-[#e6ece0] pt-[15px] flex items-center gap-[13px] [&>span]:text-[#b9c69f] [&>span]:text-[27px] [&_p]:text-[0.6875rem] [&_p]:text-[#a1ac94] [&_p]:leading-[1.8]">
            <span>✳</span>
            <p>
              各筆費用獨立選擇分攤成員，
              <br />
              只參加用餐的人不會自動分攤住宿與交通。
            </p>
          </div>
        </section>
      </div>
      <section className="surface mb-5.5 max-md:[&_.section-heading>div>p]:hidden">
        <SectionHeading
          title="最近的支出"
          subtitle="有人先付，也有人一起分擔。"
          action={
            <Link to="/expenses" className="inline-link">
              費用明細 <ArrowUpRight />
            </Link>
          }
        />
        {expenses.length ? (
          expenses.slice(0, 4).map((e) => (
            <button
              className="w-full flex gap-[15px] items-center text-left py-4 px-0 border-t border-solid border-t-[#edf1ed] max-md:gap-[11px] [&:last-child]:pb-px [&>div]:flex-1 [&>div]:min-w-0 [&_h3]:text-[0.9375rem] max-md:[&_h3]:text-sm max-md:[&_h3]:leading-[1.6] [&_p]:text-sm [&_p]:text-[#6a7c65] [&_p]:mt-1 max-md:[&_p]:text-xs max-md:[&_p]:leading-[1.8] [&>strong]:text-base [&>strong]:font-[550] [&>strong]:text-[#556c5a] [&>strong]:whitespace-nowrap [&_.expense-icon]:size-9 [&_.expense-icon]:rounded-[10px] max-md:[&_.expense-icon]:size-8 max-md:[&_.expense-icon]:rounded-[8px] [&_.expense-icon>svg]:size-4.5"
              key={e.id}
              onClick={() => setDetail(e)}
            >
              <ExpenseIcon category={e.category} />
              <div>
                <h3>{e.name}</h3>
                <p>
                  {shortDate(e.date)} · {displayMemberName(e.creatorId)}記錄 · {e.shares.length} 人分攤
                </p>
              </div>
              <strong>{money(e.total)}</strong>
              <span className="text-[#b6c1b3] max-md:hidden [&_svg]:size-3.5">
                <ArrowUpRight />
              </span>
            </button>
          ))
        ) : (
          <Empty
            icon={Receipt}
            title="第一筆支出，從這裡開始"
            description="住宿、交通、門票，都可以一起記下。"
            action={<NewButton compact />}
          />
        )}
      </section>
      {detail && <ExpenseDetail expense={detail} onClose={() => setDetail(null)} />}
    </>
  )
}
