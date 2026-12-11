import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Pencil, Trash2, Settings } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu'
import { Info, Modal } from '@/components/shared'
import { useApp } from '@/lib/use-app'
import { deleteActivity } from '@/lib/activities'
import type { Activity } from '@/lib/domain'
import { ActivityForm } from './forms'

export function ActivityActions({ activity }: { activity: Activity }) {
  const { data, memberId, activityId, setActivityId, update, pending } = useApp()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  if (activity.hostId !== memberId) return null
  const restaurantIds = new Set(data.restaurants.filter((r) => r.activityId === activity.id).map((r) => r.id))
  async function remove() {
    setError('')
    try {
      await update((current) => deleteActivity(current, activity.id, memberId), '已刪除活動及其相關紀錄')
      if (activityId === activity.id)
        setActivityId(
          data.activities.find((a) => a.id !== activity.id && a.memberIds.includes(memberId))?.id || '',
        )
      setDeleting(false)
      void navigate({ to: '/activities' })
    } catch (e) {
      setError(e instanceof Error ? e.message : '無法刪除活動，請再試一次。')
    }
  }
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-11 min-h-11 min-w-11 shrink-0"
            />
          }
          aria-label={`活動設定：${activity.name}`}
          title="活動設定"
          disabled={pending}
        >
          <Settings />
        </DropdownMenuTrigger>
        <DropdownMenuContent aria-label="活動管理">
          <DropdownMenuItem onClick={() => setEditing(true)}>
            <Pencil />
            編輯活動
          </DropdownMenuItem>
          <DropdownMenuItem
            className="text-destructive data-highlighted:bg-destructive/10 data-highlighted:text-destructive"
            onClick={() => {
              setError('')
              setDeleting(true)
            }}
          >
            <Trash2 />
            刪除活動
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {editing && <ActivityForm existing={activity} onClose={() => setEditing(false)} />}
      <Modal
        open={deleting}
        onOpenChange={(open) => {
          if (!pending) setDeleting(open)
        }}
        title="刪除活動？"
        description={`即將刪除「${activity.name}」`}
      >
        <div className="flex flex-col gap-5">
          <Info tone="amber">
            這會刪除活動及其所有點餐、支出、還款和異動紀錄，無法復原。其他活動與個人收款設定會保留。
          </Info>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <dt>餐廳／點餐項目</dt>
            <dd className="text-right">
              {restaurantIds.size} 間／{data.orders.filter((o) => restaurantIds.has(o.restaurantId)).length}{' '}
              筆
            </dd>
            <dt>支出</dt>
            <dd className="text-right">
              {data.expenses.filter((e) => e.activityId === activity.id).length} 筆
            </dd>
            <dt>還款</dt>
            <dd className="text-right">
              {data.payments.filter((p) => p.activityId === activity.id).length} 筆
            </dd>
          </dl>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-3">
            <Button type="button" variant="outline" disabled={pending} onClick={() => setDeleting(false)}>
              保留活動
            </Button>
            <Button
              type="button"
              disabled={pending}
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => void remove()}
            >
              {pending ? '刪除中…' : '確認刪除活動'}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
