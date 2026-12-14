import { ImagePreview } from '@/components/image-preview'
import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { LoaderCircle, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Info, Modal } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { useApp } from '@/lib/use-app'
import { canManage, toCents, type Restaurant } from '@/lib/domain'
import { CLOUD_ENABLED } from '@/lib/repository'
import { cloudRepository } from '@/lib/api/cloud-repository'
import { importMenu, markDuplicates } from '../model/import-menu'
import { recognizeMenu, type Recognition } from '../model/recognize-menu'
import { fallbackMessages } from '../model/ai-menu-client'
import type { MenuDraft } from '../model/parse-menu'
import { prepareMenuPhoto } from '../model/menu-images'
import { MenuImportRow } from './menu-import-row'

function PhotoPreview({ file }: { file: File }) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    const preview = URL.createObjectURL(file)
    // Object URLs are external browser resources; allocate and dispose in the same effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrl(preview)
    return () => URL.revokeObjectURL(preview)
  }, [file])
  return (
    <div className="min-w-0">
      {url && (
        <ImagePreview
          src={url}
          alt={file.name}
          className="h-40 w-full rounded-lg border border-border object-contain"
        />
      )}
      <span className="block truncate text-xs text-muted-foreground">{file.name}</span>
    </div>
  )
}
const photoUrl = (file: File) =>
  new Promise<{ name: string; url: string }>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve({ name: file.name, url: String(reader.result) })
    reader.onerror = () => reject(new Error('無法讀取照片'))
    reader.readAsDataURL(file)
  })
