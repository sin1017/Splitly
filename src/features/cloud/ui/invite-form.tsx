import { useState } from 'react'
import { Copy } from 'lucide-react'
import { toast } from 'sonner'
import { Choice, Info } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useApp } from '@/lib/use-app'
import { api } from '@/lib/api/client'
import { unclaimedMemberIds } from '@/lib/api/cloud-repository'
export function InviteForm() {
  const { data, activityId, memberId } = useApp(),
    a = data.activities.find((a) => a.id === activityId)!
  const [scope, setScope] = useState(
      a.hostId === memberId
        ? 'activity'
        : data.restaurants.find((r) => r.activityId === a.id && r.creatorId === memberId)?.id || '',
    ),
    [claim, setClaim] = useState(''),
    [link, setLink] = useState(''),
    [busy, setBusy] = useState(false)
  async function run(fn: () => Promise<void>) {
    setBusy(true)
    try {
      await fn()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '操作失敗')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="form-stack">
      <Info>
        邀請連結有效 7 天，每個連結供一人使用。加入只會新增活動／指定餐廳的參與資格，不會自動分攤過去支出。
      </Info>
      <Choice
        label="邀請範圍"
        value={scope}
        onChange={(value) => {
          setScope(value)
          setLink('')
          setClaim('')
        }}
        options={[
          ...(a.hostId === memberId ? [{ value: 'activity', label: '整個活動' }] : []),
          ...data.restaurants
            .filter((r) => r.activityId === a.id && (a.hostId === memberId || r.creatorId === memberId))
            .map((r) => ({ value: r.id, label: `僅 ${r.name}・${r.title}` })),
        ]}
      />
      {scope === 'activity' && a.hostId === memberId && (
        <Choice
          label="加入方式"
          value={claim}
          onChange={(value) => {
            setClaim(value)
            setLink('')
          }}
          options={[
            { value: '', label: '以新成員加入' },
            ...a.memberIds
              .filter((id) => id !== memberId && unclaimedMemberIds().includes(id))
              .map((id) => ({
                value: id,
                label: `認領 ${data.members.find((m) => m.id === id)?.name} 的既有紀錄`,
              })),
          ]}
        />
      )}
      <Button
        disabled={busy}
        onClick={() =>
          void run(async () => {
            const { token } = await api<{ token: string }>('/invites', {
              method: 'POST',
              body: JSON.stringify({
                activityId: a.id,
                restaurantId: scope === 'activity' ? null : scope,
                memberId: claim || null,
              }),
            })
            setLink(`${window.location.origin}/overview#invite=${token}`)
          })
        }
      >
        建立邀請連結
      </Button>
      {link && (
        <div className="form-field">
          <label htmlFor="cloud-invite">邀請連結</label>
          <Input id="cloud-invite" value={link} readOnly />
          <Button
            variant="outline"
            onClick={() =>
              void run(async () => {
                await navigator.clipboard.writeText(link)
                toast.success('已複製邀請連結')
              })
            }
          >
            <Copy />
            複製邀請連結
          </Button>
        </div>
      )}
      {a.hostId === memberId && (
        <Button
          variant="outline"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              await api('/invites', { method: 'DELETE', body: JSON.stringify({ activityId: a.id }) })
              setLink('')
              toast.success('已撤銷所有尚未使用的邀請')
            })
          }
        >
          撤銷此活動所有未使用的邀請
        </Button>
      )}
    </div>
  )
}
