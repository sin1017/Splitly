import { useMemberName } from '@/lib/use-member-name'
import { Choice, Info, MemberPicker, Modal, SubmitButton } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { canManage, type Restaurant } from '@/lib/domain'
import { useApp } from '@/lib/use-app'
import { useState } from 'react'

export function RestaurantForm({ onClose, existing }: { onClose: () => void; existing?: Restaurant }) {
  const displayMemberName = useMemberName()
  const { data, memberId, activityId, update } = useApp()
  const activity = data.activities.find((a) => a.id === activityId)!
  const [name, setName] = useState(existing?.name || ''),
    [title, setTitle] = useState(
      existing && !['早餐', '午餐', '晚餐', '飲料'].includes(existing.title)
        ? '其他'
        : existing?.title || '晚餐',
    ),
    [customTitle, setCustomTitle] = useState(existing?.title || ''),
    [date, setDate] = useState(existing?.date || activity.start)
  const [ids, setIds] = useState(existing?.memberIds || activity.memberIds),
    [rate, setRate] = useState(
      existing && ![0, 10].includes(existing.serviceRate) ? 'custom' : String(existing?.serviceRate || 0),
    ),
    [customRate, setCustomRate] = useState(
      existing && ![0, 10].includes(existing.serviceRate) ? String(existing.serviceRate) : '',
    ),
    [payerId, setPayerId] = useState(existing?.payerId || ''),
    [reason, setReason] = useState(''),
    [error, setError] = useState('')
  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    try {
      if (title === '其他' && !customTitle.trim()) throw new Error('請填寫自訂名稱。')
      if (!name.trim() || !ids.length) throw new Error('請填寫餐廳名稱並選擇參與成員。')
      if (date < activity.start || date > activity.end) throw new Error('日期需在活動期間內。')
      if (existing && !reason.trim()) throw new Error('請填寫異動原因。')
      const rawRate = rate === 'custom' ? customRate.trim() : rate
      if (!/^\d+(?:\.\d{1,2})?$/.test(rawRate) || Number(rawRate) > 100)
        throw new Error('服務費請填寫 0–100% 的比例，最多兩位小數。')
      const id = existing?.id || crypto.randomUUID()
      const r: Restaurant = {
        id,
        activityId,
        creatorId: existing?.creatorId || memberId,
        name: name.trim(),
        title: title === '其他' ? customTitle.trim() : title,
        date,
        memberIds: ids,
        serviceRate: Number(rawRate),
        round: existing?.round || 1,
        locked: existing?.locked || false,
        payerId: payerId || null,
        menuUrl: existing?.menuUrl || null,
        menuPhotos: existing?.menuPhotos,
      }
      await update(
        (current) => {
          if (existing && !canManage(current, existing, memberId)) throw new Error('沒有餐廳管理權限。')
          return {
            ...current,
            restaurants: existing
              ? current.restaurants.map((x) => (x.id === id ? r : x))
              : [...current.restaurants, r],
            audit: existing
              ? [
                  {
                    id: crypto.randomUUID(),
                    restaurantId: id,
                    actorId: memberId,
                    time: new Date().toISOString(),
                    action: '編輯餐廳設定',
                    before: `${existing.name}・${existing.title}・${existing.date}・服務費 ${existing.serviceRate}%・代付 ${existing.payerId || '尚未指定'}・成員 ${existing.memberIds.join('、')}`,
                    after: `${r.name}・${r.title}・${r.date}・服務費 ${r.serviceRate}%・代付 ${r.payerId || '尚未指定'}・成員 ${r.memberIds.join('、')}`,
                    reason,
                  },
                  ...current.audit,
                ]
              : current.audit,
          }
        },
        existing ? '已更新餐廳設定' : '已建立點餐，接著加入菜單品項',
      )
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : '無法儲存')
    }
  }
  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title={existing ? '編輯餐廳設定' : '發起點餐'}
      description="先讓大家點餐，實付金額與代付者可以稍後核算。"
      wide
    >
      <form className="form-stack" onSubmit={submit}>
        <div className="form-field">
          <label htmlFor="restaurant-name">餐廳名稱</label>
          <Input
            id="restaurant-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="例如：巷口牛肉麵"
            maxLength={80}
            required
          />
        </div>
        <div className="form-grid">
          <Choice
            label="名稱"
            value={title}
            onChange={setTitle}
            options={['早餐', '午餐', '晚餐', '飲料', '其他'].map((value) => ({ value, label: value }))}
          />
          <div className="form-field">
            <label htmlFor="restaurant-date">日期</label>
            <Input
              id="restaurant-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              min={activity.start}
              max={activity.end}
              required
            />
          </div>
        </div>
        {title === '其他' && (
          <div className="form-field">
            <label htmlFor="restaurant-custom-title">自訂名稱</label>
            <Input
              id="restaurant-custom-title"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              required
              maxLength={80}
            />
          </div>
        )}
        <Choice
          label="服務費"
          value={rate}
          onChange={setRate}
          options={[
            { value: '0', label: '不收服務費' },
            { value: '10', label: '10%' },
            { value: 'custom', label: '自訂比例' },
          ]}
        />
        {rate === 'custom' && (
          <div className="form-field">
            <label htmlFor="restaurant-service-rate">自訂服務費（%）</label>
            <Input
              id="restaurant-service-rate"
              inputMode="decimal"
              value={customRate}
              onChange={(e) => setCustomRate(e.target.value)}
              placeholder="例如：5、7.5、12"
              required
            />
            <p className="muted-note">支援 0–100%，最多兩位小數；點餐預估與核算會使用這個比例。</p>
          </div>
        )}
        <MemberPicker label="參與成員" ids={activity.memberIds} selected={ids} onChange={setIds} />
        {existing && (
          <>
            <Choice
              label="主要代付者"
              value={payerId}
              onChange={setPayerId}
              options={[
                { value: '', label: '尚未指定' },
                ...activity.memberIds.map((value) => ({
                  value,
                  label: displayMemberName(value),
                })),
              ]}
            />
            <div className="form-field">
              <label htmlFor="restaurant-reason">異動原因</label>
              <Textarea
                id="restaurant-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
              />
            </div>
          </>
        )}
        <Info>餐廳建立者與活動主揪可以管理菜單、鎖定與重新開放點餐。</Info>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <Button type="button" variant="outline" onClick={onClose}>
            取消
          </Button>
          <SubmitButton>{existing ? '儲存設定' : '建立點餐'}</SubmitButton>
        </div>
      </form>
    </Modal>
  )
}
