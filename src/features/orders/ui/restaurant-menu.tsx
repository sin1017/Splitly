import { restoreMenuCategories } from '../model/restore-menu-categories'
import { RestaurantMenuItems } from './restaurant-menu-items'
import { Empty } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { canManage, type MenuItem, type Order, type Restaurant } from '@/lib/domain'
import { useApp } from '@/lib/use-app'
import { Image, Plus, Utensils } from 'lucide-react'
export function RestaurantMenu({
  restaurant: r,
  setImporting,
  setMenuEdit,
  setEditing,
}: {
  restaurant: Restaurant
  setImporting: (open: boolean) => void
  setMenuEdit: (item: MenuItem | 'new' | null) => void
  setEditing: (value: { item: MenuItem; order?: Order } | null) => void
}) {
  const { data, memberId } = useApp()
  const manager = canManage(data, r, memberId)
  const menu = restoreMenuCategories(
    data.menu.filter((i) => i.restaurantId === r.id),
    data.audit,
  )
  return (
    <section>
      <div className="flex justify-between items-center gap-2.5 flex-wrap mt-0 mb-5 mx-0 max-md:gap-[13px] max-md:mb-[17px]">
        <h2>菜單品項</h2>
        {manager && (
          <div className="flex items-center gap-[5px] max-md:gap-1.5 [&_[data-slot='button']]:text-[0.7rem] [&_[data-slot='button']]:min-h-8.5 [&_[data-slot='button']]:px-[9px] max-md:[&_[data-slot='button']]:text-xs max-md:[&_[data-slot='button']]:min-h-9.5 [&_svg]:size-[13px] [&>[data-slot='button']]:text-sm max-md:[&>[data-slot='button']]:text-xs">
            <Button variant="ghost" onClick={() => setImporting(true)}>
              <Image />
              匯入菜單
            </Button>
            <Button variant="outline" onClick={() => setMenuEdit('new')}>
              <Plus />
              品項
            </Button>
          </div>
        )}
      </div>
      <RestaurantMenuItems
        key={r.id}
        menu={menu}
        restaurant={r}
        manager={manager}
        memberId={memberId}
        setMenuEdit={setMenuEdit}
        setEditing={setEditing}
      />
      {!menu.length && (
        <div className="surface">
          <Empty
            icon={Utensils}
            title="先把菜單放進來"
            description="可拍攝菜單匯入餐點，或手動新增品項。"
            action={
              manager && (
                <Button onClick={() => setMenuEdit('new')}>
                  <Plus />
                  新增餐點
                </Button>
              )
            }
          />
        </div>
      )}
    </section>
  )
}
