import { Choice, Info, MemberPicker, Modal, SubmitButton } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { addActivity, editActivity } from '@/lib/activities'
import { type Activity, type Member } from '@/lib/domain'
import { useApp } from '@/lib/use-app'
import { CalendarDays } from 'lucide-react'
import { useState } from 'react'

export function ActivityForm({
  onClose,
  onCreated,
  existing,
}: {
  onClose: () => void
  onCreated?: () => void
  existing?: Activity
}) {
  const { data, memberId, update, setActivityId } = useApp()
  const now = new Date()
  const today = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-')
  const [name, setName] = useState(existing?.name || ''),
    [location, setLocation] = useState(existing?.location || ''),
    [closed, setClosed] = useState(existing?.closed || false),
    [purpose, setPurpose] = useState<Activity['purpose']>(existing?.purpose || '旅行'),
    [start, setStart] = useState(existing?.start || today),
    [end, setEnd] = useState(existing?.end || today),
    [ids, setIds] = useState(existing?.memberIds || [memberId]),
    [error, setError] = useState('')
  const self = data.members.find((member) => member.id === memberId)
  const [hostName, setHostName] = useState(self?.name === '我' ? '' : self?.name || '')
  const [draftMembers, setDraftMembers] = useState<Member[]>([])
  const [memberName, setMemberName] = useState('')
  const members = [...data.members, ...draftMembers]
  function addMember() {
    const name = memberName.trim()
    if (!name) {
      setError('請填寫新成員暱稱。')
      return
    }
    const known = members.find((m) => m.name === name)
    const member = known || { id: crypto.randomUUID(), name, color: 'sage', tagline: '活動成員' }
    if (!known) setDraftMembers([...draftMembers, member])
    setIds([...new Set([...ids, member.id])])
    setMemberName('')
    setError('')
  }
  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    try {
      setError('')
      const displayName = hostName.trim()
      if (!displayName) throw new Error('請填寫主揪姓名／暱稱。')
      // Save the identity separately: cloud activity writes cannot also change a profile.
      if (displayName !== self?.name) {
        await update(
          (current) => ({
            ...current,
            members: current.members.map((member) =>
              member.id === memberId ? { ...member, name: displayName } : member,
            ),
          }),
          '已儲存主揪姓名',
        )
      }
      const id = existing?.id || crypto.randomUUID()
      const fields = { name, location, purpose, start, end, memberIds: ids, closed }
      await update(
        (current) => {
          const withMembers = {
            ...current,
            members: [
              ...current.members,
              ...draftMembers.filter(
                (m) => ids.includes(m.id) && !current.members.some((existing) => existing.id === m.id),
              ),
            ],
          }
          return existing
            ? editActivity(withMembers, existing.id, memberId, fields)
            : addActivity(withMembers, id, memberId, fields)
        },
        existing ? '已更新活動' : '已建立活動',
      )
      if (!existing) setActivityId(id)
      onClose()
      if (!existing) onCreated?.()
    } catch (e) {
      setError(e instanceof Error ? e.message : '無法儲存')
    }
  }
  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title={existing ? '編輯活動' : '建立新活動'}
      description="一場旅行，或只是想和朋友好好吃一頓。"
    >
      <form className="form-stack" onSubmit={submit}>
        <span className="feature-icon green">
          <CalendarDays />
        </span>
        <div className="form-field">
          <label htmlFor="activity-host-name">主揪姓名／暱稱</label>
          <Input
            id="activity-host-name"
            value={hostName}
            onChange={(e) => setHostName(e.target.value)}
            placeholder="填寫朋友認得的名字"
            required
            maxLength={40}
          />
          <p className="text-sm text-muted-foreground">
            其他成員會看到這個名字；你自己的畫面顯示「我」。此姓名會同步用於你參加的活動。
          </p>
        </div>
        <div className="form-field">
          <label htmlFor="activity-name">活動名稱</label>
          <Input
            id="activity-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="例如：台南，慢慢玩"
            required
            maxLength={80}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <label htmlFor="activity-location" className="text-sm font-medium max-md:text-base">
            地點（選填）
          </label>
          <Input
            id="activity-location"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            maxLength={80}
            placeholder="例如：台南"
          />
        </div>
        <Choice
          label="活動目的"
          value={purpose}
          onChange={(value) => {
            setPurpose(value as Activity['purpose'])
            if (value === '聚餐') setEnd(start)
          }}
          options={['旅行', '聚餐', '其他'].map((value) => ({ value, label: value }))}
        />
        <div className="form-grid">
          <div className="form-field">
            <label htmlFor="activity-start">開始日期</label>
            <Input
              id="activity-start"
              type="date"
              value={start}
              onChange={(e) => {
                setStart(e.target.value)
                if (purpose === '聚餐') setEnd(e.target.value)
              }}
              required
            />
          </div>
          <div className="form-field">
            <label htmlFor="activity-end">結束日期</label>
            <Input
              id="activity-end"
              type="date"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
              min={start}
              required
            />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <label htmlFor="activity-member-name" className="text-sm font-medium max-md:text-base">
            新成員暱稱
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              id="activity-member-name"
              value={memberName}
              onChange={(e) => setMemberName(e.target.value)}
              maxLength={40}
              placeholder="例如：小明"
              className="min-w-0 flex-1"
            />
            <Button type="button" variant="outline" className="min-h-11" onClick={addMember}>
              加入名單
            </Button>
          </div>
        </div>
        <MemberPicker
          members={members}
          ids={members.map((m) => m.id)}
          selected={ids}
          onChange={(value) => setIds([...new Set([existing?.hostId || memberId, ...value])])}
          label="一起參加的人"
        />
        <Info tone="neutral">
          主揪會保留在名單內。新增成員不會自動分攤舊費用；已有紀錄的成員需先處理點餐與帳務，才能移除。
        </Info>
        {existing && (
          <Choice
            label="活動狀態"
            value={closed ? 'closed' : 'active'}
            onChange={(value) => setClosed(value === 'closed')}
            options={[
              { value: 'active', label: '進行中' },
              { value: 'closed', label: '已結束' },
            ]}
          />
        )}
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        <div className="form-actions">
          <Button type="button" variant="outline" onClick={onClose}>
            取消
          </Button>
          <SubmitButton>{existing ? '儲存活動' : '建立活動'}</SubmitButton>
        </div>
      </form>
    </Modal>
  )
}
