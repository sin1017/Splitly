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
      <main className="main-content" id="main-content">
        <section className="surface">
          <h1>尚未建立活動</h1>
          <p>建立旅行或聚餐，開始記錄你的支出。資料會儲存在目前瀏覽器。</p>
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
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        跳到主要內容
      </a>
      <aside className="sidebar">
        <Link to="/overview" className="brand">
          <span className="brand-mark">
            <Layers2 />
          </span>
          <span>
            splitly<span className="brand-dot">.</span>
          </span>
        </Link>
        <p className="brand-tagline">好朋友，好好分。</p>
        <Link
          to="/activities"
          className={'all-activities-link ' + (location.pathname === '/activities' ? 'active' : '')}
        >
          <Layers2 />
          我的活動
          <span>{data.activities.filter((a) => a.memberIds.includes(memberId) && !a.closed).length}</span>
        </Link>
        <div className="sidebar-separator" />
        <button className="sidebar-activity" onClick={() => setActivitySwitch(true)}>
          <span className="activity-mini-icon">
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
        <p className="nav-caption">這次的相聚</p>
        <nav className="desktop-nav" aria-label="主要導覽">
          {nav.map(({ to, label, icon: Icon }) => (
            <Link to={to} key={to} className={location.pathname === to ? 'active' : ''}>
              <Icon />
              <span>{label}</span>
              {to === '/settlement' && pending > 0 && <span className="nav-count">{pending}</span>}
            </Link>
          ))}
        </nav>
        <Button variant="outline" className="sidebar-new" onClick={() => setCreate(true)}>
          <Plus />
          建立新活動
        </Button>
        <div className="sidebar-bottom">
          <div className="sidebar-note">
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
          <div className="sidebar-profile">
            <Avatar member={member} />
            <div>
              <strong>{member.name}</strong>
              <span>{MOCK_ENABLED ? '示範參與者' : '本機使用者'}</span>
            </div>
            <Check />
          </div>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="topbar-location">
            <Link to="/activities">
              <span className="mobile-logo">
                <Layers2 />
                splitly.
              </span>
              <span className="desktop-only">我的活動</span>
            </Link>
            <span className="breadcrumb-slash">/</span>
            <button onClick={() => setActivitySwitch(true)}>
              {activity.name}
              <ChevronDown />
            </button>
          </div>
          <div className="topbar-actions">
            {MOCK_ENABLED && (
              <div className="identity-switch">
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
            <Button variant="outline" className="invite-button" onClick={() => setInvite(true)}>
              <Link2 />
              <span>邀請朋友</span>
            </Button>
          </div>
        </header>
        {MOCK_ENABLED && (
          <div className="demo-bar">
            <span>
              <FlaskConical />
              示範模式<span className="demo-bar-description">・資料僅存在本機瀏覽器，不會產生真實付款</span>
            </span>
            <button onClick={() => setResetOpen(true)}>
              <RotateCcw />
              重設示範
            </button>
          </div>
        )}
        <main id="main-content" className="main-content">
          {allowed ? (
            <Outlet />
          ) : (
            <div className="surface">
              <Empty
                icon={Users}
                title="這次活動沒有你的參與紀錄"
                description="可以切換示範身分，或從我的活動找到你參加的相聚。"
                action={<Button onClick={() => void navigate({ to: '/activities' })}>查看我的活動</Button>}
              />
            </div>
          )}
          <footer className="page-footer">
            <span>Splitly · 把相聚留給生活</span>
            <span>Frontend Preview / 01</span>
          </footer>
        </main>
      </div>
      <nav className="mobile-nav" aria-label="手機主要導覽">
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
        title="這次，和誰一起出發？"
        description="切換你參與的活動"
      >
        <div className="activity-switch-list">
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
                <span className="feature-icon green">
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
          >
            <Menu />
            查看所有活動
          </Button>
        </div>
      </Modal>
      <Modal open={invite} onOpenChange={setInvite} title="把好朋友也邀進來。" description={activity.name}>
        <div className="form-stack">
          <div className="invite-art">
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
            <div className="form-stack">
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
          <div className="invite-link">{inviteLink}</div>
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
        <div className="form-stack">
          <Info tone="amber">這只會重設此瀏覽器的示範資料，讓你重新體驗不同操作與 UI 狀態。</Info>
          <div className="form-footer">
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
