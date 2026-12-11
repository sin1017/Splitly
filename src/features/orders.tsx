import { useState, type FormEvent } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import {
  Utensils,
  Image,
  LockKeyhole,
  LockKeyholeOpen,
  History,
  Plus,
  Check,
  Pencil,
  Trash2,
  ShoppingBag,
  Settings2,
  FileCheck2,
  ClipboardList,
  Coffee,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Avatar,
  AvatarStack,
  Choice,
  Empty,
  Info,
  Modal,
  PageHeading,
  Status,
  SubmitButton,
} from '@/components/shared'
import { useApp } from '@/lib/use-app'
import { canEditRestaurantExpense, editRestaurantExpense } from '@/lib/expense-management'
import {
  canEditOrder,
  canManage,
  freezeRound,
  money,
  orderTotal,
  reopenRound,
  restaurantTotal,
  shortDate,
  split,
  toCents,
  validateExpense,
  type Data,
  type Expense,
  type MenuItem,
  type Order,
  type Restaurant,
} from '@/lib/domain'
import { NewButton, OrderForm, RestaurantForm } from './forms'

function auditEntry(
  restaurantId: string,
  actorId: string,
  action: string,
  before: string,
  after: string,
  reason: string,
) {
  return {
    id: crypto.randomUUID(),
    restaurantId,
    actorId,
    action,
    before,
    after,
    reason,
    time: new Date().toISOString(),
  }
}
function orderDescription(o: Order) {
  return `${o.name} × ${o.quantity} · ${money(orderTotal(o))}${o.sugar ? ` · ${o.sugar}/${o.ice}` : ''} · ${o.note || '無備註'}`
}
export function OrdersPage() {
  const { data, activityId } = useApp(),
    navigate = useNavigate()
  const search = useSearch({ strict: false }) as { restaurant?: string }
  const restaurants = data.restaurants.filter((r) => r.activityId === activityId)
  const selected = restaurants.find((r) => r.id === search.restaurant) || restaurants[0]
  return (
    <>
      <PageHeading
        title="今天吃什麼"
        subtitle="自己的餐點自己選，想分享的再一起分。"
        action={<NewButton />}
      />
      {restaurants.length ? (
        <>
          <div
            className="flex gap-3 flex-wrap mb-5.5 max-md:grid max-md:gap-2.5 max-md:grid-cols-2 [&>button]:flex [&>button]:items-center [&>button]:gap-[11px] [&>button]:border [&>button]:border-solid [&>button]:border-t-border [&>button]:border-r-border [&>button]:border-b-border [&>button]:border-l-border [&>button]:bg-white [&>button]:rounded-[10px] [&>button]:py-3.5 [&>button]:px-[17px] [&>button]:min-w-52.5 [&>button]:text-left [&>button]:text-[0.9375rem] [&>button]:text-[#819077] max-md:[&>button]:gap-[9px] max-md:[&>button]:py-3 max-md:[&>button]:px-[11px] max-md:[&>button]:min-w-0 max-md:[&>button]:text-[0.8125rem] [&>button.active]:border-[#9bc0a3] [&>button.active]:bg-[#f0f7ef] [&>button.active]:text-[#447c4b] [&>button>span:nth-child(2)]:flex-1 [&_small]:block [&_small]:text-[0.8125rem] [&_small]:text-[#6d825f] [&_small]:mt-[5px] max-md:[&_small]:text-[0.6875rem] max-md:[&_small]:leading-[1.8] max-md:[&>button>svg]:size-[13px]"
            aria-label="選擇餐廳"
          >
            {restaurants.map((r) => (
              <button
                key={r.id}
                className={r.id === selected.id ? 'active' : ''}
                onClick={() => void navigate({ to: '/orders', search: { restaurant: r.id } })}
              >
                <span className="grid place-items-center size-8.5 bg-[#eef3e9] rounded-[8px] max-md:hidden [&_svg]:size-[17px]">
                  {r.title.includes('飲料') ? <Coffee /> : <Utensils />}
                </span>
                <span>
                  {r.name}
                  <small>
                    {shortDate(r.date)} · {r.title}
                  </small>
                </span>
                {r.locked ? (
                  <LockKeyhole className="size-4" />
                ) : (
                  <span className="size-1.5 bg-[#7fa778] rounded-full ml-2.5 max-md:size-[5px] max-md:ml-0" />
                )}
              </button>
            ))}
          </div>
          <RestaurantOrders key={selected.id} restaurant={selected} />
        </>
      ) : (
        <div className="surface bg-card border border-solid border-t-border border-r-border border-b-border border-l-border rounded-[15px] p-[25px] max-md:rounded-[12px] max-md:p-5 md:max-[1201px]:p-5.5">
          <Empty
            icon={Utensils}
            title="想吃什麼呢？"
            description="發起點餐，加入店家菜單。"
            action={<NewButton compact />}
          />
        </div>
      )}
    </>
  )
}
function RestaurantOrders({ restaurant: r }: { restaurant: Restaurant }) {
  const { data, memberId, update, pending } = useApp()
  const manager = canManage(data, r, memberId)
  const [view, setView] = useState('mine'),
    [editing, setEditing] = useState<{ item: MenuItem; order?: Order } | null>(null)
  const [settings, setSettings] = useState(false),
    [menuView, setMenuView] = useState(false),
    [log, setLog] = useState(false),
    [lock, setLock] = useState(false),
    [summary, setSummary] = useState(false),
    [billing, setBilling] = useState(false),
    [importing, setImporting] = useState(false)
  const [menuEdit, setMenuEdit] = useState<MenuItem | 'new' | null>(null),
    [cancelling, setCancelling] = useState<Order | null>(null),
    [reason, setReason] = useState('')
  const menu = data.menu.filter((i) => i.restaurantId === r.id)
  const orders = data.orders.filter((o) => o.restaurantId === r.id),
    mine = orders.filter((o) => o.ownerId === memberId),
    drafts = mine.filter((o) => !o.submitted && !o.cancelled)
  const shown = view === 'mine' ? mine : orders.filter((o) => o.submitted),
    subtotal = restaurantTotal(data, r.id)
  const myEstimated = orders
    .filter((o) => o.submitted && !o.cancelled && o.participantIds.includes(memberId))
    .reduce(
      (s, o) =>
        s +
        (split(orderTotal(o) + Math.round((orderTotal(o) * r.serviceRate) / 100), o.participantIds).find(
          (x) => x.memberId === memberId,
        )?.amount || 0),
      0,
    )
  const billed = data.expenses.find((e) => e.restaurantId === r.id && e.activityId === r.activityId)
  async function sendOrders() {
    try {
      await update((current) => {
        const restaurant = current.restaurants.find((x) => x.id === r.id)!
        if (restaurant.locked || !restaurant.memberIds.includes(memberId)) throw new Error('目前不接受點餐。')
        const ready = current.orders.filter(
          (o) => o.restaurantId === r.id && o.ownerId === memberId && !o.submitted && !o.cancelled,
        )
        if (!ready.length) throw new Error('目前沒有尚未送出的餐點。')
        return {
          ...current,
          orders: current.orders.map((o) =>
            ready.some((x) => x.id === o.id) ? { ...o, submitted: true, round: restaurant.round } : o,
          ),
          audit: [
            auditEntry(
              r.id,
              memberId,
              '送出點餐',
              '尚未送出',
              ready.map(orderDescription).join('；'),
              `第 ${restaurant.round} 輪點餐`,
            ),
            ...current.audit,
          ],
        }
      }, `已送出 ${drafts.length} 項餐點`)
    } catch {
      /* Error shown by shared mutation handler. */
    }
  }
  async function changeRound(reopen: boolean) {
    try {
      await update(
        (current) => {
          const next = reopen ? reopenRound(current, r.id, memberId) : freezeRound(current, r.id, memberId)
          return {
            ...next,
            audit: [
              auditEntry(
                r.id,
                memberId,
                reopen ? `重新開放第 ${r.round + 1} 輪` : `鎖定第 ${r.round} 輪`,
                reopen ? '已鎖定' : '點餐開放中',
                reopen ? '接受新加點，原單仍鎖定' : '本輪已送出餐點維持鎖定',
                reopen ? '重新開放加點' : '準備向店家送單',
              ),
              ...current.audit,
            ],
          }
        },
        reopen ? '已開放加點，原單維持鎖定' : '已鎖定本輪點餐',
      )
      setLock(false)
    } catch {
      /* Shared error toast. */
    }
  }
  async function cancel() {
    if (!cancelling) return
    const required = cancelling.submitted && (cancelling.frozen || cancelling.ownerId !== memberId)
    if (required && !reason.trim()) {
      toast.error('請填寫取消原因')
      return
    }
    try {
      await update(
        (current) => {
          const original = current.orders.find((o) => o.id === cancelling.id)!
          const restaurant = current.restaurants.find((x) => x.id === r.id)!
          if (!canEditOrder(current, restaurant, original, memberId))
            throw new Error('這筆餐點目前不可修改。')
          return {
            ...current,
            orders: original.submitted
              ? current.orders.map((o) => (o.id === original.id ? { ...o, cancelled: true } : o))
              : current.orders.filter((o) => o.id !== original.id),
            audit: original.submitted
              ? [
                  auditEntry(
                    r.id,
                    memberId,
                    '取消餐點',
                    orderDescription(original),
                    '已取消，不納入訂餐金額',
                    reason || '調整自己的點餐',
                  ),
                  ...current.audit,
                ]
              : current.audit,
          }
        },
        cancelling.submitted ? '已取消餐點，原紀錄仍保留' : '已刪除草稿',
      )
      setCancelling(null)
    } catch {
      /* Shared error toast. */
    }
  }
  function row(o: Order) {
    const owner = data.members.find((m) => m.id === o.ownerId),
      editable = canEditOrder(data, r, o, memberId)
    return (
      <article
        className={
          'py-5 px-0 border-b border-solid border-b-[#edf1e5] max-md:py-[23px] [&.cancelled]:opacity-65 ' +
          (o.cancelled ? 'cancelled' : '')
        }
        key={o.id}
      >
        <div className="flex justify-between items-start gap-2.5 [&_h3]:text-base max-md:[&_h3]:leading-[1.6] [&_h3>span]:ml-[7px] [&_h3>span]:text-[#a9b397] [&_h3>span]:text-xs [&_h3>span]:font-normal max-md:[&_h3>span]:text-sm [&_p]:flex [&_p]:gap-1.5 [&_p]:items-center [&_p]:mt-[9px] [&_p]:text-[#6f835f] [&_p]:text-[0.8125rem] max-md:[&_p]:mt-[11px] [&_.member-avatar]:size-[21px] [&_.member-avatar]:text-[0.6rem] max-md:[&_.member-avatar]:size-[25px] max-md:[&_.member-avatar]:text-[0.6875rem] [&_.status-badge]:text-[0.6rem] [&_.status-badge]:py-1 [&_.status-badge]:px-1.5 max-md:[&_.status-badge]:text-[0.6875rem]">
          <div>
            <h3>
              {o.name}
              <span>× {o.quantity}</span>
            </h3>
            <p>
              <Avatar member={owner} small />
              {owner?.name} · 第 {o.round} 輪
            </p>
          </div>
          <Status tone={o.cancelled ? 'red' : o.frozen ? 'neutral' : o.submitted ? 'green' : 'amber'}>
            {o.cancelled ? '已取消' : o.frozen ? '已鎖定' : o.submitted ? '已送出' : '草稿'}
          </Status>
        </div>
        <p className="text-sm text-[#6a7c65] leading-[1.9] mt-[11px] mb-[9px] mx-0 wrap-anywhere max-md:my-3.5">
          {o.sugar && `${o.sugar} / ${o.ice} · `}
          {o.participantIds.length === 1
            ? '個人獨享'
            : `共享：${o.participantIds.map((id) => data.members.find((m) => m.id === id)?.name).join('、')}`}
          {o.note && (
            <>
              <br />
              備註：{o.note}
            </>
          )}
        </p>
        <div className="flex items-center justify-between gap-2.5 [&>strong]:text-base [&>strong]:text-[#728b5a] [&>div]:flex [&>div]:gap-0 [&_button]:text-[0.8125rem] [&_button]:min-h-9! [&_button]:py-1! [&_button]:px-[7px]! [&_button]:text-[#9dae85] max-md:[&_button]:py-[7px]! max-md:[&_button]:px-2.5! [&_button_svg]:size-3 max-md:[&_button_svg]:size-4">
          <strong>{money(orderTotal(o))}</strong>
          {editable && (
            <div>
              <Button
                variant="ghost"
                aria-label={`編輯${o.name}`}
                onClick={() => {
                  const item = menu.find((i) => i.id === o.itemId)
                  if (item) setEditing({ item, order: o })
                }}
              >
                <Pencil />
                編輯
              </Button>
              <Button
                variant="ghost"
                aria-label={`取消${o.name}`}
                onClick={() => {
                  setReason('')
                  setCancelling(o)
                }}
              >
                <Trash2 />
              </Button>
            </div>
          )}
          {o.frozen && !manager && !o.cancelled && (
            <span className="flex items-center gap-1 text-[#b2bd9d] text-[0.6rem] max-md:gap-[5px] max-md:text-[0.6875rem] [&_svg]:size-[11px] max-md:[&>svg]:size-[13px]">
              <LockKeyhole />
              原單已固定
            </span>
          )}
        </div>
      </article>
    )
  }
  return (
    <>
      <section className="surface bg-card border border-solid border-t-border border-r-border border-b-border border-l-border rounded-[15px] p-[25px] max-md:rounded-[12px] max-md:p-5 md:max-[1201px]:p-5.5 pt-[23px] pb-[15px] px-[25px] mb-5 max-md:pt-5 max-md:pb-3.5 max-md:px-4.5">
        <div className="flex gap-4 items-center max-md:gap-[13px] max-md:flex-wrap [&>div]:flex-1 [&>div]:min-w-0 max-[375px]:[&>div]:min-w-[145px] min-[375px]:max-md:[&>div]:min-w-45 [&_p]:text-sm [&_p]:text-[#6a7c65] [&_p]:mt-2 max-md:[&_p]:text-[0.8125rem] max-md:[&_p]:leading-[1.8] [&>button]:text-sm max-[1001px]:[&>button]:px-3 max-md:[&>button]:w-full max-md:[&>button]:min-h-10 max-md:[&>button]:mt-[3px]">
          <span className="size-13.5 bg-[#f2f3e7] text-[#a0a268] rounded-[12px] grid place-items-center shrink-0 max-md:w-10.5 max-md:h-[45px] max-md:rounded-[10px] [&>svg]:size-[27px] [&>svg]:stroke-[1.5] max-md:[&>svg]:size-[23px]">
            <Utensils />
          </span>
          <div>
            <div className="flex items-center gap-3 flex-wrap max-[375px]:gap-1.5 min-[375px]:max-md:gap-2 [&>h2]:text-xl max-[375px]:[&_h2]:text-base min-[375px]:max-md:[&_h2]:text-[1.15rem] max-md:[&_.status-badge]:text-[0.625rem] max-md:[&_.status-badge]:py-[5px] max-md:[&_.status-badge]:px-[7px]">
              <h2>{r.name}</h2>
              <Status tone={r.locked ? 'neutral' : 'green'}>
                {r.locked ? '暫停點餐' : `第 ${r.round} 輪${r.round > 1 ? '加點' : '點餐'}中`}
              </Status>
              {billed && <Status tone="green">已核算入帳</Status>}
            </div>
            <p>
              {shortDate(r.date)} · {r.memberIds.length} 人參與 ·{' '}
              {r.serviceRate ? `${r.serviceRate}% 服務費` : '無服務費'}
            </p>
          </div>
          <Button variant="outline" onClick={() => setMenuView(true)}>
            <Image />
            原始菜單
          </Button>
        </div>
        <div className="flex justify-between gap-[15px] items-center border-t border-solid border-t-[#eef1e8] pt-[15px] mt-5 flex-wrap max-md:gap-[17px] max-md:items-stretch max-md:flex-col">
          <div className="flex gap-2.5 items-center max-md:gap-[9px] max-md:flex-wrap [&>span]:text-sm [&>span]:text-[#6a7c65] max-md:[&>span]:text-[0.8125rem] max-md:[&>span]:max-w-none md:max-[1201px]:[&>span]:max-w-50">
            <AvatarStack ids={r.memberIds} />
            <span>
              {data.members.find((m) => m.id === r.creatorId)?.name}建立 ·{' '}
              {r.payerId ? data.members.find((m) => m.id === r.payerId)?.name + '代付' : '代付者待確認'}
            </span>
          </div>
          <div className="flex gap-[3px] flex-wrap max-md:grid max-md:gap-1.5 max-md:grid-cols-4 md:max-[1201px]:gap-px [&>[data-slot='button']]:py-2 [&>[data-slot='button']]:px-[9px] [&>[data-slot='button']]:text-sm [&>[data-slot='button']]:min-h-10 max-md:[&>[data-slot='button']]:py-1.5 max-md:[&>[data-slot='button']]:px-[5px] max-md:[&>[data-slot='button']]:text-xs max-md:[&>[data-slot='button']]:gap-[5px] [&_svg]:size-3.5 max-md:[&>button:last-child]:col-span-full max-md:[&>button:last-child]:text-sm max-md:[&>button:last-child]:min-h-[43px]">
            {manager && (
              <>
                <Button variant="ghost" onClick={() => setSettings(true)}>
                  <Settings2 />
                  設定
                </Button>
                <Button variant="ghost" onClick={() => setSummary(true)}>
                  <ClipboardList />
                  彙總
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => setBilling(true)}
                  disabled={
                    !r.locked || !subtotal || !!(billed && !canEditRestaurantExpense(data, billed, memberId))
                  }
                >
                  <FileCheck2 />
                  {billed ? '重新核算' : '核算入帳'}
                </Button>
              </>
            )}
            <Button variant="ghost" onClick={() => setLog(true)}>
              <History />
              紀錄
            </Button>
            {manager && (
              <Button
                variant={r.locked ? 'default' : 'outline'}
                onClick={() => (r.locked ? void changeRound(true) : setLock(true))}
                disabled={pending}
              >
                {r.locked ? <LockKeyholeOpen /> : <LockKeyhole />}
                {r.locked ? '開放加點' : '鎖定點餐'}
              </Button>
            )}
          </div>
        </div>
      </section>
      <div className="flex items-center gap-[13px] bg-[#edf5e9] border border-solid border-t-[#e0ecd9] border-r-[#e0ecd9] border-b-[#e0ecd9] border-l-[#e0ecd9] py-4 px-[19px] rounded-[11px] mb-[25px] max-md:items-start max-md:gap-[11px] max-md:px-[15px] [&_strong]:text-[0.9375rem] [&_strong]:text-[#5b7848] [&_strong]:font-[550] max-md:[&_strong]:leading-loose max-md:[&_strong]:block [&_p]:text-sm [&_p]:text-[#6a7c65] [&_p]:mt-1 max-md:[&_p]:mt-[5px] max-md:[&_p]:leading-[1.9]">
        <span
          className={
            'size-8.5 grid place-items-center bg-[#dfedd8] text-[#7c9c69] rounded-[9px] shrink-0 max-md:mt-0.5 [&_svg]:size-[17px] ' +
            (r.locked ? 'neutral' : '')
          }
        >
          {r.locked ? <LockKeyhole /> : <Utensils />}
        </span>
        <div>
          <strong>
            {r.locked
              ? '點餐已鎖定，休息一下等上菜。'
              : r.round > 1
                ? '想再來一份？第 ' + r.round + ' 輪加點開放中。'
                : '點餐開放中，選一份喜歡的吧。'}
          </strong>
          <p>
            {r.locked
              ? '原單由主揪與餐廳建立者管理，重新開放後可以新增餐點。'
              : r.round > 1
                ? '先前鎖定的原單保持不變，新加點會另外記錄。'
                : '送出後、鎖定前，可以自由調整自己的餐點。'}
          </p>
        </div>
      </div>
      <div className="grid grid-cols-[minmax(0,_1.5fr)_minmax(315px,_1fr)] gap-6 items-start max-md:flex max-[1001px]:grid-cols-1 max-md:gap-[25px] max-md:flex-col md:max-[1201px]:gap-4.5 min-[1001px]:max-[1201px]:grid-cols-[minmax(0,_1.3fr)_minmax(290px,_1fr)] max-md:[&>section]:w-full">
        <section>
          <div className="flex justify-between items-center gap-2.5 flex-wrap mt-0 mb-5 mx-0 max-md:gap-[13px] max-md:mb-[17px]">
            <h2>菜單品項</h2>
            {manager && (
              <div className="flex items-center gap-[5px] max-md:gap-1.5 [&_[data-slot='button']]:text-[0.7rem] [&_[data-slot='button']]:min-h-8.5 [&_[data-slot='button']]:px-[9px] max-md:[&_[data-slot='button']]:text-xs max-md:[&_[data-slot='button']]:min-h-9.5 [&_svg]:size-[13px] [&>[data-slot='button']]:text-sm max-md:[&>[data-slot='button']]:text-xs">
                <Button variant="ghost" onClick={() => setImporting(true)}>
                  <Image />
                  匯入菜單
                </Button>
                <Button variant="outline" onClick={() => setMenuEdit('new')}>
                  <Plus />
                  品項
                </Button>
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-4 max-[375px]:grid-cols-1 max-[1201px]:gap-3">
            {menu.map((item) => (
              <article
                className={
                  'border border-solid border-t-border border-r-border border-b-border border-l-border rounded-[12px] py-4.5 px-[19px] bg-white max-md:rounded-[11px] max-[375px]:px-4.5 min-[375px]:max-[1201px]:py-4 min-[375px]:max-[1201px]:px-3.5 [&_h3]:text-[0.975rem] max-md:[&_h3]:text-[0.95rem] max-md:[&_h3]:leading-[1.7] [&_p]:text-sm [&_p]:text-[#6a7c65] [&_p]:mt-[7px] [&_p]:leading-[1.7] max-md:[&_p]:text-[0.8125rem] max-md:[&_p]:leading-[1.9] [&.unavailable]:opacity-60 ' +
                  (!item.available ? 'unavailable' : '')
                }
                key={item.id}
              >
                <div className="flex items-center justify-between gap-2.5 min-h-[27px] mb-[9px] [&>button]:w-7 [&>button]:min-h-7! [&>button]:p-[5px]! [&>button]:text-[#b1bda0] max-md:[&>button]:w-8 max-md:[&>button]:min-h-8! [&>button>svg]:size-[13px] max-md:[&>button>svg]:size-3.5">
                  <span className="text-xs tracking-[0.05em] text-[#7a8d6a]">{item.category}</span>
                  {manager && (
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`編輯${item.name}品項`}
                      onClick={() => setMenuEdit(item)}
                    >
                      <Pencil />
                    </Button>
                  )}
                </div>
                <h3>{item.name}</h3>
                <p>
                  {item.drink
                    ? '可選糖冰・可填特殊要求'
                    : item.category === '一起分享'
                      ? '好東西，和朋友一起分享'
                      : '個人獨享或指定成員共享'}
                </p>
                <div className="flex items-center justify-between gap-2 mt-[23px] max-md:gap-2.5 max-md:mt-5 max-[375px]:flex-row min-[375px]:max-md:items-start min-[375px]:max-md:flex-col [&>strong]:text-base [&>strong]:font-[550] [&>strong]:text-[#5e7c4e] [&>strong]:whitespace-nowrap max-md:[&>strong]:text-[1.1rem] [&>[data-slot='button']]:min-h-8.5 [&>[data-slot='button']]:text-sm [&>[data-slot='button']]:px-2.5 [&>[data-slot='button']]:text-[#81966a] [&>button_svg]:size-[13px] max-[375px]:[&>button]:w-auto max-md:[&>button]:min-h-10! max-md:[&>button]:text-[0.8125rem]! max-md:[&>button]:gap-[7px] max-[375px]:[&>button]:min-w-[105px] min-[375px]:max-md:[&>button]:w-full max-md:[&>button>svg]:size-[15px]">
                  <strong>{money(item.price)}</strong>
                  <Button
                    variant="outline"
                    aria-label={`點選${item.name}`}
                    onClick={() => setEditing({ item })}
                    disabled={!item.available || r.locked || !r.memberIds.includes(memberId)}
                  >
                    <Plus />
                    {item.available ? '' : '已售完'}
                  </Button>
                </div>
              </article>
            ))}
          </div>
          {!menu.length && (
            <div className="surface bg-card border border-solid border-t-border border-r-border border-b-border border-l-border rounded-[15px] p-[25px] max-md:rounded-[12px] max-md:p-5 md:max-[1201px]:p-5.5">
              <Empty
                icon={Utensils}
                title="先把菜單放進來"
                description="這個階段可手動新增品項，或使用示範資料進行 UI 調整。"
                action={
                  manager && (
                    <Button onClick={() => setMenuEdit('new')}>
                      <Plus />
                      新增餐點
                    </Button>
                  )
                }
              />
            </div>
          )}
        </section>
        <section className="surface bg-card border border-solid border-t-border border-r-border border-b-border border-l-border rounded-[15px] p-[25px] max-md:rounded-[12px] max-md:p-5 md:max-[1201px]:p-5.5 sticky top-5.5 pt-[23px] pb-0 px-[23px] overflow-hidden max-[1001px]:static max-md:pt-5.5 max-md:px-5 max-[1001px]:[&_.empty-state]:col-span-full">
          <div className="flex items-center justify-between gap-2.5 [&>div]:flex [&>div]:gap-[9px] [&>div]:items-center [&_svg]:size-4.5 [&_svg]:text-[#839c6e] [&_h2]:text-base max-md:[&_h2]:text-[1.1rem] [&>span]:text-[0.7rem] [&>span]:text-[#9eac8c] [&>span]:bg-[#f2f6ec] [&>span]:rounded-[5px] [&>span]:py-1 [&>span]:px-[7px] max-md:[&>span]:text-xs">
            <div>
              <ShoppingBag />
              <h2>點餐紀錄</h2>
            </div>
            <span>{mine.filter((o) => !o.cancelled).length} 項</span>
          </div>
          <div className="filter-tabs inline-flex bg-[#edf2ed] rounded-[9px] p-1 gap-1 items-center mb-5.5 [&>button]:py-[9px] [&>button]:px-4.5 [&>button]:rounded-[7px] [&>button]:text-[#90a08d] [&>button]:text-[0.8125rem] [&>button]:whitespace-nowrap max-md:[&>button]:px-4 max-md:[&>button]:text-sm max-md:[&>button]:min-h-10.5 [&>button.active]:bg-white [&>button.active]:text-[#50734f] [&>button.active]:shadow-[0_1px_3px_#253b2520] [&>button>span]:text-[0.65rem] [&>button>span]:opacity-75 [&>button>span]:ml-[7px] max-md:[&>button>span]:text-[0.6875rem] [&.compact]:flex [&.compact]:mt-[17px] [&.compact]:mb-5 [&.compact]:mx-0 [&.compact>button]:flex-1 [&.compact>button]:py-2 [&.compact>button]:px-2.5 compact">
            <button className={view === 'mine' ? 'active' : ''} onClick={() => setView('mine')}>
              我的點餐
            </button>
            <button className={view === 'all' ? 'active' : ''} onClick={() => setView('all')}>
              大家的點餐
            </button>
          </div>
          <div className="py-[15px] px-[17px] bg-[#f4f8ef] rounded-[10px] flex flex-col gap-[7px] max-md:p-[19px] max-[1001px]:max-w-full [&>span]:text-sm [&>span]:text-[#6b8358] [&>strong]:text-[1.45rem] [&>strong]:text-[#5c7f43] [&>strong]:tracking-[-0.03em] max-md:[&>strong]:text-[1.6rem] [&>small]:text-[0.8125rem] [&>small]:text-[#6f835f] [&>small]:leading-[1.7] max-md:[&>small]:text-xs max-md:[&>small]:leading-[1.8]">
            <span>我的已送出預估分攤</span>
            <strong>{money(myEstimated)}</strong>
            <small>含共享與服務費，核算後正式入帳</small>
          </div>
          <div className="max-md:block max-[1001px]:grid-cols-[1fr_1fr] max-[1001px]:gap-[0_20px] md:max-[1001px]:grid">
            {shown.length ? (
              shown.map(row)
            ) : (
              <Empty icon={ShoppingBag} title="還沒有餐點" description="從左側選一份喜歡的，先加入草稿。" />
            )}
          </div>
          <div className="my-0 mx-[-23px] py-[19px] px-[23px] bg-[#fbfcf8] border-t border-solid border-t-[#edf1e5] max-md:mx-[-20px] max-md:py-[21px] max-md:px-5 [&>div]:flex [&>div]:justify-between [&>div]:text-sm [&>div]:text-[#6b8358] [&>div]:mb-[13px] [&>button]:w-full [&>button]:min-h-[43px] max-md:[&>button]:min-h-12 max-md:[&>button]:text-base [&>p]:text-[0.6875rem] [&>p]:text-[#a4b08c] [&>p]:mt-2.5 max-md:[&>p]:text-[0.8rem] max-md:[&>p]:leading-[1.8]">
            <div>
              <span>我的待送出草稿</span>
              <strong>{drafts.length} 項</strong>
            </div>
            <Button onClick={() => void sendOrders()} disabled={pending || !drafts.length || r.locked}>
              <Check />
              送出本輪點餐
            </Button>
            {r.locked && drafts.length > 0 && <p>草稿未列入彙總，重新開放後可再送出。</p>}
          </div>
        </section>
      </div>
      {editing && (
        <OrderForm
          restaurant={r}
          item={editing.item}
          existing={editing.order}
          onClose={() => setEditing(null)}
        />
      )}
      {settings && <RestaurantForm existing={r} onClose={() => setSettings(false)} />}
      {menuEdit && (
        <MenuForm
          restaurant={r}
          item={menuEdit === 'new' ? undefined : menuEdit}
          onClose={() => setMenuEdit(null)}
        />
      )}
      {billing && <BillingForm restaurant={r} onClose={() => setBilling(false)} />}
      <Modal
        open={menuView}
        onOpenChange={setMenuView}
        title={r.name + '・原始菜單'}
        description="保留原始菜單供大家對照；照片不會自動生成餐點。"
      >
        {(r.menuPhotos || []).map((photo, index) => (
          <figure key={index}>
            <figcaption>{photo.name}</figcaption>
            <img
              className="w-full h-auto border border-solid border-t-border border-r-border border-b-border border-l-border rounded-[10px]"
              src={photo.url}
              alt={`${r.name}原始菜單第 ${index + 1} 張`}
            />
            <a href={photo.url} target="_blank" rel="noopener noreferrer">
              開啟原圖
            </a>
          </figure>
        ))}
        {r.menuUrl ? (
          <img
            className="w-full h-auto border border-solid border-t-border border-r-border border-b-border border-l-border rounded-[10px]"
            src={r.menuUrl}
            alt={r.name + '示範原始菜單'}
          />
        ) : (
          !r.menuPhotos?.length && (
            <Empty icon={Image} title="還沒有菜單照片" description="建立者可以匯入原始菜單，讓大家對照。" />
          )
        )}
      </Modal>
      <Modal
        open={importing}
        onOpenChange={setImporting}
        title="匯入菜單"
        description="前端預覽階段，先保留照片檢視與手動編輯流程。"
      >
        <Info tone="neutral">
          <Image className="size-5 shrink-0" />
          <span>
            可選擇多張菜單照片，保存在此瀏覽器。OCR
            尚未串接，請手動新增並核對品項與價格。為避免超出本機儲存容量，每張上限 500 KB、每間最多 4 張。
          </span>
        </Info>
        <div className="flex flex-col gap-2 min-w-0 [&>label]:text-sm [&>label]:font-[550] [&>label]:text-[#526b59] [&>label]:leading-normal max-md:[&>label]:text-base [&>label>span]:text-xs [&>label>span]:text-[#a1ada4] [&>label>span]:font-normal [&>label>span]:ml-1 max-md:[&>label>span]:text-[0.8125rem]">
          <label htmlFor="menu-photos">上傳原始菜單照片</label>
          <Input
            id="menu-photos"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            onChange={async (e) => {
              const files = Array.from(e.target.files || [])
              if (!files.length) return
              if (
                files.length + (r.menuPhotos?.length || 0) > 4 ||
                files.some(
                  (f) => !['image/jpeg', 'image/png', 'image/webp'].includes(f.type) || f.size > 500 * 1024,
                )
              ) {
                toast.error('請選擇 JPG、PNG 或 WebP，每張上限 500 KB、每間最多 4 張。')
                e.target.value = ''
                return
              }
              try {
                const photos = await Promise.all(
                  files.map(
                    (file) =>
                      new Promise<{ name: string; url: string }>((resolve, reject) => {
                        const reader = new FileReader()
                        reader.onload = () => resolve({ name: file.name, url: String(reader.result) })
                        reader.onerror = () => reject(new Error('照片讀取失敗'))
                        reader.readAsDataURL(file)
                      }),
                  ),
                )
                await update((current) => {
                  const latest = current.restaurants.find((x) => x.id === r.id)!
                  if (!canManage(current, latest, memberId)) throw new Error('沒有菜單管理權限')
                  if ((latest.menuPhotos?.length || 0) + photos.length > 4)
                    throw new Error('每間最多 4 張照片')
                  return {
                    ...current,
                    restaurants: current.restaurants.map((x) =>
                      x.id === r.id ? { ...x, menuPhotos: [...(x.menuPhotos || []), ...photos] } : x,
                    ),
                  }
                }, '已儲存菜單照片；請接著新增品項')
                setImporting(false)
                setMenuView(true)
              } catch {
                toast.error('無法儲存照片，請縮小圖片後再試。')
              }
            }}
          />
        </div>
        <div className="flex justify-end items-center gap-3 mt-1 mb-[-24px] mx-[-27px] py-5 px-[27px] bg-[#fcfdfb] border-t border-solid border-t-border sticky bottom-[-24px] z-1 max-md:mt-[3px] max-md:mb-[calc(-25px_-_env(safe-area-inset-bottom))] max-[375px]:mx-[-18px] max-md:pt-[17px] max-md:pb-[calc(17px+env(safe-area-inset-bottom))] max-[375px]:px-4.5 max-md:bg-white max-md:bottom-[calc(-25px_-_env(safe-area-inset-bottom))] min-[375px]:max-md:mx-[-22px] min-[375px]:max-md:px-5.5 [&>[data-slot='button']]:min-h-11 max-md:[&>button]:min-h-12 max-md:[&>button]:text-base max-md:[&>button]:px-5">
          <Button
            onClick={() => {
              setImporting(false)
              setMenuEdit('new')
            }}
          >
            手動新增品項
          </Button>
        </div>
      </Modal>
      <Modal
        open={lock}
        onOpenChange={setLock}
        title={`鎖定第 ${r.round} 輪點餐？`}
        description="鎖定已送出的餐點，並暫停新增。"
      >
        <div className="flex flex-col gap-5.5 max-md:gap-[23px]">
          <Info>未送出的草稿不會列入彙總。重新開放時會進入下一輪，原單不會解鎖。</Info>
          <div className="flex justify-end items-center gap-3 mt-1 mb-[-24px] mx-[-27px] py-5 px-[27px] bg-[#fcfdfb] border-t border-solid border-t-border sticky bottom-[-24px] z-1 max-md:mt-[3px] max-md:mb-[calc(-25px_-_env(safe-area-inset-bottom))] max-[375px]:mx-[-18px] max-md:pt-[17px] max-md:pb-[calc(17px+env(safe-area-inset-bottom))] max-[375px]:px-4.5 max-md:bg-white max-md:bottom-[calc(-25px_-_env(safe-area-inset-bottom))] min-[375px]:max-md:mx-[-22px] min-[375px]:max-md:px-5.5 [&>[data-slot='button']]:min-h-11 max-md:[&>button]:min-h-12 max-md:[&>button]:text-base max-md:[&>button]:px-5">
            <Button variant="outline" onClick={() => setLock(false)}>
              先不要
            </Button>
            <Button onClick={() => void changeRound(false)} disabled={pending}>
              <LockKeyhole />
              確認鎖定
            </Button>
          </div>
        </div>
      </Modal>
      <Modal
        open={!!cancelling}
        onOpenChange={(open) => !open && setCancelling(null)}
        title={cancelling?.submitted ? '取消這份餐點？' : '刪除這份草稿？'}
        description={cancelling?.name}
      >
        <div className="flex flex-col gap-5.5 max-md:gap-[23px]">
          {cancelling?.submitted && (
            <>
              <Info tone="neutral">取消後不列入有效訂餐金額，原紀錄與異動原因仍會保留。</Info>
              <div className="flex flex-col gap-2 min-w-0 [&>label]:text-sm [&>label]:font-[550] [&>label]:text-[#526b59] [&>label]:leading-normal max-md:[&>label]:text-base [&>label>span]:text-xs [&>label>span]:text-[#a1ada4] [&>label>span]:font-normal [&>label>span]:ml-1 max-md:[&>label>span]:text-[0.8125rem]">
                <label htmlFor="cancel-reason">
                  取消原因{cancelling.frozen || cancelling.ownerId !== memberId ? '・必填' : '・選填'}
                </label>
                <Textarea
                  id="cancel-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="例如：店家售完、餐點未到"
                />
              </div>
            </>
          )}
          <div className="flex justify-end items-center gap-3 mt-1 mb-[-24px] mx-[-27px] py-5 px-[27px] bg-[#fcfdfb] border-t border-solid border-t-border sticky bottom-[-24px] z-1 max-md:mt-[3px] max-md:mb-[calc(-25px_-_env(safe-area-inset-bottom))] max-[375px]:mx-[-18px] max-md:pt-[17px] max-md:pb-[calc(17px+env(safe-area-inset-bottom))] max-[375px]:px-4.5 max-md:bg-white max-md:bottom-[calc(-25px_-_env(safe-area-inset-bottom))] min-[375px]:max-md:mx-[-22px] min-[375px]:max-md:px-5.5 [&>[data-slot='button']]:min-h-11 max-md:[&>button]:min-h-12 max-md:[&>button]:text-base max-md:[&>button]:px-5">
            <Button variant="outline" onClick={() => setCancelling(null)}>
              保留餐點
            </Button>
            <Button variant="destructive" onClick={() => void cancel()} disabled={pending}>
              確認{cancelling?.submitted ? '取消' : '刪除'}
            </Button>
          </div>
        </div>
      </Modal>
      <Modal
        open={summary}
        onOpenChange={setSummary}
        title="店家訂餐彙總"
        description="只列入有效、已送出的餐點，草稿與取消餐點不計。"
        wide
      >
        <div className="flex flex-col gap-5.5 max-md:gap-[23px]">
          {orders
            .filter((o) => o.submitted && !o.cancelled)
            .map((o) => (
              <div
                className="flex justify-between gap-3.5 py-3 px-0 border-b border-solid border-b-border [&_h3]:mt-[9px] [&_h3]:mb-[5px] [&_h3]:mx-0 [&_h3]:text-[0.95rem] [&_p]:text-xs [&_p]:text-[#94a183] max-md:[&_p]:text-sm max-md:[&_p]:leading-[1.8] [&>strong]:whitespace-nowrap [&>strong]:text-[0.9rem]"
                key={o.id}
              >
                <div>
                  <Status>第 {o.round} 輪</Status>
                  <h3>
                    {o.name} × {o.quantity}
                  </h3>
                  <p>
                    {data.members.find((m) => m.id === o.ownerId)?.name} · {o.sugar && `${o.sugar}/${o.ice}`}{' '}
                    {o.note}
                  </p>
                </div>
                <strong>{money(orderTotal(o))}</strong>
              </div>
            ))}
          <div className="flex items-center justify-between gap-[15px] rounded-[11px] bg-[#eef6ef] py-4.5 px-5 max-md:px-[17px] [&>span]:text-sm [&>span]:text-[#688b71] [&>span_small]:block [&>span_small]:text-[0.7rem] [&>span_small]:text-[#91a68d] [&>span_small]:mt-[5px] [&>strong]:text-[1.4rem] [&>strong]:text-[#3e7551] [&>strong]:whitespace-nowrap [&>strong]:tracking-[-0.035em] max-md:[&>strong]:text-[1.3rem]">
            <span>餐點小計</span>
            <strong>{money(subtotal)}</strong>
          </div>
          <Button
            variant="outline"
            onClick={() => {
              const text = orders
                .filter((o) => o.submitted && !o.cancelled)
                .map((o) => `第${o.round}輪 ${orderDescription(o)}`)
                .join('\n')
              void navigator.clipboard
                .writeText(text)
                .then(() => toast.success('已複製訂餐彙總'))
                .catch(() => toast.error('無法自動複製，請手動選取內容。'))
            }}
          >
            複製訂餐彙總
          </Button>
        </div>
      </Modal>
      <Modal
        open={log}
        onOpenChange={setLog}
        title="每一次修改，都有跡可循。"
        description="餐廳設定、點餐、鎖定與取消的異動紀錄。"
        wide
      >
        <div className="flex flex-col gap-[25px] [&>article]:relative [&>article]:ml-[7px] [&>article]:pl-[23px] [&>article]:border-l [&>article]:border-solid [&>article]:border-l-[#dfe8d5] [&>article>p]:text-xs [&>article>p]:text-[#98a782] [&>article>p]:mt-[7px] max-md:[&>article>p]:text-sm">
          {data.audit
            .filter((a) => a.restaurantId === r.id)
            .map((a) => (
              <article key={a.id}>
                <span className="absolute size-[9px] left-[-5px] top-1 bg-[#9fba88] border-2 border-solid border-t-white border-r-white border-b-white border-l-white rounded-full" />
                <div className="flex justify-between gap-2.5 flex-wrap [&_strong]:text-sm max-md:[&_strong]:text-base [&>span]:text-[0.65rem] [&>span]:text-[#a2af90] max-md:[&>span]:text-xs">
                  <strong>{a.action}</strong>
                  <span>
                    {new Date(a.time).toLocaleString('zh-TW', {
                      timeZone: 'Asia/Taipei',
                      month: '2-digit',
                      day: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <p>
                  {data.members.find((m) => m.id === a.actorId)?.name} · {a.reason}
                </p>
                <div className="grid grid-cols-[48px_1fr] gap-2.5 mt-[13px] p-[13px] bg-[#f6f9f1] rounded-[8px] text-xs text-[#8da076] wrap-anywhere max-md:grid-cols-[52px_1fr] max-md:text-[0.8125rem] max-md:leading-[1.8] [&>span]:text-[#aab895] [&>p]:leading-[1.6]">
                  <span>修改前</span>
                  <p>{a.before}</p>
                  <span>修改後</span>
                  <p>{a.after}</p>
                </div>
              </article>
            ))}
          {!data.audit.some((a) => a.restaurantId === r.id) && (
            <Empty
              icon={History}
              title="還沒有異動紀錄"
              description="送出、鎖定或修正點餐後，紀錄會出現在這裡。"
            />
          )}
        </div>
      </Modal>
    </>
  )
}
function MenuForm({
  restaurant: r,
  item,
  onClose,
}: {
  restaurant: Restaurant
  item?: MenuItem
  onClose: () => void
}) {
  const { memberId, update } = useApp()
  const [name, setName] = useState(item?.name || ''),
    [price, setPrice] = useState(item ? String(item.price / 100) : ''),
    [category, setCategory] = useState(item?.category || '主食'),
    [available, setAvailable] = useState(item?.available ?? true),
    [reason, setReason] = useState(''),
    [error, setError] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    try {
      const amount = toCents(price)
      if (!name.trim() || (item && !reason.trim())) throw new Error('請填寫品項名稱與修改原因。')
      await update((current) => {
        if (!canManage(current, r, memberId)) throw new Error('沒有菜單管理權限')
        const next: MenuItem = {
          id: item?.id || crypto.randomUUID(),
          restaurantId: r.id,
          name: name.trim(),
          price: amount,
          category,
          drink: category === '飲料',
          available,
        }
        return {
          ...current,
          menu: item ? current.menu.map((i) => (i.id === item.id ? next : i)) : [...current.menu, next],
          audit: [
            auditEntry(
              r.id,
              memberId,
              item ? '編輯菜單品項' : '新增菜單品項',
              item ? `${item.name}・${money(item.price)}` : '尚未建立',
              `${name}・${money(amount)}・${available ? '供應中' : '售完'}`,
              reason || '建立菜單',
            ),
            ...current.audit,
          ],
        }
      }, '已更新菜單，既有點餐保留原單價')
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : '無法儲存')
    }
  }
  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title={item ? '編輯菜單品項' : '新增菜單品項'}
      description="品項更新只影響後續點餐，既有訂單會保留原單價。"
    >
      <form className="flex flex-col gap-5.5 max-md:gap-[23px]" onSubmit={submit}>
        <div className="flex flex-col gap-2 min-w-0 [&>label]:text-sm [&>label]:font-[550] [&>label]:text-[#526b59] [&>label]:leading-normal max-md:[&>label]:text-base [&>label>span]:text-xs [&>label>span]:text-[#a1ada4] [&>label>span]:font-normal [&>label>span]:ml-1 max-md:[&>label>span]:text-[0.8125rem]">
          <label htmlFor="item-name">品項名稱</label>
          <Input
            id="item-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={80}
          />
        </div>
        <div className="grid grid-cols-2 gap-[17px] max-md:grid-cols-1 max-md:gap-[23px]">
          <div className="flex flex-col gap-2 min-w-0 [&>label]:text-sm [&>label]:font-[550] [&>label]:text-[#526b59] [&>label]:leading-normal max-md:[&>label]:text-base [&>label>span]:text-xs [&>label>span]:text-[#a1ada4] [&>label>span]:font-normal [&>label>span]:ml-1 max-md:[&>label>span]:text-[0.8125rem]">
            <label htmlFor="item-price">單價</label>
            <Input
              id="item-price"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              inputMode="decimal"
              required
            />
          </div>
          <Choice
            label="分類"
            value={category}
            onChange={setCategory}
            options={['主食', '一起分享', '飲料', '其他'].map((value) => ({ value, label: value }))}
          />
        </div>
        <label className="flex items-center gap-3 min-h-11 text-sm text-[#6d846b]">
          <Checkbox checked={available} onCheckedChange={(checked) => setAvailable(!!checked)} />
          目前可以點餐
        </label>
        {item && (
          <div className="flex flex-col gap-2 min-w-0 [&>label]:text-sm [&>label]:font-[550] [&>label]:text-[#526b59] [&>label]:leading-normal max-md:[&>label]:text-base [&>label>span]:text-xs [&>label>span]:text-[#a1ada4] [&>label>span]:font-normal [&>label>span]:ml-1 max-md:[&>label>span]:text-[0.8125rem]">
            <label htmlFor="menu-reason">修改原因</label>
            <Textarea id="menu-reason" value={reason} onChange={(e) => setReason(e.target.value)} required />
          </div>
        )}
        {error && (
          <p className="text-sm leading-[1.7] text-destructive" role="alert">
            {error}
          </p>
        )}
        <div className="flex justify-end items-center gap-3 mt-1 mb-[-24px] mx-[-27px] py-5 px-[27px] bg-[#fcfdfb] border-t border-solid border-t-border sticky bottom-[-24px] z-1 max-md:mt-[3px] max-md:mb-[calc(-25px_-_env(safe-area-inset-bottom))] max-[375px]:mx-[-18px] max-md:pt-[17px] max-md:pb-[calc(17px+env(safe-area-inset-bottom))] max-[375px]:px-4.5 max-md:bg-white max-md:bottom-[calc(-25px_-_env(safe-area-inset-bottom))] min-[375px]:max-md:mx-[-22px] min-[375px]:max-md:px-5.5 [&>[data-slot='button']]:min-h-11 max-md:[&>button]:min-h-12 max-md:[&>button]:text-base max-md:[&>button]:px-5">
          <Button type="button" variant="outline" onClick={onClose}>
            取消
          </Button>
          <SubmitButton>儲存品項</SubmitButton>
        </div>
      </form>
    </Modal>
  )
}
function buildShares(data: Data, r: Restaurant, total: number) {
  const base: Record<string, number> = {}
  for (const order of data.orders.filter((o) => o.restaurantId === r.id && o.submitted && !o.cancelled))
    for (const a of split(orderTotal(order), order.participantIds))
      base[a.memberId] = (base[a.memberId] || 0) + a.amount
  const ids = Object.keys(base).filter((id) => base[id] > 0)
  return split(
    total,
    ids,
    ids.map((id) => base[id]),
  )
}
function BillingForm({ restaurant: r, onClose }: { restaurant: Restaurant; onClose: () => void }) {
  const { data, activityId, memberId, update } = useApp(),
    existing = data.expenses.find((e) => e.restaurantId === r.id)
  const subtotal = restaurantTotal(data, r.id),
    estimated = subtotal + Math.round((subtotal * r.serviceRate) / 100)
  const [amount, setAmount] = useState(String((existing?.total ?? estimated) / 100)),
    [payer, setPayer] = useState(existing?.payers[0]?.memberId || r.payerId || ''),
    [note, setNote] = useState(existing?.note || ''),
    [reason, setReason] = useState(''),
    [extraPayers, setExtraPayers] = useState(
      (existing?.payers.slice(1) || []).map((p) => ({
        memberId: p.memberId,
        amount: String(p.amount / 100),
      })),
    ),
    [manualShares, setManualShares] = useState(false),
    [shareAmounts, setShareAmounts] = useState<Record<string, string>>({}),
    [error, setError] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    try {
      const total = toCents(amount)
      const others = extraPayers.map((p) => ({ memberId: p.memberId, amount: toCents(p.amount) }))
      const primaryAmount = total - others.reduce((sum, p) => sum + p.amount, 0)
      if (primaryAmount < 0) throw new Error('代付合計不可超過實付總額。')
      if (!payer) throw new Error('請選擇實際代付者。')
      if (!total) throw new Error('請填寫有效的實付金額。')
      if (existing && !reason.trim()) throw new Error('請填寫異動原因。')
      await update((current) => {
        const restaurant = current.restaurants.find((x) => x.id === r.id)!
        if (!canManage(current, restaurant, memberId) || !restaurant.locked)
          throw new Error('請先鎖定點餐，並確認管理權限。')
        const record: Expense = {
          id: existing?.id || crypto.randomUUID(),
          restaurantId: r.id,
          activityId,
          name: r.name + '・' + r.title,
          category: '餐飲',
          date: r.date,
          base: total,
          service: 0,
          total,
          payers: [{ memberId: payer, amount: primaryAmount }, ...others],
          shares: manualShares
            ? r.memberIds.map((memberId) => ({ memberId, amount: toCents(shareAmounts[memberId] || '0') }))
            : buildShares(current, r, total),
          creatorId: existing?.creatorId || memberId,
          note: note || `依餐點與共享名單分攤，含服務費 ${r.serviceRate}%。`,
        }
        validateExpense(record)
        const next = existing
          ? editRestaurantExpense(current, existing.id, memberId, record, reason)
          : {
              ...current,
              expenses: [record, ...current.expenses],
              audit: [
                auditEntry(
                  r.id,
                  memberId,
                  '確認實付帳單',
                  '點餐預估 ' + money(estimated),
                  '正式入帳 ' + money(total),
                  note || '核對店家帳單',
                ),
                ...current.audit,
              ],
            }
        return {
          ...next,
          restaurants: next.restaurants.map((x) => (x.id === r.id ? { ...x, payerId: payer } : x)),
        }
      }, '帳單已納入分帳，已確認還款會保留')
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : '無法核算')
    }
  }
  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title="核對餐廳帳單"
      description="以實際帳單為準，確認後才納入活動結算。"
    >
      <form className="flex flex-col gap-5.5 max-md:gap-[23px]" onSubmit={submit}>
        <div className="flex flex-col gap-3 [&>div]:flex [&>div]:items-center [&>div]:justify-between [&>div]:gap-[15px] [&>div]:text-sm [&>div>span]:text-[#8c9d8e] [&>div>strong]:font-medium">
          <div>
            <span>餐點小計</span>
            <strong>{money(subtotal)}</strong>
          </div>
          <div>
            <span>預估服務費</span>
            <strong>{money(estimated - subtotal)}</strong>
          </div>
          <div>
            <span>預估總額</span>
            <strong>{money(estimated)}</strong>
          </div>
        </div>
        <div className="flex flex-col gap-2 min-w-0 [&>label]:text-sm [&>label]:font-[550] [&>label]:text-[#526b59] [&>label]:leading-normal max-md:[&>label]:text-base [&>label>span]:text-xs [&>label>span]:text-[#a1ada4] [&>label>span]:font-normal [&>label>span]:ml-1 max-md:[&>label>span]:text-[0.8125rem]">
          <label htmlFor="bill-total">實際付款總額（含服務費／折扣）</label>
          <Input
            id="bill-total"
            value={amount}
            inputMode="decimal"
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>
        <Choice
          label="實際代付者"
          value={payer}
          onChange={setPayer}
          options={data.activities
            .find((a) => a.id === activityId)!
            .memberIds.map((value) => ({ value, label: data.members.find((m) => m.id === value)!.name }))}
        />
        {extraPayers.map((p, index) => (
          <div className="flex flex-col gap-5.5 max-md:gap-[23px]" key={index}>
            <Choice
              label={`其他代付者 ${index + 1}`}
              value={p.memberId}
              onChange={(value) =>
                setExtraPayers(extraPayers.map((x, i) => (i === index ? { ...x, memberId: value } : x)))
              }
              options={data.activities
                .find((a) => a.id === activityId)!
                .memberIds.map((value) => ({ value, label: data.members.find((m) => m.id === value)!.name }))}
            />
            <label htmlFor={`bill-payer-${index}`}>代付金額</label>
            <Input
              id={`bill-payer-${index}`}
              inputMode="decimal"
              value={p.amount}
              onChange={(e) =>
                setExtraPayers(
                  extraPayers.map((x, i) => (i === index ? { ...x, amount: e.target.value } : x)),
                )
              }
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => setExtraPayers(extraPayers.filter((_, i) => i !== index))}
            >
              移除此代付者
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          onClick={() => setExtraPayers([...extraPayers, { memberId: '', amount: '' }])}
        >
          新增共同代付者
        </Button>
        <p className="text-muted-foreground text-sm leading-[1.7]">
          主要代付者支付扣除其他代付後的餘額；代付者不可重複。
        </p>
        <Choice
          label="核算分攤方式"
          value={manualShares ? 'custom' : 'orders'}
          onChange={(value) => {
            setManualShares(value === 'custom')
            if (value === 'custom') {
              try {
                setShareAmounts(
                  Object.fromEntries(
                    (existing?.shares || buildShares(data, r, toCents(amount))).map((p) => [
                      p.memberId,
                      String(p.amount / 100),
                    ]),
                  ),
                )
              } catch {
                setShareAmounts({})
              }
            }
          }}
          options={[
            { value: 'orders', label: '依餐點與共享名單比例' },
            { value: 'custom', label: '自訂各人分攤金額' },
          ]}
        />
        {manualShares &&
          r.memberIds.map((id) => (
            <div
              className="flex flex-col gap-2 min-w-0 [&>label]:text-sm [&>label]:font-[550] [&>label]:text-[#526b59] [&>label]:leading-normal max-md:[&>label]:text-base [&>label>span]:text-xs [&>label>span]:text-[#a1ada4] [&>label>span]:font-normal [&>label>span]:ml-1 max-md:[&>label>span]:text-[0.8125rem]"
              key={id}
            >
              <label htmlFor={`bill-share-${id}`}>
                {data.members.find((m) => m.id === id)?.name} 分攤金額
              </label>
              <Input
                id={`bill-share-${id}`}
                inputMode="decimal"
                value={shareAmounts[id] || '0'}
                onChange={(e) => setShareAmounts({ ...shareAmounts, [id]: e.target.value })}
              />
            </div>
          ))}
        <Info>實付差額預設按餐點比例分配，也可自訂各人金額；分攤合計必須等於實付總額。已有還款會保留。</Info>
        <div className="flex flex-col gap-2 min-w-0 [&>label]:text-sm [&>label]:font-[550] [&>label]:text-[#526b59] [&>label]:leading-normal max-md:[&>label]:text-base [&>label>span]:text-xs [&>label>span]:text-[#a1ada4] [&>label>span]:font-normal [&>label>span]:ml-1 max-md:[&>label>span]:text-[0.8125rem]">
          <label htmlFor="bill-note">核算備註・選填</label>
          <Textarea
            id="bill-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="例如：店家折扣、餐點取消、帳單調整"
          />
        </div>
        {existing && (
          <div className="flex flex-col gap-2">
            <label htmlFor="bill-change-reason">異動原因（必填）</label>
            <Textarea
              id="bill-change-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
              maxLength={1000}
            />
          </div>
        )}
        {error && (
          <p role="alert" className="text-sm leading-[1.7] text-destructive">
            {error}
          </p>
        )}
        <div className="flex justify-end items-center gap-3 mt-1 mb-[-24px] mx-[-27px] py-5 px-[27px] bg-[#fcfdfb] border-t border-solid border-t-border sticky bottom-[-24px] z-1 max-md:mt-[3px] max-md:mb-[calc(-25px_-_env(safe-area-inset-bottom))] max-[375px]:mx-[-18px] max-md:pt-[17px] max-md:pb-[calc(17px+env(safe-area-inset-bottom))] max-[375px]:px-4.5 max-md:bg-white max-md:bottom-[calc(-25px_-_env(safe-area-inset-bottom))] min-[375px]:max-md:mx-[-22px] min-[375px]:max-md:px-5.5 [&>[data-slot='button']]:min-h-11 max-md:[&>button]:min-h-12 max-md:[&>button]:text-base max-md:[&>button]:px-5">
          <Button type="button" variant="outline" onClick={onClose}>
            取消
          </Button>
          <SubmitButton>{existing ? '更新正式帳單' : '確認並納入結算'}</SubmitButton>
        </div>
      </form>
    </Modal>
  )
}
