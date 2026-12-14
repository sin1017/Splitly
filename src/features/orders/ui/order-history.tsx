import { useMemberName } from '@/lib/use-member-name'
import { Empty, Modal } from '@/components/shared'
import { type Restaurant } from '@/lib/domain'
import { useApp } from '@/lib/use-app'
import { History } from 'lucide-react'
export function OrderHistory({
  restaurant: r,
  open,
  onOpenChange,
}: {
  restaurant: Restaurant
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const displayMemberName = useMemberName()
  const { data } = useApp()
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="每一次修改，都有跡可循。"
      description="餐廳設定、點餐、鎖定與取消的異動紀錄。"
      wide
    >
      <div className="flex flex-col gap-[25px] [&>article]:relative [&>article]:ml-[7px] [&>article]:pl-[23px] [&>article]:border-l [&>article]:border-solid [&>article]:border-l-[#dfe8d5] [&>article>p]:text-xs [&>article>p]:text-[#98a782] [&>article>p]:mt-[7px] max-md:[&>article>p]:text-sm">
        {data.audit
          .filter((a) => a.restaurantId === r.id)
          .map((a) => (
            <article key={a.id}>
              <span className="absolute size-[9px] left-[-5px] top-1 bg-[#9fba88] border-2 border-solid border-t-white border-r-white border-b-white border-l-white rounded-full" />
              <div className="flex justify-between gap-2.5 flex-wrap [&_strong]:text-sm max-md:[&_strong]:text-base [&>span]:text-[0.65rem] [&>span]:text-[#a2af90] max-md:[&>span]:text-xs">
                <strong>{a.action}</strong>
                <span>
                  {new Date(a.time).toLocaleString('zh-TW', {
                    timeZone: 'Asia/Taipei',
                    month: '2-digit',
                    day: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              <p>
                {displayMemberName(a.actorId)} · {a.reason}
              </p>
              <div className="grid grid-cols-[48px_1fr] gap-2.5 mt-[13px] p-[13px] bg-[#f6f9f1] rounded-[8px] text-xs text-[#8da076] wrap-anywhere max-md:grid-cols-[52px_1fr] max-md:text-[0.8125rem] max-md:leading-[1.8] [&>span]:text-[#aab895] [&>p]:leading-[1.6]">
                <span>修改前</span>
                <p>{a.before}</p>
                <span>修改後</span>
                <p>{a.after}</p>
              </div>
            </article>
          ))}
        {!data.audit.some((a) => a.restaurantId === r.id) && (
          <Empty
            icon={History}
            title="還沒有異動紀錄"
            description="送出、鎖定或修正點餐後，紀錄會出現在這裡。"
          />
        )}
      </div>
    </Modal>
  )
}
