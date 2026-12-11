import { Empty } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { canManage, money, type MenuItem, type Order, type Restaurant } from '@/lib/domain'
import { useApp } from '@/lib/use-app'
import { Image, Pencil, Plus, Utensils } from 'lucide-react'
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
  const menu = data.menu.filter((i) => i.restaurantId === r.id)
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
      <div className="grid grid-cols-2 gap-4 max-[375px]:grid-cols-1 max-[1201px]:gap-3">
        {menu.map((item) => (
          <article
            className={
              'panel-frame rounded-[12px] py-4.5 px-[19px] bg-white max-md:rounded-[11px] max-[375px]:px-4.5 min-[375px]:max-[1201px]:py-4 min-[375px]:max-[1201px]:px-3.5 [&_h3]:text-[0.975rem] max-md:[&_h3]:text-[0.95rem] max-md:[&_h3]:leading-[1.7] [&_p]:text-sm [&_p]:text-[#6a7c65] [&_p]:mt-[7px] [&_p]:leading-[1.7] max-md:[&_p]:text-[0.8125rem] max-md:[&_p]:leading-[1.9] [&.unavailable]:opacity-60 ' +
              (!item.available ? 'unavailable' : '')
            }
            key={item.id}
          >
            <div className="flex items-center justify-between gap-2.5 min-h-[27px] mb-[9px] [&>button]:w-7 [&>button]:min-h-7! [&>button]:p-[5px]! [&>button]:text-[#b1bda0] max-md:[&>button]:w-8 max-md:[&>button]:min-h-8! [&>button>svg]:size-[13px] max-md:[&>button>svg]:size-3.5">
              <span className="text-xs tracking-[0.05em] text-[#7a8d6a]">{item.category}</span>
              {manager && (
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`編輯${item.name}品項`}
                  onClick={() => setMenuEdit(item)}
                >
                  <Pencil />
                </Button>
              )}
            </div>
            <h3>{item.name}</h3>
            <p>
              {item.drink
                ? '可選糖冰・可填特殊要求'
                : item.category === '一起分享'
                  ? '好東西，和朋友一起分享'
                  : '個人獨享或指定成員共享'}
            </p>
            <div className="flex items-center justify-between gap-2 mt-[23px] max-md:gap-2.5 max-md:mt-5 max-[375px]:flex-row min-[375px]:max-md:items-start min-[375px]:max-md:flex-col [&>strong]:text-base [&>strong]:font-[550] [&>strong]:text-[#5e7c4e] [&>strong]:whitespace-nowrap max-md:[&>strong]:text-[1.1rem] [&>[data-slot='button']]:min-h-8.5 [&>[data-slot='button']]:text-sm [&>[data-slot='button']]:px-2.5 [&>[data-slot='button']]:text-[#81966a] [&>button_svg]:size-[13px] max-[375px]:[&>button]:w-auto max-md:[&>button]:min-h-10! max-md:[&>button]:text-[0.8125rem]! max-md:[&>button]:gap-[7px] max-[375px]:[&>button]:min-w-[105px] min-[375px]:max-md:[&>button]:w-full max-md:[&>button>svg]:size-[15px]">
              <strong>{money(item.price)}</strong>
              <Button
                variant="outline"
                aria-label={`點選${item.name}`}
                onClick={() => setEditing({ item })}
                disabled={!item.available || r.locked || !r.memberIds.includes(memberId)}
              >
                <Plus />
                {item.available ? '' : '已售完'}
              </Button>
            </div>
          </article>
        ))}
      </div>
      {!menu.length && (
        <div className="surface">
          <Empty
            icon={Utensils}
            title="先把菜單放進來"
            description="這個階段可手動新增品項，或使用示範資料進行 UI 調整。"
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
