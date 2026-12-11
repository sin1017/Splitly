import { useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from '@tanstack/react-router'
import {
  LayoutDashboard,
  Utensils,
  ReceiptText,
  ArrowRightLeft,
  Users,
  Layers2,
  Sprout,
  Plus,
  ChevronDown,
  MapPin,
  RotateCcw,
  Copy,
  Link2,
  Settings2,
  Check,
  FlaskConical,
  Menu,
} from 'lucide-react'
import { toast } from 'sonner'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Avatar, Choice, Empty, Info, Modal } from './shared'
import { MOCK_ENABLED } from '@/mocks/repository'
import { useApp } from '@/lib/use-app'
import { CollectionSettings } from '@/features/settlement'
import { ActivityForm } from '@/features/forms'

const nav = [
  { to: '/overview', label: '活動總覽', short: '總覽', icon: LayoutDashboard },
  { to: '/orders', label: '一起點餐', short: '點餐', icon: Utensils },
  { to: '/expenses', label: '費用明細', short: '費用', icon: ReceiptText },
  { to: '/settlement', label: '結算收款', short: '結算', icon: ArrowRightLeft },
  { to: '/members', label: '參與成員', short: '成員', icon: Users },
] as const
export function AppShell() {
  const { data, memberId, setMemberId, activityId, setActivityId, reset } = useApp(),
    location = useLocation(),
    navigate = useNavigate()
  const [collection, setCollection] = useState(false),
    [invite, setInvite] = useState(false),
    [resetOpen, setResetOpen] = useState(false),
    [create, setCreate] = useState(false),
    [activitySwitch, setActivitySwitch] = useState(false)
  const activity = data.activities.find((a) => a.id === activityId) || data.activities[0],
    member = data.members.find((m) => m.id === memberId)!
  const pending = data.payments.filter(
    (p) => p.activityId === activityId && p.toId === memberId && p.status === 'reported',
  ).length
  const allowed = !!activity?.memberIds.includes(memberId) || location.pathname === '/activities'
  const [inviteScope, setInviteScope] = useState('activity')
  const [joinPreview, setJoinPreview] = useState(false)
  const [nickname, setNickname] = useState('')
  const inviteLink = `${window.location.origin}/overview?demo-invite=${activity?.id || ''}&scope=${encodeURIComponent(inviteScope)}`
  if (!activity)
    return (
      <main
        className="max-w-367.5 my-0 mx-auto pt-7 pb-[25px] px-10 max-md:pt-[25px] max-md:pb-[calc(98px+env(safe-area-inset-bottom))] max-[375px]:px-[15px] min-[375px]:max-md:px-5 md:max-[1001px]:px-[23px] min-[1001px]:max-[1201px]:px-[27px] min-[1600px]:pt-9.5"
        id="main-content"
      >
        <section className="surface bg-card border border-solid border-t-border border-r-border border-b-border border-l-border rounded-[15px] p-[25px] max-md:rounded-[12px] max-md:p-5 md:max-[1201px]:p-5.5">
          <h1>尚未建立活動</h1>
          <p className="my-3">建立旅行或聚餐，開始記錄你的支出</p>
          <Button onClick={() => setCreate(true)}>建立第一個活動</Button>
        </section>
        {create && (
          <ActivityForm
            onClose={() => setCreate(false)}
            onCreated={() => void navigate({ to: '/overview' })}
          />
        )}
      </main>
    )
  return (
    <div className="min-h-dvh [&_.amount-pay]:text-amount-pay [&_.amount-receive]:text-amount-receive [&_.amount-neutral]:text-amount-neutral">
      <a
        className="fixed top-2 left-62.5 z-1000 -translate-y-[200%] bg-primary text-white py-3 px-5 rounded-[8px] max-md:left-[15px] [&:focus]:translate-y-0"
        href="#main-content"
      >
        跳到主要內容
      </a>
      <aside className="fixed top-0 bottom-0 left-0 w-57.5 bg-white border-r border-solid border-r-border pt-[35px] pb-4.5 px-5 flex flex-col z-20 max-[1001px]:w-47.5 max-[1001px]:px-3 max-md:hidden min-[1001px]:max-[1201px]:w-[205px] min-[1001px]:max-[1201px]:px-[15px]">
        <Link
          to="/overview"
          className="flex items-center gap-2.5 py-0 px-3 text-[1.9rem] font-bold tracking-[-0.075em] text-[#225744] max-[1001px]:text-[1.7rem]"
        >
          <span className="brand-mark inline-grid place-items-center size-[37px] bg-primary rounded-[12px] text-white -rotate-5 max-[1001px]:size-8 [&_svg]:size-[23px] [&_svg]:rotate-5">
            <Layers2 />
          </span>
          <span>
            splitly<span className="text-[#73aa83]">.</span>
          </span>
        </Link>
        <p className="pl-[61px] text-[0.7rem] text-[#97a99c] mt-[3px] mb-8.5 mx-0 tracking-[0.08em] max-[1001px]:pl-14">
          好朋友，好好分。
        </p>
        <Link
          to="/activities"
          className={
            'flex items-center gap-[11px] text-[#7b8b7f] py-[13px] px-[15px] text-sm rounded-[9px] [&>span]:ml-auto [&>span]:bg-[#f0f5f1] [&>span]:rounded-[5px] [&>span]:py-px [&>span]:px-1.5 [&>span]:text-[0.6875rem] [&_svg]:size-[19px] [&.active]:bg-[#eef5f0] [&.active]:text-primary ' +
            (location.pathname === '/activities' ? 'active' : '')
          }
        >
          <Layers2 />
          我的活動
          <span>{data.activities.filter((a) => a.memberIds.includes(memberId) && !a.closed).length}</span>
        </Link>
        <div className="border-t border-solid border-t-border mt-4 mb-5.5 mx-2" />
        <button
          className="flex items-center gap-2.5 text-left border border-solid border-t-[#e5ece7] border-r-[#e5ece7] border-b-[#e5ece7] border-l-[#e5ece7] bg-[#fbfcfb] rounded-[10px] py-3 px-2.5 w-full [&>span:nth-child(2)]:min-w-0 [&>span:nth-child(2)]:flex-1 [&_strong]:block [&_strong]:text-[0.8rem] [&_strong]:whitespace-nowrap [&_strong]:overflow-hidden [&_strong]:text-ellipsis [&_small]:text-[0.65rem] [&_small]:block [&_small]:mt-1 [&_small]:text-[#91a095] [&>svg]:size-3.5 [&>svg]:text-[#96a79b]"
          onClick={() => setActivitySwitch(true)}
        >
          <span className="text-[#619077] bg-[#edf5ee] w-7.5 h-[35px] rounded-[7px] grid place-items-center shrink-0 [&_svg]:size-4">
            <MapPin />
          </span>
          <span>
            <strong>{activity.name}</strong>
            <small>
              {activity.start.slice(5).replace('-', '/')} — {activity.end.slice(5).replace('-', '/')}
            </small>
          </span>
          <ChevronDown />
        </button>
        <p className="text-[#a1afa5] text-[0.65rem] tracking-[0.08em] mt-[27px] mb-[13px] mx-3.5">
          這次的相聚
        </p>
        <nav
          className="grid gap-[7px] [&>a]:flex [&>a]:items-center [&>a]:gap-3 [&>a]:py-[13px] [&>a]:px-[15px] [&>a]:rounded-[9px] [&>a]:text-[#7b8a80] [&>a]:text-sm [&>a]:font-[450] max-[1001px]:[&>a]:px-3 [&>a>svg]:size-[19px] [&>a:hover]:bg-[#f5f8f5] [&>a.active]:bg-[#e9f3ec] [&>a.active]:text-[#216c4e] [&>a.active]:font-semibold"
          aria-label="主要導覽"
        >
          {nav.map(({ to, label, icon: Icon }) => (
            <Link to={to} key={to} className={location.pathname === to ? 'active' : ''}>
              <Icon />
              <span>{label}</span>
              {to === '/settlement' && pending > 0 && (
                <span className="ml-auto rounded-[6px] bg-[#d8eadd] py-0.5 px-1.5 text-[0.65rem]">
                  {pending}
                </span>
              )}
            </Link>
          ))}
        </nav>
        <Button
          variant="outline"
          className="mt-[25px] mb-4.5 mx-[9px] min-h-10 text-[#6d8877] border-dashed"
          onClick={() => setCreate(true)}
        >
          <Plus />
          建立新活動
        </Button>
        <div className="mt-auto py-0 px-2.5 [&>button]:flex [&>button]:gap-2 [&>button]:items-center [&>button]:text-[0.8125rem] [&>button]:text-[#71846a] [&>button]:my-3 [&>button]:mx-0 [&>a]:flex [&>a]:gap-2 [&>a]:items-center [&>a]:text-[0.8125rem] [&>a]:text-[#71846a] [&>a]:my-3 [&>a]:mx-0 [&>button>svg]:size-[15px]">
          <div className="flex gap-3 items-center bg-[#f5f8f3] rounded-[10px] py-[15px] px-3 mt-2.5 mb-4.5 mx-0 [&>svg]:text-[#90ab7a] [&>svg]:size-6.5 [&_p]:text-[0.72rem] [&_p]:text-[#99a58d] [&_p]:leading-[1.8]">
            <Sprout />
            <p>
              回憶一起收藏，
              <br />
              帳目一起分擔。
            </p>
          </div>
          <button onClick={() => setCollection(true)}>
            <Settings2 />
            我的收款方式
          </button>
          <a href="/wireframe/" target="_blank" rel="noopener">
            原始線框參考
          </a>
          <div className="flex items-center gap-2.5 border-t border-solid border-t-border mt-5.5 pt-4.5 [&_.member-avatar]:size-8.5 [&_.member-avatar]:text-[0.8rem] [&_strong]:block [&_strong]:text-[0.8rem] [&_span:not(.member-avatar)]:block [&_span:not(.member-avatar)]:text-[0.65rem] [&_span:not(.member-avatar)]:text-[#9aa89e] [&_span:not(.member-avatar)]:mt-[3px] [&>svg]:ml-auto [&>svg]:text-[#8eab96] [&>svg]:size-[15px]">
            <Avatar member={member} />
            <div>
              <strong>{member.name}</strong>
              <span>{MOCK_ENABLED ? '示範參與者' : '本機使用者'}</span>
            </div>
            <Check />
          </div>
        </div>
      </aside>
      <div className="ml-57.5 max-md:ml-0 md:max-[1001px]:ml-47.5 min-[1001px]:max-[1201px]:ml-[205px]">
        <header className="bg-[rgba(255,_255,_255,_0.94)] h-[83px] py-0 px-10 border-b border-solid border-b-border flex items-center justify-between gap-6 max-md:h-auto max-md:py-[17px] max-[375px]:px-[15px] max-md:gap-[13px] max-md:min-h-19.5 min-[375px]:max-md:px-5 md:max-[1001px]:px-[23px] min-[1001px]:max-[1201px]:px-[27px]">
          <div className="flex items-center gap-3.5 text-[0.8125rem] text-[#92a097] min-w-0 max-[375px]:gap-[5px] max-[1001px]:text-xs max-md:flex-wrap min-[375px]:max-md:gap-2 md:max-[1001px]:gap-[9px] [&>button]:flex [&>button]:items-center [&>button]:gap-2 [&>button]:text-[#536b5c] [&>button]:text-[0.8125rem] [&>button]:text-left max-[375px]:[&>button]:text-[0.625rem] max-[375px]:[&>button]:max-w-24.5 max-md:[&>button]:wrap-anywhere min-[375px]:max-md:[&>button]:text-[0.7rem] min-[375px]:max-md:[&>button]:max-w-35 md:max-[1001px]:[&>button]:text-xs [&>button>svg]:size-[13px] max-md:[&_.desktop-only]:hidden">
            <Link to="/activities">
              <span className="hidden max-md:flex max-md:items-center max-md:gap-1.5 max-[375px]:text-[1.1rem] max-md:tracking-[-0.07em] max-md:font-bold max-md:text-[#2b7056] min-[375px]:max-md:text-xl max-md:[&>svg]:size-5.5">
                <Layers2 />
                splitly.
              </span>
              <span className="desktop-only inline">我的活動</span>
            </Link>
            <span className="text-[#c5cfc8] max-md:text-[0.8rem]">/</span>
            <button onClick={() => setActivitySwitch(true)}>
              {activity.name}
              <ChevronDown />
            </button>
          </div>
          <div className="flex items-center gap-4.5 max-[375px]:gap-1 min-[375px]:max-md:gap-2 md:max-[1001px]:gap-2.5">
            {MOCK_ENABLED && (
              <div className="min-w-[155px] max-md:min-w-0 md:max-[1001px]:min-w-[115px] [&_.choice-field]:flex [&_.choice-field]:items-center [&_.choice-field]:gap-2 [&_.choice-field>label]:text-[0.6875rem] [&_.choice-field>label]:text-[#a1aaa4] [&_.choice-field>label]:whitespace-nowrap max-[1201px]:[&_.choice-field>label]:hidden [&_.choice-trigger]:min-h-8.5 [&_.choice-trigger]:border-0 [&_.choice-trigger]:border-solid [&_.choice-trigger]:border-t-current [&_.choice-trigger]:border-r-current [&_.choice-trigger]:border-b-current [&_.choice-trigger]:border-l-current [&_.choice-trigger]:py-1.5 [&_.choice-trigger]:px-[9px] [&_.choice-trigger]:bg-[#f5f8f5] [&_.choice-trigger]:text-xs [&_.choice-trigger]:w-auto [&_.choice-trigger]:gap-3 max-md:[&_.choice-trigger]:min-h-9.5 max-md:[&_.choice-trigger]:py-2 max-[375px]:[&_.choice-trigger]:px-[7px] max-[375px]:[&_.choice-trigger]:text-[0.6875rem] max-md:[&_.choice-trigger]:gap-[7px] min-[375px]:max-md:[&_.choice-trigger]:px-2.5 md:max-[1001px]:[&_.choice-trigger]:text-[0.7rem] [&_.choice-trigger>svg]:size-3">
                <Choice
                  label="示範身分"
                  value={memberId}
                  onChange={(id) => setMemberId(id)}
                  options={data.members.map((m) => ({
                    value: m.id,
                    label: m.name + (m.id === activity.hostId ? ' · 主揪' : ''),
                    hint: m.tagline,
                  }))}
                />
              </div>
            )}
            <Button
              variant="outline"
              className="text-[0.8125rem]! text-[#536c5d] min-h-[35px]! px-3! max-md:min-h-9.5! max-[1001px]:px-[9px]! max-md:min-w-9.5 max-md:py-[9px]! [&_svg]:size-[15px] max-md:[&>span]:hidden max-md:[&>svg]:size-[17px]"
              onClick={() => setInvite(true)}
            >
              <Link2 />
              <span>邀請朋友</span>
            </Button>
          </div>
        </header>
        {MOCK_ENABLED && (
          <div className="flex items-center justify-between gap-[15px] py-2.5 px-10 bg-[#f0f5ef] border-b border-solid border-b-[#e8eee5] text-[#718366] text-[0.6875rem] max-md:py-[9px] max-[375px]:px-[15px] max-md:text-[0.625rem] min-[375px]:max-md:px-5 md:max-[1001px]:px-[23px] min-[1001px]:max-[1201px]:px-[27px] [&>span]:flex [&>span]:items-center [&>span]:gap-[7px] [&>button]:flex [&>button]:items-center [&>button]:gap-[7px] [&>button]:whitespace-nowrap [&>button]:text-[0.6875rem] [&>button]:text-[#72886a] max-md:[&>button]:text-[0.625rem] [&_svg]:size-[13px]">
            <span>
              <FlaskConical />
              示範模式
              <span className="max-md:hidden">・資料僅存在本機瀏覽器，不會產生真實付款</span>
            </span>
            <button onClick={() => setResetOpen(true)}>
              <RotateCcw />
              重設示範
            </button>
          </div>
        )}
        <main
          id="main-content"
          className="max-w-367.5 my-0 mx-auto pt-7 pb-[25px] px-10 max-md:pt-[25px] max-md:pb-[calc(98px+env(safe-area-inset-bottom))] max-[375px]:px-[15px] min-[375px]:max-md:px-5 md:max-[1001px]:px-[23px] min-[1001px]:max-[1201px]:px-[27px] min-[1600px]:pt-9.5"
        >
          {allowed ? (
            <Outlet />
          ) : (
            <div className="surface bg-card border border-solid border-t-border border-r-border border-b-border border-l-border rounded-[15px] p-[25px] max-md:rounded-[12px] max-md:p-5 md:max-[1201px]:p-5.5">
              <Empty
                icon={Users}
                title="這次活動沒有你的參與紀錄"
                description="可以切換示範身分，或從我的活動找到你參加的相聚。"
                action={<Button onClick={() => void navigate({ to: '/activities' })}>查看我的活動</Button>}
              />
            </div>
          )}
          <footer className="flex justify-between gap-3 text-[#a1ada5] text-[0.7rem] mt-9 mb-1 mx-0 pt-6 border-t border-solid border-t-border tracking-[0.03em] max-md:text-[0.625rem] max-md:mt-7 max-md:pt-5 [&>span:last-child]:text-[0.625rem] [&>span:last-child]:tracking-[0.12em] max-md:[&>span:last-child]:text-[0.5rem] max-md:[&>span:last-child]:tracking-[0.07em]">
            <span>Splitly · 把相聚留給生活</span>
            <span>Frontend Preview / 01</span>
          </footer>
        </main>
      </div>
      <nav
        className="hidden max-md:grid max-md:fixed max-md:left-0 max-md:right-0 max-md:bottom-0 max-md:grid-cols-5 max-md:bg-[rgba(255,_255,_255,_0.98)] max-md:backdrop-blur-[16px] max-md:border-t max-md:border-solid max-md:border-t-[#e2eadd] max-md:z-30 max-md:pt-2 max-md:pb-[calc(8px+env(safe-area-inset-bottom))] max-md:px-2 max-md:[&>a]:relative max-md:[&>a]:flex max-md:[&>a]:flex-col max-md:[&>a]:items-center max-md:[&>a]:justify-center max-md:[&>a]:gap-1.5 max-md:[&>a]:py-[7px] max-md:[&>a]:px-0.5 max-md:[&>a]:min-h-[53px] max-md:[&>a]:text-[0.625rem] max-md:[&>a]:text-[#9dad94] max-md:[&>a>span]:relative max-md:[&>a>span]:grid max-md:[&>a>span]:place-items-center max-md:[&>a>span]:w-[39px] max-md:[&>a>span]:h-[27px] max-md:[&>a>span]:rounded-[8px] max-md:[&>a_svg]:size-5 max-md:[&>a_svg]:stroke-[1.6] max-md:[&>a.active]:text-[#3c8055] max-md:[&>a.active]:font-[550] max-md:[&>a.active>span]:bg-[#e9f3e4] max-md:[&_i]:absolute max-md:[&_i]:size-[5px] max-md:[&_i]:rounded-full max-md:[&_i]:bg-[#a9ba74] max-md:[&_i]:top-0 max-md:[&_i]:right-1"
        aria-label="手機主要導覽"
      >
        {nav.map(({ to, short, icon: Icon }) => (
          <Link key={to} to={to} className={location.pathname === to ? 'active' : ''}>
            <span>
              <Icon />
              {to === '/settlement' && pending > 0 && <i />}
            </span>
            {short}
          </Link>
        ))}
      </nav>
      {collection && <CollectionSettings onClose={() => setCollection(false)} />}
      {create && (
        <ActivityForm onClose={() => setCreate(false)} onCreated={() => void navigate({ to: '/overview' })} />
      )}
      <Modal
        open={activitySwitch}
        onOpenChange={setActivitySwitch}
        title="活動列表"
        description="切換你參與的活動"
      >
        <div className="grid gap-2.5 [&>button:not([data-slot])]:flex [&>button:not([data-slot])]:items-center [&>button:not([data-slot])]:gap-3.5 [&>button:not([data-slot])]:border [&>button:not([data-slot])]:border-solid [&>button:not([data-slot])]:border-t-border [&>button:not([data-slot])]:border-r-border [&>button:not([data-slot])]:border-b-border [&>button:not([data-slot])]:border-l-border [&>button:not([data-slot])]:p-4 [&>button:not([data-slot])]:rounded-[10px] [&>button:not([data-slot])]:text-left [&>button.selected]:border-[#a3c4ad] [&>button.selected]:bg-[#f2f8f3] [&>button_strong]:text-[0.95rem] [&>button_strong]:block [&>button_small]:text-xs [&>button_small]:block [&>button_small]:text-[#8b9a90] [&>button_small]:mt-[5px] [&>button>svg]:ml-auto [&>button>svg]:text-primary">
          {data.activities
            .filter((a) => a.memberIds.includes(memberId))
            .map((a) => (
              <button
                className={a.id === activityId ? 'selected' : ''}
                key={a.id}
                onClick={() => {
                  setActivityId(a.id)
                  setActivitySwitch(false)
                  void navigate({ to: '/overview' })
                }}
              >
                <span className="feature-icon inline-flex items-center justify-center shrink-0 size-11 rounded-[12px] bg-[#eff4f0] text-[#4d7b62] max-md:size-[41px] [&.green]:bg-[#e9f3ec] [&.green]:text-[#41836a] [&.blue]:bg-[#edf2fb] [&.blue]:text-[#6688b7] [&.peach]:bg-[#fcf0e7] [&.peach]:text-[#bd8a64] green">
                  <MapPin />
                </span>
                <span>
                  <strong>{a.name}</strong>
                  <small>
                    {a.start} · {a.memberIds.length} 人
                  </small>
                </span>
                {a.id === activityId && <Check />}
              </button>
            ))}
          <Button
            variant="outline"
            onClick={() => {
              setActivitySwitch(false)
              void navigate({ to: '/activities' })
            }}
            className="w-fit"
          >
            <Menu />
            查看所有活動
          </Button>
        </div>
      </Modal>
      <Modal open={invite} onOpenChange={setInvite} title="把好朋友也邀進來。" description={activity.name}>
        <div className="flex flex-col gap-5.5 max-md:gap-[23px]">
          <div className="bg-[#edf5ee] flex justify-center items-center gap-[25px] rounded-[12px] p-7.5 text-[#72a085] [&_svg:first-child]:size-12.5">
            <Users />
            <Link2 />
          </div>
          <Info tone="neutral">
            這是邀請畫面的示範。尚未連接後端，因此連結不會同步活動或建立真實訪客身分。
          </Info>
          <Choice
            label="邀請範圍"
            value={inviteScope}
            onChange={setInviteScope}
            options={[
              { value: 'activity', label: '整個活動' },
              ...data.restaurants
                .filter((r) => r.activityId === activityId)
                .map((r) => ({ value: r.id, label: `僅 ${r.name}・${r.title}` })),
            ]}
          />
          <Button variant="outline" onClick={() => setJoinPreview(!joinPreview)}>
            預覽加入畫面
          </Button>
          {joinPreview && (
            <div className="flex flex-col gap-5.5 max-md:gap-[23px]">
              <p>
                你受邀參加：
                {inviteScope === 'activity'
                  ? activity.name
                  : data.restaurants.find((r) => r.id === inviteScope)?.name}
              </p>
              <label htmlFor="invite-nickname">你的暱稱</label>
              <Input id="invite-nickname" value={nickname} onChange={(e) => setNickname(e.target.value)} />
              <Info>只分攤參與的餐點與指定費用，加入不會自動分攤舊支出。</Info>
              <Button
                disabled={!nickname.trim()}
                onClick={() => toast.success('已預覽加入流程；尚未建立真實訪客')}
              >
                預覽加入
              </Button>
            </div>
          )}
          <div className="p-[15px] bg-[#f5f7f5] border border-dashed border-t-[#d2e1d5] border-r-[#d2e1d5] border-b-[#d2e1d5] border-l-[#d2e1d5] rounded-[8px] wrap-anywhere text-sm text-[#7b8f80]">
            {inviteLink}
          </div>
          <Button
            onClick={() =>
              void navigator.clipboard
                .writeText(inviteLink)
                .then(() => toast.success('已複製示範邀請連結'))
                .catch(() => toast.error('無法自動複製，請手動選取連結'))
            }
          >
            <Copy />
            複製示範邀請連結
          </Button>
        </div>
      </Modal>
      <Modal
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="重新開始這次示範？"
        description="清除你在這個前端預覽中新增或修改的資料，還原最初的範例。"
      >
        <div className="flex flex-col gap-5.5 max-md:gap-[23px]">
          <Info tone="amber">這只會重設此瀏覽器的示範資料，讓你重新體驗不同操作與 UI 狀態。</Info>
          <div className="flex justify-end items-center gap-3 mt-1 mb-[-24px] mx-[-27px] py-5 px-[27px] bg-[#fcfdfb] border-t border-solid border-t-border sticky bottom-[-24px] z-1 max-md:mt-[3px] max-md:mb-[calc(-25px_-_env(safe-area-inset-bottom))] max-[375px]:mx-[-18px] max-md:pt-[17px] max-md:pb-[calc(17px+env(safe-area-inset-bottom))] max-[375px]:px-4.5 max-md:bg-white max-md:bottom-[calc(-25px_-_env(safe-area-inset-bottom))] min-[375px]:max-md:mx-[-22px] min-[375px]:max-md:px-5.5 [&>[data-slot='button']]:min-h-11 max-md:[&>button]:min-h-12 max-md:[&>button]:text-base max-md:[&>button]:px-5">
            <Button variant="outline" onClick={() => setResetOpen(false)}>
              保留目前資料
            </Button>
            <Button
              onClick={() =>
                void reset().then(() => {
                  setResetOpen(false)
                  void navigate({ to: '/overview' })
                })
              }
            >
              <RotateCcw />
              還原示範資料
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
