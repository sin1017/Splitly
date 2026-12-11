import { PendingRestaurantBills } from './pending-restaurant-bills'
import { useState } from 'react'
import { cashFlowClass } from '@/lib/utils'
import { Link, useNavigate } from '@tanstack/react-router'
import {
  CalendarDays,
  MapPin,
  Users,
  Wallet,
  CreditCard,
  Plus,
  Utensils,
  TrainFront,
  BedDouble,
  Ticket,
  Coffee,
  Receipt,
  Check,
  Compass,
  ArrowUpRight,
  type LucideIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarStack, Empty, PageHeading, SectionHeading, Status } from '@/components/shared'
import { useApp } from '@/lib/use-app'
import { balances, money, shortDate, type Expense } from '@/lib/domain'
import { ActivityForm, NewButton } from './forms'
import { ExpenseDetail } from './expenses'
import { ActivityActions } from './activity-actions'

const categoryIcons: Record<string, LucideIcon> = {
  住宿: BedDouble,
  交通: TrainFront,
  門票: Ticket,
  早餐: Coffee,
  午餐: Utensils,
  晚餐: Utensils,
  飲料: Coffee,
}
export function ExpenseIcon({ category }: { category: string }) {
  const Icon = categoryIcons[category] || Receipt
  return (
    <span
      className={
        'expense-icon inline-flex items-center justify-center shrink-0 size-11 rounded-[12px] bg-[#eff4f0] text-[#4d7b62] [&.sage]:bg-[#e9f3ec] [&.sage]:text-[#41836a] [&.blue]:bg-[#edf2fb] [&.blue]:text-[#6688b7] [&.peach]:bg-[#fcf0e7] [&.peach]:text-[#bd8a64] [&.lavender]:bg-[#f1edfa] [&.lavender]:text-[#8a76b0] ' +
        (category === '住宿'
          ? 'lavender'
          : category === '交通'
            ? 'blue'
            : category === '門票'
              ? 'peach'
              : 'sage')
      }
    >
      <Icon />
    </span>
  )
}
export function OverviewPage() {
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
        <article className="relative bg-white border border-solid border-t-border border-r-border border-b-border border-l-border rounded-[13px] py-5.5 px-6 flex flex-col gap-2 max-md:rounded-[11px] max-[375px]:py-3.5 max-[375px]:px-[9px] min-[375px]:max-md:py-4 min-[375px]:max-md:px-3 md:max-[1001px]:py-4.5 md:max-[1001px]:px-4 min-[1001px]:max-[1201px]:px-[19px] [&>strong]:text-[1.75rem] [&>strong]:tracking-[-0.035em] [&>strong]:font-semibold [&>strong]:text-[#345b43] max-[375px]:[&>strong]:text-[0.9rem] max-md:[&>strong]:tracking-[-0.04em] max-md:[&>strong]:whitespace-nowrap min-[375px]:max-md:[&>strong]:text-[1.05rem] md:max-[1201px]:[&>strong]:text-[1.55rem] [&>small]:text-xs [&>small]:text-[#7a8e71] max-md:[&>small]:text-[0.625rem] max-md:[&>small]:leading-[1.8]">
          <span className="inline-flex items-center justify-center shrink-0 size-[35px] rounded-[10px] bg-[#eff4f0] text-[#4d7b62] absolute top-5 right-[21px] max-[1001px]:hidden max-[1201px]:size-[31px] max-[1201px]:right-[15px] [&.sage]:bg-[#e9f3ec] [&.sage]:text-[#41836a] [&.blue]:bg-[#edf2fb] [&.blue]:text-[#6688b7] [&.peach]:bg-[#fcf0e7] [&.peach]:text-[#bd8a64] [&_svg]:size-[17px] sage">
            <Wallet />
          </span>
          <span className="text-sm text-[#687e61] max-md:text-[0.6875rem]">活動總費用</span>
          <strong>{money(total)}</strong>
          <small>{expenses.length} 筆已入帳支出</small>
        </article>
        <article className="relative bg-white border border-solid border-t-border border-r-border border-b-border border-l-border rounded-[13px] py-5.5 px-6 flex flex-col gap-2 max-md:rounded-[11px] max-[375px]:py-3.5 max-[375px]:px-[9px] min-[375px]:max-md:py-4 min-[375px]:max-md:px-3 md:max-[1001px]:py-4.5 md:max-[1001px]:px-4 min-[1001px]:max-[1201px]:px-[19px] [&>strong]:text-[1.75rem] [&>strong]:tracking-[-0.035em] [&>strong]:font-semibold [&>strong]:text-[#345b43] max-[375px]:[&>strong]:text-[0.9rem] max-md:[&>strong]:tracking-[-0.04em] max-md:[&>strong]:whitespace-nowrap min-[375px]:max-md:[&>strong]:text-[1.05rem] md:max-[1201px]:[&>strong]:text-[1.55rem] [&>small]:text-xs [&>small]:text-[#7a8e71] max-md:[&>small]:text-[0.625rem] max-md:[&>small]:leading-[1.8]">
          <span className="inline-flex items-center justify-center shrink-0 size-[35px] rounded-[10px] bg-[#eff4f0] text-[#4d7b62] absolute top-5 right-[21px] max-[1001px]:hidden max-[1201px]:size-[31px] max-[1201px]:right-[15px] [&.sage]:bg-[#e9f3ec] [&.sage]:text-[#41836a] [&.blue]:bg-[#edf2fb] [&.blue]:text-[#6688b7] [&.peach]:bg-[#fcf0e7] [&.peach]:text-[#bd8a64] [&_svg]:size-[17px] blue">
            <Receipt />
          </span>
          <span className="text-sm text-[#687e61] max-md:text-[0.6875rem]">我的應分攤</span>
          <strong>{money(mine.share)}</strong>
          <small>依實際參與與共享計算</small>
        </article>
        <article className="relative bg-white border border-solid border-t-border border-r-border border-b-border border-l-border rounded-[13px] py-5.5 px-6 flex flex-col gap-2 max-md:rounded-[11px] max-[375px]:py-3.5 max-[375px]:px-[9px] min-[375px]:max-md:py-4 min-[375px]:max-md:px-3 md:max-[1001px]:py-4.5 md:max-[1001px]:px-4 min-[1001px]:max-[1201px]:px-[19px] [&>strong]:text-[1.75rem] [&>strong]:tracking-[-0.035em] [&>strong]:font-semibold [&>strong]:text-[#345b43] max-[375px]:[&>strong]:text-[0.9rem] max-md:[&>strong]:tracking-[-0.04em] max-md:[&>strong]:whitespace-nowrap min-[375px]:max-md:[&>strong]:text-[1.05rem] md:max-[1201px]:[&>strong]:text-[1.55rem] [&>small]:text-xs [&>small]:text-[#7a8e71] max-md:[&>small]:text-[0.625rem] max-md:[&>small]:leading-[1.8]">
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
        <section className="surface bg-card border border-solid border-t-border border-r-border border-b-border border-l-border rounded-[15px] p-[25px] max-md:rounded-[12px] max-md:p-5 md:max-[1201px]:p-5.5">
          <SectionHeading
            title="一起點餐"
            subtitle="想吃什麼，就一起選吧。"
            action={
              <Link
                to="/orders"
                className="inline-flex items-center gap-[5px] text-[0.8125rem] text-[#6d8175] whitespace-nowrap [&_svg]:size-[15px] [&:hover]:text-primary"
              >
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
        <section className="surface bg-card border border-solid border-t-border border-r-border border-b-border border-l-border rounded-[15px] p-[25px] max-md:rounded-[12px] max-md:p-5 md:max-[1201px]:p-5.5 pb-[17px] max-[1001px]:hidden">
          <SectionHeading title="這次，還有這些事" />
          <div className="flex gap-[13px] my-6 mx-0 [&_.feature-icon]:size-8.5 [&_.feature-icon]:rounded-[9px] [&_.feature-icon>svg]:size-[17px] [&_h3]:text-[0.8125rem] [&_p]:text-[0.8125rem] [&_p]:text-[#6f835f] [&_p]:mt-[5px] [&_p]:mb-[7px] [&_p]:mx-0 [&_p]:leading-[1.8] [&_a]:text-[0.8125rem] [&_a]:text-[#6f835f]">
            <span className="feature-icon inline-flex items-center justify-center shrink-0 size-11 rounded-[12px] bg-[#eff4f0] text-[#4d7b62] max-md:size-[41px] [&.green]:bg-[#e9f3ec] [&.green]:text-[#41836a] [&.blue]:bg-[#edf2fb] [&.blue]:text-[#6688b7] [&.peach]:bg-[#fcf0e7] [&.peach]:text-[#bd8a64] green">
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
              <Link
                to="/orders"
                className="inline-flex items-center gap-[5px] text-[0.8125rem] text-[#6d8175] whitespace-nowrap [&_svg]:size-[15px] [&:hover]:text-primary"
              >
                去點餐 <ArrowUpRight />
              </Link>
            </div>
          </div>
          <div className="flex gap-[13px] my-6 mx-0 [&_.feature-icon]:size-8.5 [&_.feature-icon]:rounded-[9px] [&_.feature-icon>svg]:size-[17px] [&_h3]:text-[0.8125rem] [&_p]:text-[0.8125rem] [&_p]:text-[#6f835f] [&_p]:mt-[5px] [&_p]:mb-[7px] [&_p]:mx-0 [&_p]:leading-[1.8] [&_a]:text-[0.8125rem] [&_a]:text-[#6f835f]">
            <span className="feature-icon inline-flex items-center justify-center shrink-0 size-11 rounded-[12px] bg-[#eff4f0] text-[#4d7b62] max-md:size-[41px] [&.green]:bg-[#e9f3ec] [&.green]:text-[#41836a] [&.blue]:bg-[#edf2fb] [&.blue]:text-[#6688b7] [&.peach]:bg-[#fcf0e7] [&.peach]:text-[#bd8a64] peach">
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
              <Link
                to="/settlement"
                className="inline-flex items-center gap-[5px] text-[0.8125rem] text-[#6d8175] whitespace-nowrap [&_svg]:size-[15px] [&:hover]:text-primary"
              >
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
      <section className="surface bg-card border border-solid border-t-border border-r-border border-b-border border-l-border rounded-[15px] p-[25px] max-md:rounded-[12px] max-md:p-5 md:max-[1201px]:p-5.5 mb-5.5 max-md:[&_.section-heading>div>p]:hidden">
        <SectionHeading
          title="最近的支出"
          subtitle="有人先付，也有人一起分擔。"
          action={
            <Link
              to="/expenses"
              className="inline-flex items-center gap-[5px] text-[0.8125rem] text-[#6d8175] whitespace-nowrap [&_svg]:size-[15px] [&:hover]:text-primary"
            >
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
                  {shortDate(e.date)} · {data.members.find((m) => m.id === e.creatorId)?.name}記錄 ·{' '}
                  {e.shares.length} 人分攤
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
export function ActivitiesPage() {
  const { data, memberId, setActivityId } = useApp(),
    navigate = useNavigate()
  const [create, setCreate] = useState(false),
    [filter, setFilter] = useState('active')
  const activities = data.activities
    .filter((a) => a.memberIds.includes(memberId) && (filter === 'closed' ? a.closed : !a.closed))
    .slice(0, filter === 'closed' ? 10 : undefined)
  return (
    <>
      <PageHeading
        eyebrow="YOUR SHARED STORIES"
        title="每一場相聚，都好好記著。"
        subtitle="旅行也好，一頓飯也好，找到屬於你們的那一場。"
        action={
          <Button onClick={() => setCreate(true)}>
            <Plus />
            建立活動
          </Button>
        }
      />
      <div className="filter-tabs inline-flex bg-[#edf2ed] rounded-[9px] p-1 gap-1 items-center mb-5.5 [&>button]:py-[9px] [&>button]:px-4.5 [&>button]:rounded-[7px] [&>button]:text-[#90a08d] [&>button]:text-[0.8125rem] [&>button]:whitespace-nowrap max-md:[&>button]:px-4 max-md:[&>button]:text-sm max-md:[&>button]:min-h-10.5 [&>button.active]:bg-white [&>button.active]:text-[#50734f] [&>button.active]:shadow-[0_1px_3px_#253b2520] [&>button>span]:text-[0.65rem] [&>button>span]:opacity-75 [&>button>span]:ml-[7px] max-md:[&>button>span]:text-[0.6875rem] [&.compact]:flex [&.compact]:mt-[17px] [&.compact]:mb-5 [&.compact]:mx-0 [&.compact>button]:flex-1 [&.compact>button]:py-2 [&.compact>button]:px-2.5">
        <button className={filter === 'active' ? 'active' : ''} onClick={() => setFilter('active')}>
          進行中
        </button>
        <button className={filter === 'closed' ? 'active' : ''} onClick={() => setFilter('closed')}>
          過往活動 <span>最近 10 筆</span>
        </button>
      </div>
      <div className="grid grid-cols-2 gap-[25px] max-md:grid-cols-1 max-md:gap-5.5 md:max-[1001px]:gap-4.5">
        {activities.map((a, i) => (
          <article
            className="bg-white border border-solid border-t-border border-r-border border-b-border border-l-border rounded-[15px] overflow-hidden"
            key={a.id}
          >
            <div
              className={
                'relative bg-[#e8f1e4] h-[175px] flex items-center justify-between overflow-hidden p-7.5 text-[#9ab28a] max-md:h-40 max-[1001px]:p-[25px] md:max-[1001px]:h-37.5 [&>span:first-child]:text-[3rem] [&>span:first-child]:tracking-[0.12em] [&>span:first-child]:text-[#729268] [&>span:first-child]:font-medium max-[1001px]:[&>span:first-child]:text-[2.3rem] [&>svg]:size-27.5 [&>svg]:stroke-[1] [&>svg]:rotate-14 [&>svg]:opacity-70 [&>svg]:mr-2.5 max-[1001px]:[&>svg]:size-22.5 [&>.status-badge]:absolute [&>.status-badge]:top-5 [&>.status-badge]:right-5 [&>.status-badge]:bg-white [&>.status-badge]:text-[#89a07d] [&.cover-1]:bg-[#f8eee6] [&.cover-1]:text-[#c4a88f] [&.cover-1>span:first-child]:text-[#aa8b6f] [&.cover-2]:bg-[#e9edf5] [&.cover-2]:text-[#a1aec6] cover-' +
                (i % 3)
              }
            >
              <span>{a.location}</span>
              {a.purpose === '旅行' ? <Compass /> : <Coffee />}
              <Status>{a.purpose}</Status>
            </div>
            <div className="p-6 max-md:p-5.5 [&_h2]:text-[1.1rem] [&>p]:flex [&>p]:gap-[7px] [&>p]:items-center [&>p]:text-[#9aa591] [&>p]:text-xs [&>p]:mt-2.5 max-md:[&>p]:text-[0.8rem] max-md:[&>p]:flex-wrap [&>p>svg]:size-3.5">
              <div className="field-row flex items-center justify-between gap-3 flex-wrap [&>div]:flex [&>div]:items-center [&>div]:gap-1">
                <h2>{a.name}</h2>
                {a.closed && <Check className="text-primary size-5" />}
              </div>
              <p>
                <CalendarDays />
                {a.start} — {a.end}
              </p>
              <div className="mt-[25px] flex flex-wrap items-center justify-between gap-3 max-md:mt-5.5">
                <AvatarStack ids={a.memberIds} />
                <div className="ml-auto flex flex-wrap items-center gap-2">
                  <ActivityActions activity={a} />
                  <Button
                    variant="outline"
                    onClick={() => {
                      setActivityId(a.id)
                      void navigate({ to: '/overview' })
                    }}
                  >
                    查看活動
                  </Button>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>
      {!activities.length && (
        <div className="surface bg-card border border-solid border-t-border border-r-border border-b-border border-l-border rounded-[15px] p-[25px] max-md:rounded-[12px] max-md:p-5 md:max-[1201px]:p-5.5">
          <Empty
            icon={CalendarDays}
            title={filter === 'closed' ? '還沒有過往活動' : '還沒有進行中的活動'}
            description="讓下一次相聚，成為一個新的開始。"
            action={
              <Button onClick={() => setCreate(true)}>
                <Plus />
                建立活動
              </Button>
            }
          />
        </div>
      )}
      <p className="text-[0.8125rem] text-[#92a097] mt-6 max-md:leading-[1.8]">
        資料儲存在這個瀏覽器，過往清單最多顯示 10 筆；尚未連接雲端同步。
      </p>
      {create && (
        <ActivityForm onClose={() => setCreate(false)} onCreated={() => void navigate({ to: '/overview' })} />
      )}
    </>
  )
}
export function MembersPage() {
  const { data, activityId } = useApp()
  const activity = data.activities.find((a) => a.id === activityId)!
  return (
    <>
      <PageHeading title="一起出發的夥伴" subtitle="加入活動，不代表需要分攤每一筆費用。" />
      <section className="surface bg-card border border-solid border-t-border border-r-border border-b-border border-l-border rounded-[15px] p-[25px] max-md:rounded-[12px] max-md:p-5 md:max-[1201px]:p-5.5">
        <SectionHeading
          title="參與與分攤對照表"
          subtitle="點餐參與範圍與已入帳支出分開列示；— 代表沒有分攤。"
        />
        <div className="overflow-x-auto">
          <table className="border-collapse min-w-full text-base [&_th]:p-[1rem] [&_th]:text-left [&_th]:border-b [&_th]:border-solid [&_th]:border-b-[#e5e9e7] [&_th]:whitespace-nowrap [&_td]:p-[1rem] [&_td]:text-left [&_td]:border-b [&_td]:border-solid [&_td]:border-b-[#e5e9e7] [&_td]:whitespace-nowrap [&_thead_th]:bg-[#f4f7f5]">
            <thead>
              <tr>
                <th scope="col">成員</th>
                {data.restaurants
                  .filter((r) => r.activityId === activityId)
                  .map((r) => (
                    <th scope="col" key={r.id}>
                      {r.name}（點餐）
                    </th>
                  ))}
                {data.expenses
                  .filter((e) => e.activityId === activityId)
                  .map((e) => (
                    <th scope="col" key={e.id}>
                      {e.name}
                    </th>
                  ))}
              </tr>
            </thead>
            <tbody>
              {activity.memberIds.map((id) => (
                <tr key={id}>
                  <th scope="row">{data.members.find((m) => m.id === id)?.name}</th>
                  {data.restaurants
                    .filter((r) => r.activityId === activityId)
                    .map((r) => (
                      <td key={r.id}>{r.memberIds.includes(id) ? '參加' : '—'}</td>
                    ))}
                  {data.expenses
                    .filter((e) => e.activityId === activityId)
                    .map((e) => (
                      <td key={e.id}>
                        {e.shares.some((p) => p.memberId === id)
                          ? money(e.shares.find((p) => p.memberId === id)!.amount)
                          : '—'}
                      </td>
                    ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <div className="grid grid-cols-3 gap-5 max-md:grid-cols-1 max-md:gap-4 md:max-[1201px]:grid-cols-2">
        {activity.memberIds.map((id) => {
          const m = data.members.find((m) => m.id === id)!
          const restaurants = data.restaurants.filter(
            (r) => r.activityId === activityId && r.memberIds.includes(id),
          )
          const ledger = balances(data, activityId).find((r) => r.memberId === id)!
          return (
            <article
              className="surface bg-card border border-solid border-t-border border-r-border border-b-border border-l-border rounded-[15px] p-[25px] max-md:rounded-[12px] max-md:p-5 md:max-[1201px]:p-5.5 [&>h2]:mt-[17px] [&>h2]:text-[1.1rem] max-md:[&>h2]:text-[1.15rem] [&>p]:text-[#6a7c65] [&>p]:text-sm [&>p]:mt-1.5 [&>p]:mb-5 [&>p]:mx-0 [&_.member-participation]:flex [&_.member-participation]:flex-col [&_.member-participation]:gap-2.5 [&_.member-participation]:min-h-22.5 max-md:[&_.member-participation]:min-h-0 max-md:[&_.member-participation]:mb-[3px] [&_.line-summary]:border-t [&_.line-summary]:border-solid [&_.line-summary]:border-t-border [&_.line-summary]:pt-4.5 [&_.line-summary]:mt-4.5 [&_.line-summary]:text-[0.8125rem] [&_.line-summary]:flex [&_.line-summary]:items-center [&_.line-summary]:justify-between [&_.line-summary]:gap-2.5 max-md:[&_.line-summary]:text-[0.9rem] max-md:grid max-md:grid-cols-1 max-md:gap-0 max-md:[&>.field-row_.member-avatar]:size-12"
              key={id}
            >
              <div className="field-row flex items-center justify-between gap-3 flex-wrap [&>div]:flex [&>div]:items-center [&>div]:gap-1">
                <Avatar member={m} />
                <Status tone={id === activity.hostId ? 'green' : 'neutral'}>
                  {id === activity.hostId ? '活動主揪' : '參與成員'}
                </Status>
              </div>
              <h2>{m.name}</h2>
              <p>{m.tagline}</p>
              <div className="member-participation [&>span]:text-[0.7rem] [&>span]:text-[#a3ac99] max-md:[&>span]:text-[0.8125rem] [&>div]:flex [&>div]:flex-wrap [&>div]:gap-[7px] max-md:[&>div]:gap-2">
                <span>參加的點餐</span>
                <div>
                  {restaurants.length ? (
                    restaurants.map((r) => <Status key={r.id}>{r.name}</Status>)
                  ) : (
                    <span className="text-muted-foreground">尚未參加</span>
                  )}
                </div>
              </div>
              <div className="line-summary [&>span]:text-[#90a085]">
                <span>本次應分攤</span>
                <strong>{money(ledger.share)}</strong>
              </div>
            </article>
          )
        })}
      </div>
      <div className="surface border border-solid border-t-border border-r-border border-b-border border-l-border rounded-[15px] p-[25px] max-md:rounded-[12px] max-md:p-5 md:max-[1201px]:p-5.5 flex gap-[17px] mt-5.5 bg-[#f4f8f2] max-md:gap-3 max-md:pt-[19px] max-md:pb-[19px] max-md:px-[19px] [&>svg]:size-[25px] [&>svg]:text-[#92aa84] [&>svg]:shrink-0 [&_h3]:text-sm max-md:[&_h3]:text-[0.9rem] [&_p]:text-sm [&_p]:text-[#6a7c65] [&_p]:mt-2 max-md:[&_p]:leading-[1.9]">
        <Users />
        <div>
          <h3>一起記帳，也尊重每個人的參與範圍。</h3>
          <p>
            活動成員可以發起點餐與新增支出；主揪及餐廳建立者可以管理餐廳與所有點餐。每筆費用的分攤名單會獨立保存，新增成員不會自動分攤舊費用。
          </p>
        </div>
      </div>
    </>
  )
}
