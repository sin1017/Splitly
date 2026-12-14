import type { Audit, MenuItem } from '@/lib/domain'

/** Old photo imports saved categories before recognizedCategory existed. */
export function restoreMenuCategories(menu: MenuItem[], audit: Audit[]): MenuItem[] {
  const imports = audit.filter((entry) => entry.action === '匯入辨識菜單')
  return menu.map((item) => {
    if (
      item.recognizedCategory !== undefined ||
      !item.category.trim() ||
      ['其他', '未分類'].includes(item.category.trim())
    )
      return item
    const prefix = `${item.name}・${item.price / 100} 元・`
    const imported = imports.some(
      (entry) =>
        entry.restaurantId === item.restaurantId &&
        (entry.after.startsWith(prefix) || entry.after.includes(`；${prefix}`)),
    )
    return imported ? { ...item, recognizedCategory: true } : item
  })
}
