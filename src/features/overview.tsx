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
        'expense-icon ' +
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
        title="一起出發，帳目都清楚。"
        subtitle="把時間留給好風景和好朋友，分帳的事交給 Splitly。"
        action={<NewButton />}
      />
      <section className="trip-banner">
        <div className="trip-banner-content">
          <div className="trip-badges">
            <Status tone="green">{activity.purpose === '旅行' ? '多日旅行' : '單日聚餐'}</Status>
            <span>{activity.closed ? '已結束的回憶' : '我們的下一段回憶'}</span>
          </div>
          <h2>{activity.name}</h2>
          <div className="trip-meta">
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
          <div className="trip-bottom">
            <AvatarStack ids={activity.memberIds} />
            <span>每個人，都只付自己參加的部分。</span>
          </div>
        </div>
        <div className="trip-art" aria-hidden="true">
          <div className="art-orbit" />
          <div className="art-ticket">
            <span>SPLITLY / TRAVEL CLUB</span>
            <Compass />
            <strong>{activity.location}</strong>
            <small>GOOD COMPANY, GOOD TRIP.</small>
            <div className="ticket-dots" />
          </div>
          <span className="art-star">✳</span>
          <span className="art-path" />
        </div>
      </section>
      <div className="stat-grid">
        <article className="stat-card">
          <span className="stat-icon sage">
            <Wallet />
          </span>
          <span className="stat-label">活動總費用</span>
          <strong>{money(total)}</strong>
          <small>{expenses.length} 筆已確認支出</small>
        </article>
        <article className="stat-card">
          <span className="stat-icon blue">
            <Receipt />
          </span>
          <span className="stat-label">我的應分攤</span>
          <strong>{money(mine.share)}</strong>
          <small>依實際參與與共享計算</small>
        </article>
        <article className="stat-card">
          <span className="stat-icon peach">
            <CreditCard />
          </span>
          <span className="stat-label">我的已代付</span>
          <strong>{money(mine.paid)}</strong>
          <small>
            {mine.net < 0 ? '剩餘應付 ' : '剩餘應收 '}
            <span className={cashFlowClass(mine.net)}>{money(Math.abs(mine.net))}</span>
          </small>
        </article>
      </div>
      <div className="overview-grid">
        <section className="surface">
          <SectionHeading
            title="一起點餐"
            subtitle="想吃什麼，就一起選吧。"
            action={
              <Link to="/orders" className="text-link">
                查看全部 <ArrowUpRight />
              </Link>
            }
          />
          {restaurants.length ? (
            restaurants.map((r) => {
              const items = data.orders.filter((o) => o.restaurantId === r.id && o.submitted && !o.cancelled)
              return (
                <Link to="/orders" search={{ restaurant: r.id }} className="restaurant-summary" key={r.id}>
                  <span className="restaurant-icon">
                    <Utensils />
                  </span>
                  <div>
                    <div className="restaurant-title">
                      <h3>{r.name}</h3>
                      <Status tone={r.locked ? 'neutral' : 'green'}>
                        {r.locked ? '已鎖定' : `第 ${r.round} 輪${r.round > 1 ? '加點' : '點餐'}中`}
                      </Status>
                    </div>
                    <p>
                      {shortDate(r.date)} · {r.title} · {r.memberIds.length} 人參與
                    </p>
                    <span className="tiny">
                      {items.length} 項已送出 · {r.serviceRate ? `服務費 ${r.serviceRate}%` : '免服務費'}
                    </span>
                  </div>
                  <span className="restaurant-open">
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
        <section className="surface next-card">
          <SectionHeading title="這次，還有這些事" />
          <div className="next-item">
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
              <Link to="/orders" className="text-link">
                去點餐 <ArrowUpRight />
              </Link>
            </div>
          </div>
          <div className="next-item">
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
              <Link to="/settlement" className="text-link">
                查看結算 <ArrowUpRight />
              </Link>
            </div>
          </div>
          <div className="gentle-note">
            <span>✳</span>
            <p>
              各筆費用獨立選擇分攤成員，
              <br />
              只參加用餐的人不會自動分攤住宿與交通。
            </p>
          </div>
        </section>
      </div>
      <section className="surface recent-expenses">
        <SectionHeading
          title="最近的支出"
          subtitle="有人先付，也有人一起分擔。"
          action={
            <Link to="/expenses" className="text-link">
              費用明細 <ArrowUpRight />
            </Link>
          }
        />
        {expenses.length ? (
          expenses.slice(0, 4).map((e) => (
            <button className="expense-summary" key={e.id} onClick={() => setDetail(e)}>
              <ExpenseIcon category={e.category} />
              <div>
                <h3>{e.name}</h3>
                <p>
                  {shortDate(e.date)} · {data.members.find((m) => m.id === e.creatorId)?.name}記錄 ·{' '}
                  {e.shares.length} 人分攤
                </p>
              </div>
              <strong>{money(e.total)}</strong>
              <span className="subtle-arrow">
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
      <div className="filter-tabs">
        <button className={filter === 'active' ? 'active' : ''} onClick={() => setFilter('active')}>
          進行中
        </button>
        <button className={filter === 'closed' ? 'active' : ''} onClick={() => setFilter('closed')}>
          過往活動 <span>最近 10 筆</span>
        </button>
      </div>
      <div className="activity-grid">
        {activities.map((a, i) => (
          <article className="activity-card" key={a.id}>
            <div className={'activity-cover cover-' + (i % 3)}>
              <span>{a.location}</span>
              {a.purpose === '旅行' ? <Compass /> : <Coffee />}
              <Status>{a.purpose}</Status>
            </div>
            <div className="activity-card-body">
              <div className="field-row">
                <h2>{a.name}</h2>
                {a.closed && <Check className="text-primary size-5" />}
              </div>
              <p>
                <CalendarDays />
                {a.start} — {a.end}
              </p>
              <div className="activity-card-bottom">
                <AvatarStack ids={a.memberIds} />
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
          </article>
        ))}
      </div>
      {!activities.length && (
        <div className="surface">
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
      <p className="page-footnote">示範資料儲存在這個瀏覽器，過往清單最多顯示 10 筆；尚未連接雲端同步。</p>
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
      <section className="surface">
        <SectionHeading
          title="參與與分攤對照表"
          subtitle="點餐參與範圍與已入帳支出分開列示；— 代表沒有分攤。"
        />
        <div style={{ overflowX: 'auto' }}>
          <table className="participation-table">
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
      <div className="member-grid">
        {activity.memberIds.map((id) => {
          const m = data.members.find((m) => m.id === id)!
          const restaurants = data.restaurants.filter(
            (r) => r.activityId === activityId && r.memberIds.includes(id),
          )
          const ledger = balances(data, activityId).find((r) => r.memberId === id)!
          return (
            <article className="surface member-card" key={id}>
              <div className="field-row">
                <Avatar member={m} />
                <Status tone={id === activity.hostId ? 'green' : 'neutral'}>
                  {id === activity.hostId ? '活動主揪' : '參與成員'}
                </Status>
              </div>
              <h2>{m.name}</h2>
              <p>{m.tagline}</p>
              <div className="member-participation">
                <span>參加的點餐</span>
                <div>
                  {restaurants.length ? (
                    restaurants.map((r) => <Status key={r.id}>{r.name}</Status>)
                  ) : (
                    <span className="muted">尚未參加</span>
                  )}
                </div>
              </div>
              <div className="line-summary">
                <span>本次應分攤</span>
                <strong>{money(ledger.share)}</strong>
              </div>
            </article>
          )
        })}
      </div>
      <div className="surface permissions-note">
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
