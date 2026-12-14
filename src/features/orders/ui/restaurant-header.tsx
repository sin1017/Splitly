import { AvatarStack, Status } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { canManage, restaurantTotal, shortDate, type Restaurant } from '@/lib/domain'
import { canEditRestaurantExpense } from '@/lib/expense-management'
import { useApp } from '@/lib/use-app'
import {
  ClipboardList,
  FileCheck2,
  History,
  Image,
  LockKeyhole,
  LockKeyholeOpen,
  Settings2,
  Utensils,
} from 'lucide-react'
export function RestaurantHeader({
  restaurant: r,
  setMenuView,
  setSettings,
  setSummary,
  setBilling,
  setLog,
  setLock,
  changeRound,
}: {
  restaurant: Restaurant
  changeRound: (reopen: boolean) => Promise<void>
  setMenuView: (open: boolean) => void
  setSettings: (open: boolean) => void
  setSummary: (open: boolean) => void
  setBilling: (open: boolean) => void
  setLog: (open: boolean) => void
  setLock: (open: boolean) => void
}) {
  const { data, memberId, pending } = useApp()
  const manager = canManage(data, r, memberId)
  const subtotal = restaurantTotal(data, r.id)
  const billed = data.expenses.find((e) => e.restaurantId === r.id && e.activityId === r.activityId)
  return (
    <section className="surface pt-[23px] pb-[15px] px-[25px] mb-5 max-md:pt-5 max-md:pb-3.5 max-md:px-4.5">
      <div className="flex gap-4 items-center max-md:gap-[13px] max-md:flex-wrap [&>div]:flex-1 [&>div]:min-w-0 max-[375px]:[&>div]:min-w-[145px] min-[375px]:max-md:[&>div]:min-w-45 [&_p]:text-sm [&_p]:text-[#6a7c65] [&_p]:mt-2 max-md:[&_p]:text-[0.8125rem] max-md:[&_p]:leading-[1.8] [&>button]:text-sm max-[1001px]:[&>button]:px-3 max-md:[&>button]:w-full max-md:[&>button]:min-h-10 max-md:[&>button]:mt-[3px]">
        <span className="size-13.5 bg-[#f2f3e7] text-[#a0a268] rounded-[12px] grid place-items-center shrink-0 max-md:w-10.5 max-md:h-[45px] max-md:rounded-[10px] [&>svg]:size-[27px] [&>svg]:stroke-[1.5] max-md:[&>svg]:size-[23px]">
          <Utensils />
        </span>
        <div>
          <div className="flex items-center gap-3 flex-wrap max-[375px]:gap-1.5 min-[375px]:max-md:gap-2 [&>h2]:text-xl max-[375px]:[&_h2]:text-base min-[375px]:max-md:[&_h2]:text-[1.15rem] max-md:[&_.status-badge]:text-[0.625rem] max-md:[&_.status-badge]:py-[5px] max-md:[&_.status-badge]:px-[7px]">
            <h2>{r.name}</h2>
            <Status tone={r.locked ? 'neutral' : 'green'}>
              {r.locked ? '暫停點餐' : `第 ${r.round} 輪${r.round > 1 ? '加點' : '點餐'}中`}
            </Status>
            {billed && <Status tone="green">已核算入帳</Status>}
          </div>
          <p>
            {shortDate(r.date)} · {r.memberIds.length} 人參與 ·{' '}
            {r.serviceRate ? `${r.serviceRate}% 服務費` : '無服務費'}
          </p>
        </div>
        <Button variant="outline" onClick={() => setMenuView(true)}>
          <Image />
          原始菜單
        </Button>
      </div>
      <div className="flex justify-between gap-[15px] items-center border-t border-solid border-t-[#eef1e8] pt-[15px] mt-5 flex-wrap max-md:gap-[17px] max-md:items-stretch max-md:flex-col">
        <div className="flex gap-2.5 items-center max-md:gap-[9px] max-md:flex-wrap [&>span]:text-sm [&>span]:text-[#6a7c65] max-md:[&>span]:text-[0.8125rem] max-md:[&>span]:max-w-none md:max-[1201px]:[&>span]:max-w-50">
          <AvatarStack ids={r.memberIds} />
          <span>
            {r.creatorId === memberId ? '我' : data.members.find((m) => m.id === r.creatorId)?.name}建立 ·{' '}
            {r.payerId
              ? (r.payerId === memberId ? '我' : data.members.find((m) => m.id === r.payerId)?.name) + '代付'
              : '代付者待確認'}
          </span>
        </div>
        <div className="flex gap-[3px] flex-wrap max-md:grid max-md:gap-1.5 max-md:grid-cols-4 md:max-[1201px]:gap-px [&>[data-slot='button']]:py-2 [&>[data-slot='button']]:px-[9px] [&>[data-slot='button']]:text-sm [&>[data-slot='button']]:min-h-10 max-md:[&>[data-slot='button']]:py-1.5 max-md:[&>[data-slot='button']]:px-[5px] max-md:[&>[data-slot='button']]:text-xs max-md:[&>[data-slot='button']]:gap-[5px] [&_svg]:size-3.5 max-md:[&>button:last-child]:col-span-full max-md:[&>button:last-child]:text-sm max-md:[&>button:last-child]:min-h-[43px]">
          {manager && (
            <>
              <Button variant="ghost" onClick={() => setSettings(true)}>
                <Settings2 />
                設定
              </Button>
              <Button variant="ghost" onClick={() => setSummary(true)}>
                <ClipboardList />
                大家的點餐
              </Button>
              <Button
                variant="ghost"
                onClick={() => setBilling(true)}
                disabled={
                  !r.locked || !subtotal || !!(billed && !canEditRestaurantExpense(data, billed, memberId))
                }
              >
                <FileCheck2 />
                {billed ? '重新核算' : '核算入帳'}
              </Button>
            </>
          )}
          <Button variant="ghost" onClick={() => setLog(true)}>
            <History />
            紀錄
          </Button>
          {manager && (
            <Button
              variant={r.locked ? 'default' : 'outline'}
              onClick={() => (r.locked ? void changeRound(true) : setLock(true))}
              disabled={pending}
            >
              {r.locked ? <LockKeyholeOpen /> : <LockKeyhole />}
              {r.locked ? '開放加點' : '鎖定點餐'}
            </Button>
          )}
        </div>
      </div>
    </section>
  )
}
