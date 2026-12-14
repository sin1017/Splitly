import { useState } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import { Choice } from '@/components/shared'
import { Checkbox } from '@/components/ui/checkbox'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { MenuSourceCrop } from './menu-source-crop'
import { menuCategories } from '../model/menu-categories'
import type { MenuDraft } from '../model/parse-menu'
export function MenuImportRow({
  row,
  photo,
  index,
  onChange,
  onRemove,
}: {
  row: MenuDraft
  photo?: Blob
  index: number
  onChange: (patch: Partial<MenuDraft>) => void
  onRemove: () => void
}) {
  const [expanded, setExpanded] = useState(!row.source || !row.price)
  const prefix = `menu-import-${row.id}`
  return (
    <article className="surface space-y-3">
      <div className="flex items-center justify-between gap-3">
        <label className="flex min-w-0 items-center gap-2 text-sm">
          <Checkbox checked={row.selected} onCheckedChange={(v) => onChange({ selected: !!v })} />
          <span>
            <span className="block break-words font-medium">{row.name || `新增品項 ${index + 1}`}</span>
            <span className="muted-note">
              {row.price ? `${row.price} 元` : '價格待確認'} · 照片 {row.page}
            </span>
          </span>
        </label>
        <div className="flex shrink-0 gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`編輯品項 ${index + 1}`}
            aria-expanded={expanded}
            onClick={() => setExpanded((v) => !v)}
          >
            <Pencil />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`移除品項 ${index + 1}`}
            onClick={onRemove}
          >
            <Trash2 />
          </Button>
        </div>
      </div>
      {!!row.warnings.length && <p className="text-sm text-amber-800">{row.warnings.join('；')}</p>}
      {expanded && (
        <>
          {photo && row.sourceBox && <MenuSourceCrop photo={photo} box={row.sourceBox} />}
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor={prefix + '-name'}>菜名 {index + 1}</label>
              <Input
                id={prefix + '-name'}
                value={row.name}
                maxLength={80}
                onChange={(e) => onChange({ name: e.target.value })}
              />
            </div>
            <div className="form-field">
              <label htmlFor={prefix + '-price'}>價格 {index + 1}（元）</label>
              <Input
                id={prefix + '-price'}
                value={row.price}
                inputMode="decimal"
                placeholder="待核對"
                onChange={(e) => onChange({ price: e.target.value })}
              />
            </div>
          </div>
          <Choice
            label={`分類 ${index + 1}`}
            value={row.category}
            onChange={(category) => onChange({ category })}
            options={[...new Set([...menuCategories, row.category])].map((value) => ({
              value,
              label: value,
            }))}
          />
          <div className="form-field">
            <label htmlFor={prefix + '-description'}>餐點說明／注意事項 {index + 1}</label>
            <Textarea
              id={prefix + '-description'}
              value={row.description}
              maxLength={1000}
              onChange={(e) => onChange({ description: e.target.value })}
            />
          </div>
          <details className="text-sm text-muted-foreground">
            <summary>辨識原文</summary>
            <p className="whitespace-pre-wrap wrap-anywhere">{row.source || '手動補充'}</p>
          </details>
        </>
      )}
    </article>
  )
}
