import { expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RestaurantMenuItems } from '../ui/restaurant-menu-items'
import { createSeed } from '@/mocks/seed'
import type { MenuItem } from '@/lib/domain'
const restaurant = createSeed().restaurants[0]
const make = (name: string, category: string, recognizedCategory = false): MenuItem => ({
  id: name,
  restaurantId: restaurant.id,
  name,
  category,
  recognizedCategory,
  price: 10000,
  drink: false,
  available: true,
})
const props = {
  restaurant,
  manager: true,
  memberId: restaurant.creatorId,
  setMenuEdit: vi.fn(),
  setEditing: vi.fn(),
}
it('keeps the original flat list for manual or unclassified menus', () => {
  const { rerender } = render(
    <RestaurantMenuItems {...props} menu={[make('手動主食', '主食'), make('手動飲料', '飲料')]} />,
  )
  expect(screen.queryByRole('tablist')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: '點選手動主食' })).toBeInTheDocument()
  rerender(<RestaurantMenuItems {...props} menu={[make('未分類餐點', '其他', true)]} />)
  expect(screen.queryByRole('tablist')).not.toBeInTheDocument()
})
it('filters recognized categories, retains unclassified items and defaults back to all if a category disappears', async () => {
  const user = userEvent.setup(),
    menu = [make('魚片', '海鮮', true), make('米飯', '主食', true), make('另加小菜', '其他')]
  const { rerender } = render(<RestaurantMenuItems {...props} menu={menu} />)
  expect(screen.getByRole('tablist', { name: '餐點分類' })).toBeInTheDocument()
  await user.click(screen.getByRole('tab', { name: '海鮮（1）' }))
  expect(screen.getByRole('button', { name: '點選魚片' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '點選米飯' })).not.toBeInTheDocument()
  await user.click(screen.getByRole('tab', { name: '其他（1）' }))
  expect(screen.getByRole('button', { name: '點選另加小菜' })).toBeInTheDocument()
  rerender(<RestaurantMenuItems {...props} menu={menu.slice(0, 2)} />)
  expect(screen.getByRole('tab', { name: '全部（2）' })).toHaveAttribute('aria-selected', 'true')
  expect(screen.getByRole('button', { name: '點選魚片' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '點選米飯' })).toBeInTheDocument()
})

it('restores category tabs for an older photo import after reloading its saved ledger', async () => {
  const { AppContext } = await import('@/lib/use-app')
  const { ledgerSchema } = await import('@/shared/ledger-schema')
  const { RestaurantMenu } = await import('../ui/restaurant-menu')
  const data = createSeed()
  const legacy = { ...make('鴻禧菇', '菇類'), price: 12000 }
  delete legacy.recognizedCategory
  data.menu = [legacy]
  data.audit = [
    {
      id: 'old-import',
      restaurantId: restaurant.id,
      actorId: restaurant.creatorId,
      time: '2026-12-14T00:00:00.000Z',
      action: '匯入辨識菜單',
      before: '原有 0 個品項',
      after: '鴻禧菇・120 元・無餐點說明',
      reason: '已人工核對辨識結果',
    },
  ]
  const restored = ledgerSchema.parse(JSON.parse(JSON.stringify(data)))
  render(
    <AppContext.Provider
      value={{
        data: restored,
        memberId: restaurant.creatorId,
        setMemberId: vi.fn(),
        activityId: restaurant.activityId,
        setActivityId: vi.fn(),
        update: vi.fn(),
        pending: false,
        reset: vi.fn(),
      }}
    >
      <RestaurantMenu
        restaurant={restaurant}
        setImporting={vi.fn()}
        setMenuEdit={vi.fn()}
        setEditing={vi.fn()}
      />
    </AppContext.Provider>,
  )
  expect(screen.getByRole('tab', { name: '菇類（1）' })).toBeInTheDocument()
})
