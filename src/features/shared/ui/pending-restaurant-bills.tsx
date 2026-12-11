import { canManage, money } from '@/lib/domain'
import { pendingRestaurantBills } from '@/lib/restaurant-billing'
import { useApp } from '@/lib/use-app'
import { Link } from '@tanstack/react-router'

export function PendingRestaurantBills() {
  const { data, activityId, memberId } = useApp()
  const bills = pendingRestaurantBills(data, activityId)
  if (!bills.length) return null
  return (
    <section
      className="my-5 rounded-xl border border-amber-200 bg-amber-50 p-4 md:p-5"
      aria-label="待核算餐廳"
    >
      <h2 className="text-base font-semibold text-amber-950">待核算餐廳（尚未計入總費用）</h2>
      <p className="mt-1 text-sm text-amber-900">
        餐點已送出，但還沒有正式入帳。請由主揪或餐廳建立者鎖定點餐，再核對實付總額及代付者，確認入帳後才會更新總表與結算。
      </p>
      <ul className="mt-3 divide-y divide-amber-200">
        {bills.map(({ restaurant, total }) => (
          <li key={restaurant.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <h3 className="break-words text-sm font-semibold text-amber-950">{restaurant.name}</h3>
              <p className="text-sm text-amber-900">
                已送出餐點預估 {money(total)}（含服務費）・{restaurant.locked ? '待核算入帳' : '請先鎖定點餐'}
              </p>
            </div>
            <Link
              to="/orders"
              search={{ restaurant: restaurant.id }}
              className="inline-flex min-h-11 items-center rounded-lg border border-amber-300 bg-white px-3 text-sm font-medium text-amber-950 hover:bg-amber-100"
            >
              {canManage(data, restaurant, memberId) ? '前往餐廳核算' : '查看餐廳點餐'}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
