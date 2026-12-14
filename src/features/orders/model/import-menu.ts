import { canManage, toCents, type Data, type MenuItem, type Restaurant } from '@/lib/domain'
import { auditEntry } from './order-audit'
import type { MenuDraft } from './parse-menu'
export function importMenu(data: Data, restaurant: Restaurant, actor: string, drafts: MenuDraft[]): Data {
  const current = data.restaurants.find((r) => r.id === restaurant.id)
  if (!current || !canManage(data, current, actor)) throw new Error('只有餐廳建立者與主揪可以匯入菜單')
  const selected = drafts.filter((row) => row.selected)
  if (!selected.length) throw new Error('請至少選擇一個品項')
  if (selected.length > 200) throw new Error('每次最多匯入 200 個品項')
  const items: MenuItem[] = selected.map((row) => {
    const name = row.name.trim(),
      description = row.description.trim(),
      price = toCents(row.price)
    if (!name || name.length > 80 || description.length > 1000)
      throw new Error('請確認品項名稱與餐點說明的長度')
    return {
      id: crypto.randomUUID(),
      restaurantId: current.id,
      name,
      price,
      category: row.category,
      recognizedCategory: row.recognizedCategory === true && row.category !== '其他',
      description,
      drink: row.category === '飲料',
      available: true,
    }
  })
  return {
    ...data,
    menu: [...data.menu, ...items],
    audit: [
      auditEntry(
        current.id,
        actor,
        '匯入辨識菜單',
        '原有 ' + data.menu.filter((m) => m.restaurantId === current.id).length + ' 個品項',
        items.map((m) => `${m.name}・${m.price / 100} 元・${m.description || '無餐點說明'}`).join('；'),
        '已人工核對辨識結果',
      ),
      ...data.audit,
    ],
  }
}
export function markDuplicates(rows: MenuDraft[], existing: MenuItem[]) {
  const seen = new Set(existing.map((m) => `${m.name.trim()}|${m.price}`))
  return rows.map((row) => {
    let price: number
    try {
      price = toCents(row.price)
    } catch {
      return row
    }
    const key = `${row.name.trim()}|${price}`,
      duplicate = seen.has(key)
    seen.add(key)
    return duplicate
      ? { ...row, selected: false, warnings: [...row.warnings, '已有相同菜名與價格，預設不重複匯入'] }
      : row
  })
}
