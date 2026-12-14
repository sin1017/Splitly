import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Image, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ImagePreview } from '@/components/image-preview'
import { Button } from '@/components/ui/button'
import { Empty, Info, Modal } from '@/components/shared'
import { canManage, type Restaurant } from '@/lib/domain'
import { useApp } from '@/lib/use-app'
import { CLOUD_ENABLED } from '@/lib/repository'
import { cloudRepository } from '@/lib/api/cloud-repository'
import { auditEntry } from '../model/order-audit'
export function MenuPhotos({ restaurant: r }: { restaurant: Restaurant }) {
  const { data, memberId, update } = useApp(),
    client = useQueryClient(),
    manager = canManage(data, r, memberId)
  const [deleting, setDeleting] = useState<{ name: string; url: string } | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  async function remove() {
    if (!deleting || busy) return
    setBusy(true)
    setError('')
    try {
      if (CLOUD_ENABLED) {
        const id = deleting.url.match(/^\/api\/photos\/([0-9a-f-]{36})$/)?.[1]
        if (!id) throw new Error('照片格式不正確，請重新載入菜單')
        client.setQueryData(['demo'], await cloudRepository.deletePhoto(id))
        toast.success('已刪除菜單照片')
      } else
        await update((current) => {
          const restaurant = current.restaurants.find((x) => x.id === r.id)
          if (!restaurant || !canManage(current, restaurant, memberId))
            throw new Error('沒有刪除菜單照片的權限')
          return {
            ...current,
            restaurants: current.restaurants.map((x) =>
              x.id === r.id
                ? { ...x, menuPhotos: (x.menuPhotos || []).filter((p) => p.url !== deleting.url) }
                : x,
            ),
            audit: [
              auditEntry(r.id, memberId, '刪除菜單照片', deleting.name, '已刪除', '刪除不再使用的菜單照片'),
              ...current.audit,
            ],
          }
        }, '已刪除菜單照片')
      setDeleting(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : '刪除失敗，請稍後再試')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="form-stack">
      {(r.menuPhotos || []).map((photo, index) => (
        <figure key={photo.url} className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <figcaption className="min-w-0 wrap-anywhere text-sm">{photo.name}</figcaption>
            {manager && (
              <Button
                variant="ghost"
                size="icon"
                className="size-11"
                aria-label={`刪除菜單照片：${photo.name}`}
                onClick={() => {
                  setError('')
                  setDeleting(photo)
                }}
              >
                <Trash2 />
              </Button>
            )}
          </div>
          <ImagePreview src={photo.url} alt={`${r.name}原始菜單第 ${index + 1} 張`} />
        </figure>
      ))}
      {r.menuUrl && <ImagePreview src={r.menuUrl} alt={`${r.name}示範原始菜單`} />}
      {!r.menuUrl && !r.menuPhotos?.length && (
        <Empty icon={Image} title="還沒有菜單照片" description="建立者可以匯入原始菜單，讓大家對照。" />
      )}
      <Modal
        open={!!deleting}
        onOpenChange={(open) => !open && !busy && setDeleting(null)}
        title="刪除這張菜單照片？"
        description={deleting?.name}
      >
        <div className="form-stack">
          <Info>刪除照片後，現有餐點、點餐紀錄與帳目會保留。此操作會留下異動紀錄。</Info>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <div className="form-actions">
            <Button variant="outline" disabled={busy} onClick={() => setDeleting(null)}>
              保留照片
            </Button>
            <Button variant="danger" disabled={busy} onClick={() => void remove()}>
              {busy ? '正在刪除…' : '確認刪除照片'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
