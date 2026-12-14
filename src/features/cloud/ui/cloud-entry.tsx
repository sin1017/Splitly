import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Info, Modal } from '@/components/shared'
import { useApp } from '@/lib/use-app'
import { cloudRepository } from '@/lib/api/cloud-repository'
import { api } from '@/lib/api/client'
import type { Data } from '@/lib/domain'

export function CloudEntry({ onData }: { onData: (data: Data) => void }) {
  const { data } = useApp()
  const [busy, setBusy] = useState(false)
  const [hasLocalBook] = useState(() => {
    try {
      return !!localStorage.getItem('splitly-local-v1')
    } catch {
      return false
    }
  })
  const [name, setName] = useState('')
  const [fragment, setFragment] = useState(() => new URLSearchParams(window.location.hash.slice(1)))
  const invite = fragment.get('invite'),
    restore = fragment.get('restore')
  const [preview, setPreview] = useState<{
    activityName: string
    restaurantName?: string
    memberName?: string
  } | null>(null)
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
  function clearLink() {
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
    setFragment(new URLSearchParams())
    setPreview(null)
  }
  return (
    <>
      {hasLocalBook && !data.activities.length && (
        <div className="flex flex-wrap items-center justify-center gap-3 bg-muted p-3 text-sm">
          <span>此裝置有舊本機帳本，可匯入雲端繼續使用。</span>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                onData(await cloudRepository.importLocal())
                toast.success('已匯入，原始本機資料仍保留')
              })
            }
          >
            匯入本機帳本
          </Button>
        </div>
      )}
      <Modal
        open={!!invite}
        onOpenChange={(v) => !v && clearLink()}
        title="加入朋友的活動"
        description="加入不會自動分攤先前的費用。"
      >
        <div className="form-stack">
          {!preview ? (
            <Button
              disabled={busy}
              onClick={() =>
                void run(async () =>
                  setPreview(
                    await api('/invites/preview', {
                      method: 'POST',
                      body: JSON.stringify({ token: invite }),
                    }),
                  ),
                )
              }
            >
              查看邀請內容
            </Button>
          ) : (
            <>
              <p>
                {preview.activityName}
                {preview.restaurantName && ` · 僅加入 ${preview.restaurantName}`}
              </p>
              {preview.memberName && (
                <Info>此邀請會認領「{preview.memberName}」既有的點餐與帳目，請確認這是你本人。</Info>
              )}
              <div className="form-field">
                <label htmlFor="join-name">你的暱稱</label>
                <Input id="join-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
              </div>
              <Button
                disabled={busy || !name.trim()}
                onClick={() =>
                  void run(async () => {
                    onData(await cloudRepository.join(invite!, name.trim()))
                    clearLink()
                    toast.success('已加入活動')
                  })
                }
              >
                確認加入
              </Button>
            </>
          )}
        </div>
      </Modal>
      <Modal
        open={!!restore}
        onOpenChange={(v) => !v && clearLink()}
        title="恢復訪客身分"
        description="此操作會將這個瀏覽器切換為恢復連結所屬的身分。"
      >
        <Button
          disabled={busy}
          onClick={() =>
            void run(async () => {
              onData(await cloudRepository.recover(restore!))
              clearLink()
              toast.success('已恢復身分')
            })
          }
        >
          確認恢復身分
        </Button>
      </Modal>
    </>
  )
}
