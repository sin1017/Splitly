import { Empty, PageHeading } from '@/components/shared'
import { NewButton } from '@/features/shared'
import { shortDate } from '@/lib/domain'
import { useApp } from '@/lib/use-app'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { Coffee, LockKeyhole, Utensils } from 'lucide-react'
import { RestaurantOrders } from './ui'

export function OrdersPage() {
  const { data, activityId } = useApp(),
    navigate = useNavigate()
  const search = useSearch({ strict: false }) as { restaurant?: string }
  const restaurants = data.restaurants.filter((r) => r.activityId === activityId)
  const selected = restaurants.find((r) => r.id === search.restaurant) || restaurants[0]
  return (
    <>
      <PageHeading
        title="今天吃什麼"
        action={<NewButton />}
      />
      {restaurants.length ? (
        <>
          <div
            className="flex gap-3 flex-wrap mb-5.5 max-md:grid max-md:gap-2.5 max-md:grid-cols-2 [&>button]:flex [&>button]:items-center [&>button]:gap-[11px] [&>button]:border [&>button]:border-solid [&>button]:border-t-border [&>button]:border-r-border [&>button]:border-b-border [&>button]:border-l-border [&>button]:bg-white [&>button]:rounded-[10px] [&>button]:py-3.5 [&>button]:px-[17px] [&>button]:min-w-52.5 [&>button]:text-left [&>button]:text-[0.9375rem] [&>button]:text-[#819077] max-md:[&>button]:gap-[9px] max-md:[&>button]:py-3 max-md:[&>button]:px-[11px] max-md:[&>button]:min-w-0 max-md:[&>button]:text-[0.8125rem] [&>button.active]:border-[#9bc0a3] [&>button.active]:bg-[#f0f7ef] [&>button.active]:text-[#447c4b] [&>button>span:nth-child(2)]:flex-1 [&_small]:block [&_small]:text-[0.8125rem] [&_small]:text-[#6d825f] [&_small]:mt-[5px] max-md:[&_small]:text-[0.6875rem] max-md:[&_small]:leading-[1.8] max-md:[&>button>svg]:size-[13px]"
            aria-label="選擇餐廳"
          >
            {restaurants.map((r) => (
              <button
                key={r.id}
                className={r.id === selected.id ? 'active' : ''}
                onClick={() => void navigate({ to: '/orders', search: { restaurant: r.id } })}
              >
                <span className="grid place-items-center size-8.5 bg-[#eef3e9] rounded-[8px] max-md:hidden [&_svg]:size-[17px]">
                  {r.title.includes('飲料') ? <Coffee /> : <Utensils />}
                </span>
                <span>
                  {r.name}
                  <small>
                    {shortDate(r.date)} · {r.title}
                  </small>
                </span>
                {r.locked ? (
                  <LockKeyhole className="size-4" />
                ) : (
                  <span className="size-1.5 bg-[#7fa778] rounded-full ml-2.5 max-md:size-[5px] max-md:ml-0" />
                )}
              </button>
            ))}
          </div>
          <RestaurantOrders key={selected.id} restaurant={selected} />
        </>
      ) : (
        <div className="surface">
          <Empty
            icon={Utensils}
            title="想吃什麼呢？"
            description="發起點餐，加入店家菜單。"
            action={<NewButton compact />}
          />
        </div>
      )}
    </>
  )
}
