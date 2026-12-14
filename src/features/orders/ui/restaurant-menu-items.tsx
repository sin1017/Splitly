import { useState } from 'react'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import type { MenuItem, Order, Restaurant } from '@/lib/domain'
import { MenuItemCard } from './menu-item-card'
export function RestaurantMenuItems({
  menu,
  ...props
}: {
  menu: MenuItem[]
  restaurant: Restaurant
  manager: boolean
  memberId: string
  setMenuEdit: (item: MenuItem | 'new' | null) => void
  setEditing: (value: { item: MenuItem; order?: Order } | null) => void
}) {
  const [chosen, setChosen] = useState('all')
  const category = (item: MenuItem) => item.category.trim() || '其他'
  const categories = [...new Set(menu.map(category))]
  const hasRecognizedCategories = menu.some(
    (item) => item.recognizedCategory && !['其他', '未分類'].includes(category(item)),
  )
  const groups = [
    { value: 'all', label: '全部', items: menu },
    ...categories.map((name) => ({
      value: `category:${name}`,
      label: name,
      items: menu.filter((item) => category(item) === name),
    })),
  ]
  const value = groups.some((group) => group.value === chosen) ? chosen : 'all'
  const grid = (items: MenuItem[]) => (
    <div
      role="region"
      aria-label="菜單品項列表"
      tabIndex={0}
      className="max-h-[min(60dvh,40rem)] overflow-y-auto overscroll-y-contain rounded-lg p-1 [scrollbar-gutter:stable] focus-visible:outline-2 focus-visible:outline-ring"
    >
      <div className="grid grid-cols-2 gap-4 max-[375px]:grid-cols-1 max-[1201px]:gap-3">
        {items.map((item) => (
          <MenuItemCard key={item.id} item={item} {...props} />
        ))}
      </div>
    </div>
  )
  if (!hasRecognizedCategories) return grid(menu)
  return (
    <Tabs value={value} onValueChange={(next) => setChosen(String(next))} className="min-w-0 gap-4">
      <div className="max-w-full overflow-x-auto pb-1">
        <TabsList aria-label="餐點分類" className="h-auto min-h-11 w-max justify-start gap-1">
          {groups.map((group) => (
            <TabsTrigger key={group.value} value={group.value} className="min-h-11 flex-none px-4 text-base">
              {group.label}（{group.items.length}）
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      {groups.map((group) => (
        <TabsContent key={group.value} value={group.value}>
          {grid(group.items)}
        </TabsContent>
      ))}
    </Tabs>
  )
}
