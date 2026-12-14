import { expect, it } from 'vitest'
import { createSeed } from '@/mocks/seed'
import { restoreMenuCategories } from '../model/restore-menu-categories'
it('uses same-restaurant import evidence without upgrading manual, explicitly unclassified or unrelated items', () => {
  const data = createSeed(),
    base = data.menu[0],
    r = data.restaurants[0]
  const imported = { ...base, restaurantId: r.id, name: '魚片', price: 12000, category: '海鮮' }
  delete imported.recognizedCategory
  const manual = { ...imported, id: 'manual', name: '米飯' }
  const explicit = { ...imported, id: 'explicit', recognizedCategory: false }
  const unknown = { ...imported, id: 'unknown', category: '其他' }
  const unrelated = { ...imported, id: 'unrelated', restaurantId: 'other' }
  const changedPrice = { ...imported, id: 'changed', price: 13000 }
  const audit = {
    id: 'import',
    restaurantId: r.id,
    actorId: r.creatorId,
    time: '2026-12-14T00:00:00Z',
    action: '匯入辨識菜單',
    before: '',
    after: '小菜・30 元・無餐點說明；魚片・120 元・無餐點說明',
    reason: '',
  }
  const original = [imported, manual, explicit, unknown, unrelated, changedPrice]
  const result = restoreMenuCategories(original, [audit])
  expect(result[0].recognizedCategory).toBe(true)
  expect(result.slice(1)).toEqual(original.slice(1))
  expect(imported.recognizedCategory).toBeUndefined()
  expect(
    restoreMenuCategories([imported], [{ ...audit, action: '新增菜單品項' }])[0].recognizedCategory,
  ).toBeUndefined()
})
