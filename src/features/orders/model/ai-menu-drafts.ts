import { normalizeMenuText, type MenuDraft } from './parse-menu'
import type { MenuAiItem } from '@/shared/menu-recognition-schema'
export function aiMenuDrafts(items: MenuAiItem[], page: number): MenuDraft[] {
  return items.map((item) => {
    const warnings: string[] = []
    if (item.price === null) warnings.push('未辨識到單一價格，請補填')
    if (item.uncertain || item.warning.trim())
      warnings.push(item.warning.trim() || 'AI 無法確認此品項，請對照照片')
    const detected = item.category ? normalizeMenuText(item.category) : ''
    const category = detected || '其他'
    return {
      id: crypto.randomUUID(),
      name: normalizeMenuText(item.name),
      price: item.price === null ? '' : String(item.price),
      category,
      recognizedCategory: !!detected && !['其他', '未分類'].includes(category),
      description: normalizeMenuText(item.description),
      selected: !warnings.length,
      warnings,
      source: `${item.name} ${item.price ?? '未辨識價格'}${item.description ? '\n' + item.description : ''}`,
      page,
    }
  })
}
