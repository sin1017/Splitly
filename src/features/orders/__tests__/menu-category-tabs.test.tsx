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