export function MenuImportForm({ restaurant: r, onClose }: { restaurant: Restaurant; onClose: () => void }) {
  const { data, memberId, update } = useApp(),
    queryClient = useQueryClient()
  const [files, setFiles] = useState<File[]>([]),
    [result, setResult] = useState<Recognition | null>(null),
    [rows, setRows] = useState<MenuDraft[]>([])
  const [busy, setBusy] = useState(false),
    [saving, setSaving] = useState(false),
    [progress, setProgress] = useState(''),
    [error, setError] = useState(''),
    [confirmed, setConfirmed] = useState(false),
    [photosSaved, setPhotosSaved] = useState(false),
    [onlyReview, setOnlyReview] = useState(false)
  const abort = useRef<AbortController | null>(null)
  const running = useRef(false)
  useEffect(() => () => abort.current?.abort(), [])
  function close() {
    if (saving) return
    abort.current?.abort()
    onClose()
  }
  async function recognize(selected: File[], existing = false, fromDownload = false) {
    if ((running.current && !fromDownload) || saving || !selected.length) return
    if (selected.length > 4 || (!existing && selected.length + (r.menuPhotos?.length || 0) > 4)) {
      setError('每間餐廳最多保存 4 張菜單，請改用「辨識已上傳菜單」或減少照片')
      return
    }
    running.current = true
    const controller = new AbortController()
    abort.current = controller
    setFiles(selected)
    setBusy(true)
    setError('')
    setResult(null)
    setRows([])
    setConfirmed(false)
    setOnlyReview(false)
    setPhotosSaved(existing)
    try {
      const recognized = await recognizeMenu(selected, controller.signal, setProgress, {
        restaurantId: r.id,
        preferAI: CLOUD_ENABLED,
      })
      if (controller.signal.aborted) return
      setResult(recognized)
      setRows(
        markDuplicates(
          recognized.rows,
          data.menu.filter((m) => m.restaurantId === r.id),
        ),
      )
      if (!recognized.rows.length)
        setError('沒有辨識到可用的菜名與價格，請換一張文字更清楚、正面拍攝的照片，或在下方手動補充品項')
    } catch (e) {
      if (!controller.signal.aborted)
        setError(e instanceof Error ? `辨識失敗：${e.message}` : '辨識失敗，請重新選擇清楚的菜單照片')
    } finally {
      running.current = false
      if (!controller.signal.aborted) setBusy(false)
    }
  }
  async function existingPhotos() {
    if (running.current || saving) return
    running.current = true
    const controller = new AbortController()
    abort.current = controller
    setBusy(true)
    setProgress('正在載入已上傳的菜單…')
    setError('')
    try {
      const selected = await Promise.all(
        (r.menuPhotos || []).map(async (photo) => {
          const response = await fetch(photo.url, { credentials: 'same-origin', signal: controller.signal })
          if (!response.ok) throw new Error('無法載入原始菜單照片')
          const blob = await response.blob()
          return new File([blob], photo.name, { type: blob.type })
        }),
      )
      if (!controller.signal.aborted) await recognize(selected, true, true)
    } catch (e) {
      if (!controller.signal.aborted) setError(e instanceof Error ? e.message : '無法載入原始菜單')
    } finally {
      running.current = false
      if (!controller.signal.aborted) setBusy(false)
    }
  }
  function edit(id: string, patch: Partial<MenuDraft>) {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)))
    setConfirmed(false)
  }
  const visibleRows = onlyReview ? rows.filter((row) => row.warnings.length || !row.price) : rows
  const selected = rows.filter((row) => row.selected),
    valid =
      selected.length > 0 &&
      selected.length <= 200 &&
      selected.every((row) => {
        try {
          return (
            !!row.name.trim() &&
            row.name.length <= 80 &&
            row.description.length <= 1000 &&
            toCents(row.price) >= 0
          )
        } catch {
          return false
        }
      })
  async function save() {
    if (!confirmed || !valid || saving) return
    setSaving(true)
    setError('')
    try {
      if (!photosSaved && files.length) {
        const prepared = result?.photos.length
          ? result.photos
          : await Promise.all(files.map(prepareMenuPhoto))
        const photos = prepared.map((p) => p.stored)
        if (CLOUD_ENABLED)
          queryClient.setQueryData(['demo'], await cloudRepository.uploadPhotos(r.id, photos))
        else {
          const saved = await Promise.all(photos.map(photoUrl))
          await update((current) => {
            const restaurant = current.restaurants.find((x) => x.id === r.id)
            if (!restaurant || !canManage(current, restaurant, memberId)) throw new Error('沒有菜單管理權限')
            if ((restaurant.menuPhotos?.length || 0) + saved.length > 4)
              throw new Error('菜單照片已達上限，請重新確認')
            return {
              ...current,
              restaurants: current.restaurants.map((x) =>
                x.id === r.id ? { ...x, menuPhotos: [...(x.menuPhotos || []), ...saved] } : x,
              ),
            }
          }, '已保存原始菜單')
        }
        setPhotosSaved(true)
      }
      await update(
        (current) => importMenu(current, r, memberId, rows),
        `已匯入 ${selected.length} 個品項，現在可以點餐`,
      )
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : '匯入失敗，請重試')
      toast.error('菜單尚未匯入成功，請確認錯誤後重試')
    } finally {
      setSaving(false)
    }
  }
  return (
    <Modal
      open
      onOpenChange={(open) => !open && close()}
      title="照片辨識匯入菜單"
      description="在你的裝置辨識菜單，依分類整批加入點餐選項。"
      wide
    >
      <div className="form-stack">
        <Info tone="neutral">
          優先使用 AI 辨識；未啟用、免費額度用完或服務異常時，會自動使用本機辨識。AI 辨識會將照片傳送至
          OpenAI。請拍攝清楚、完整的菜單。辨識結果可能有誤，請對照照片核對價格與食材說明後匯入；不會自行推測辣度或過敏原。
        </Info>
        {
          <>
            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="menu-camera">拍攝菜單</label>
                <Input
                  disabled={busy || saving}
                  id="menu-camera"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  capture="environment"
                  onChange={(e) => {
                    const files = Array.from(e.target.files || [])
                    e.target.value = ''
                    void recognize(files)
                  }}
                />
              </div>
              <div className="form-field">
                <label htmlFor="menu-photos">選擇菜單照片（最多 4 張）</label>
                <Input
                  disabled={busy || saving}
                  id="menu-photos"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={(e) => {
                    const files = Array.from(e.target.files || [])
                    e.target.value = ''
                    void recognize(files)
                  }}
                />
              </div>
            </div>
            {!!r.menuPhotos?.length && (
              <Button variant="outline" disabled={busy || saving} onClick={() => void existingPhotos()}>
                辨識已上傳菜單（{r.menuPhotos.length} 張）
              </Button>
            )}
          </>
        }
        {!!files.length && (
          <div className="grid grid-cols-2 gap-3">
            {files.map((file, i) => (
              <PhotoPreview key={`${i}-${file.name}-${file.size}-${file.lastModified}`} file={file} />
            ))}
          </div>
        )}
        {busy && (
          <div role="status" className="flex items-center gap-3 rounded-lg bg-muted p-4">
            <LoaderCircle className="animate-spin" />
            {progress}
          </div>
        )}
        {!busy && !!files.length && (
          <Button variant="outline" disabled={saving} onClick={() => void recognize(files, photosSaved)}>
            重新辨識這些照片
          </Button>
        )}
        {!!result?.sources?.length && (
          <ul className="muted-note space-y-1" aria-label="辨識方式">
            {result.sources.map((source) => (
              <li key={source.page}>
                照片 {source.page}：
                {source.engine === 'ai'
                  ? 'AI 辨識'
                  : source.reason
                    ? fallbackMessages[source.reason]
                    : '本機辨識'}
              </li>
            ))}
          </ul>
        )}
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        {!busy && (
          <>
            {!!result && (
              <p className="muted-note">
                找到 {rows.length} 個候選品項，已勾選 {selected.length}{' '}
                個。未辨識到價格的品項請補填；重複品項預設不勾選。原始菜單照片壓縮後會一併保留供參與者查看。單次最多匯入
                200 個品項。
              </p>
            )}
            {!!rows.length && (
              <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={onlyReview} onCheckedChange={(v) => setOnlyReview(!!v)} />
                只看待確認項目（{rows.filter((row) => row.warnings.length || !row.price).length}）
              </label>
            )}
            {[...new Set(visibleRows.map((row) => row.category))].map((category) => (
              <section key={category} className="space-y-3" aria-label={`${category}辨識結果`}>
                <h3 className="font-semibold">
                  {category}（{visibleRows.filter((row) => row.category === category).length}）
                </h3>
                {visibleRows
                  .filter((row) => row.category === category)
                  .map((row) => {
                    const index = rows.indexOf(row)
                    return (
                      <MenuImportRow
                        key={row.id}
                        row={row}
                        photo={result?.photos[row.page - 1]?.original}
                        index={index}
                        onChange={(patch) => edit(row.id, patch)}
                        onRemove={() => {
                          setRows((current) => current.filter((x) => x.id !== row.id))
                          setConfirmed(false)
                        }}
                      />
                    )
                  })}
              </section>
            ))}
            <Button
              variant="outline"
              disabled={saving}
              onClick={() => {
                setRows((current) => [
                  ...current,
                  {
                    id: crypto.randomUUID(),
                    name: '',
                    price: '',
                    category: '其他',
                    description: '',
                    selected: true,
                    warnings: [],
                    source: '',
                    page: 1,
                  },
                ])
                setConfirmed(false)
              }}
            >
              <Plus />
              補充一個品項
            </Button>
            {!!result?.text && (
              <details className="muted-note">
                <summary>查看全部辨識原文</summary>
                <pre className="whitespace-pre-wrap wrap-anywhere">{result.text}</pre>
              </details>
            )}
            {!!rows.length && (
              <label className="flex items-start gap-3 text-sm">
                <Checkbox checked={confirmed} disabled={saving} onCheckedChange={(v) => setConfirmed(!!v)} />
                我已對照照片核對勾選品項的菜名、價格與餐點說明
              </label>
            )}
          </>
        )}
        <div className="form-actions">
          <Button variant="outline" disabled={saving} onClick={close}>
            {busy ? '取消辨識' : '取消'}
          </Button>
          <Button disabled={busy || saving || !valid || !confirmed} onClick={() => void save()}>
            {saving ? '正在匯入…' : `匯入 ${selected.length} 個品項`}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
