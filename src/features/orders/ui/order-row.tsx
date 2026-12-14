import { useMemberName } from '@/lib/use-member-name'
import { Avatar, Status } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { canEditOrder, canManage, money, orderTotal, type Order, type Restaurant } from '@/lib/domain'
import { useApp } from '@/lib/use-app'
import { LockKeyhole, Pencil, Trash2 } from 'lucide-react'
export function OrderRow({
  order: o,
  restaurant: r,
  onEdit,
  onCancel,
}: {
  order: Order
  restaurant: Restaurant
  onEdit: (order: Order) => void
  onCancel: (order: Order) => void
}) {
  const displayMemberName = useMemberName()
  const { data, memberId } = useApp()
  const manager = canManage(data, r, memberId)
  const owner = data.members.find((m) => m.id === o.ownerId),
    editable = canEditOrder(data, r, o, memberId)
  return (
    <article
      className={
        'py-5 px-0 border-b border-solid border-b-[#edf1e5] max-md:py-[23px] [&.cancelled]:opacity-65 ' +
        (o.cancelled ? 'cancelled' : '')
      }
      key={o.id}
    >
      <div className="flex justify-between items-start gap-2.5 [&_h3]:text-base max-md:[&_h3]:leading-[1.6] [&_h3>span]:ml-[7px] [&_h3>span]:text-[#a9b397] [&_h3>span]:text-xs [&_h3>span]:font-normal max-md:[&_h3>span]:text-sm [&_p]:flex [&_p]:gap-1.5 [&_p]:items-center [&_p]:mt-[9px] [&_p]:text-[#6f835f] [&_p]:text-[0.8125rem] max-md:[&_p]:mt-[11px] [&_.member-avatar]:size-[21px] [&_.member-avatar]:text-[0.6rem] max-md:[&_.member-avatar]:size-[25px] max-md:[&_.member-avatar]:text-[0.6875rem] [&_.status-badge]:text-[0.6rem] [&_.status-badge]:py-1 [&_.status-badge]:px-1.5 max-md:[&_.status-badge]:text-[0.6875rem]">
        <div>
          <h3>
            {o.name}
            <span>× {o.quantity}</span>
          </h3>
          <p>
            <Avatar member={owner} small />
            {owner?.name} · 第 {o.round} 輪
          </p>
        </div>
        <Status tone={o.cancelled ? 'red' : o.frozen ? 'neutral' : o.submitted ? 'green' : 'amber'}>
          {o.cancelled ? '已取消' : o.frozen ? '已鎖定' : o.submitted ? '已送出' : '草稿'}
        </Status>
      </div>
      <p className="text-sm text-[#6a7c65] leading-[1.9] mt-[11px] mb-[9px] mx-0 wrap-anywhere max-md:my-3.5">
        {o.sugar && `${o.sugar} / ${o.ice} · `}
        {o.participantIds.length === 1
          ? '個人獨享'
          : `共享：${o.participantIds.map((id) => displayMemberName(id)).join('、')}`}
        {o.note && (
          <>
            <br />
            備註：{o.note}
          </>
        )}
      </p>
      <div className="flex items-center justify-between gap-2.5 [&>strong]:text-base [&>strong]:text-[#728b5a] [&>div]:flex [&>div]:gap-0 [&_button]:text-[0.8125rem] [&_button]:min-h-9! [&_button]:py-1! [&_button]:px-[7px]! [&_button]:text-[#9dae85] max-md:[&_button]:py-[7px]! max-md:[&_button]:px-2.5! [&_button_svg]:size-3 max-md:[&_button_svg]:size-4">
        <strong>{money(orderTotal(o))}</strong>
        {editable && (
          <div>
            <Button variant="ghost" aria-label={`編輯${o.name}`} onClick={() => onEdit(o)}>
              <Pencil />
              編輯
            </Button>
            <Button variant="ghost" aria-label={`取消${o.name}`} onClick={() => onCancel(o)}>
              <Trash2 />
            </Button>
          </div>
        )}
        {o.frozen && !manager && !o.cancelled && (
          <span className="flex items-center gap-1 text-[#b2bd9d] text-[0.6rem] max-md:gap-[5px] max-md:text-[0.6875rem] [&_svg]:size-[11px] max-md:[&>svg]:size-[13px]">
            <LockKeyhole />
            原單已固定
          </span>
        )}
      </div>
    </article>
  )
}
