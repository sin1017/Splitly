import { Avatar, Empty, Info, PageHeading, SectionHeading, Status } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { methodNames } from '@/features/settlement/model/payment-methods'
import { PendingRestaurantBills } from '@/features/shared'
import {
  balances,
  confirmPayment,
  money,
  transfers,
  undoPayment,
  type Payment,
  type Transfer,
} from '@/lib/domain'
import { useApp } from '@/lib/use-app'
import { cashFlowClass } from '@/lib/utils'
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  CircleCheck,
  Clock3,
  Settings2,
  ShieldCheck,
  Wallet,
} from 'lucide-react'
import { useState } from 'react'
import { CollectionSettings, PaymentForm } from './ui'

export function SettlementPage() {
  const { data, activityId, memberId, update, pending } = useApp()
  const [settings, setSettings] = useState(false),
    [payment, setPayment] = useState<{ transfer: Transfer; receive: boolean } | null>(null)
  const rows = balances(data, activityId),
    mine = rows.find((r) => r.memberId === memberId),
    plan = transfers(rows),
    reported = data.payments.filter((p) => p.activityId === activityId && p.status === 'reported'),
    confirmed = data.payments.filter((p) => p.activityId === activityId && p.status === 'confirmed')
  const relevant = plan.filter((t) => t.fromId === memberId || t.toId === memberId)
  async function receive(p: Payment) {
    try {
      await update((current) => confirmPayment(current, p.id, memberId), '已確認收到款項，雙方餘額已更新')
    } catch {
      /* Shared error toast. */
    }
  }
  return (
    <>
      <PageHeading
        title="費用結算"
        subtitle="確認支出明細。"
        action={
          <Button variant="outline" onClick={() => setSettings(true)}>
            <Settings2 />
            我的收款方式
          </Button>
        }
      />
      <PendingRestaurantBills />
      <div className="grid grid-cols-[1.1fr_1fr] gap-5.5 mb-[25px] max-md:grid-cols-1 max-md:gap-4">
        <div className="surface border border-solid rounded-[15px] p-[25px] max-md:rounded-[12px] max-md:p-5 md:max-[1201px]:p-5.5 flex items-center gap-5 bg-[#eef5eb] border-t-[#e0e9d8] border-r-[#e0e9d8] border-b-[#e0e9d8] border-l-[#e0e9d8] max-md:pt-[23px] max-md:pb-[23px] max-md:px-[23px] [&_p]:text-[#6c835a] [&_p]:text-sm [&_strong]:block [&_strong]:text-[2rem] [&_strong]:text-[#4a783a] [&_strong]:tracking-[-0.045em] [&_strong]:my-2 [&_strong]:mx-0 [&>div>span]:text-sm [&>div>span]:text-[#6c835a] max-md:[&>div>span]:leading-[1.8]">
          <span className="feature-icon green">
            <Wallet />
          </span>
          <div>
            <p>我的剩餘{(mine?.net || 0) >= 0 ? '應收' : '應付'}</p>
            <strong className={cashFlowClass(mine?.net || 0)}>{money(Math.abs(mine?.net || 0))}</strong>
            <span>
              應分攤 {money(mine?.share || 0)} · 已代付 {money(mine?.paid || 0)}
            </span>
          </div>
        </div>
        <div className="surface bg-card panel-frame rounded-[15px] p-[25px] max-md:rounded-[12px] max-md:py-5 md:max-[1201px]:p-5.5 flex items-center gap-[19px] max-md:gap-[15px] max-md:pt-5 max-md:px-5 [&_h3]:text-[0.9rem] max-md:[&_h3]:text-[0.95rem] [&_p]:text-sm [&_p]:text-[#6a7c65] [&_p]:my-[7px] [&_p]:mx-0 max-md:[&_p]:leading-[1.8]">
          <span className="feature-icon peach">
            <Clock3 />
          </span>
          <div>
            <h3>{reported.filter((p) => p.toId === memberId).length} 筆款項待我確認</h3>
            <p>已申報付款，請確認入帳後再確認。</p>
            <span className="tiny text-[0.8125rem] text-muted-foreground">
              已確認還款 {confirmed.length} 筆
            </span>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-[1fr_1fr] gap-6 mb-6 max-md:grid-cols-1 max-md:gap-5 md:max-[1001px]:gap-4.5 [&>.surface]:self-start [&~.surface]:mb-[23px]">
        <section className="surface">
          <SectionHeading title="我的應收款" subtitle="合併沖銷我的應收與應付款項" />
          {relevant.length ? (
            relevant.map((t) => {
              const receive = t.toId === memberId,
                otherId = receive ? t.fromId : t.toId,
                other = data.members.find((m) => m.id === otherId),
                pendingAmount = reported
                  .filter((p) => p.fromId === t.fromId && p.toId === t.toId)
                  .reduce((s, p) => s + p.amount, 0),
                available = Math.max(0, t.amount - pendingAmount)
              return (
                <article
                  className="panel-frame rounded-[11px] p-5 my-[15px] mx-0 max-md:my-4.5 [&:last-child]:mb-0 [&>button]:w-full max-md:[&>button]:min-h-11.5 max-md:[&>button]:text-[0.95rem]"
                  key={t.fromId + t.toId}
                >
                  <div className="flex items-center gap-3 [&>div]:flex-1 [&_h3]:text-[0.9rem] max-md:[&_h3]:text-base [&_p]:text-[0.8125rem] [&_p]:text-[#71865e] [&_p]:mt-1 max-md:[&_p]:text-sm">
                    <Avatar member={other} />
                    <div>
                      <h3>{receive ? `${other?.name} 付給我` : `付給 ${other?.name}`}</h3>
                      <p>{receive ? '應收款項' : '應付款項'}</p>
                    </div>
                    <span
                      className={
                        'text-[#b5bd96] [&.receive]:text-[#7b9f63] [&>svg]:size-5 ' +
                        (receive ? 'receive' : '')
                      }
                    >
                      {receive ? <ArrowDownLeft /> : <ArrowUpRight />}
                    </span>
                  </div>
                  <div className="flex justify-between items-center gap-2.5 my-5 mx-0 flex-wrap [&>strong]:text-2xl [&>strong]:tracking-[-0.03em] [&>strong]:text-[#66874b] max-md:[&>strong]:text-[1.6rem] [&>span]:text-[0.8125rem] [&>span]:text-[#71865e] max-md:[&>span]:text-sm">
                    <strong
                      className={
                        receive
                          ? "amount-receive [[data-slot='dialog-content']_&]:text-amount-receive"
                          : "amount-pay [[data-slot='dialog-content']_&]:text-amount-pay"
                      }
                    >
                      {money(t.amount)}
                    </strong>
                    <span>{pendingAmount ? `${money(pendingAmount)} 待收款確認` : '尚未結清'}</span>
                  </div>
                  <Button
                    variant={receive ? 'outline' : 'default'}
                    onClick={() => setPayment({ transfer: { ...t, amount: available }, receive })}
                    disabled={!available}
                  >
                    {available ? (receive ? '記錄已收到款項' : '填寫已付款') : '等待收款人確認'}
                  </Button>
                </article>
              )
            })
          ) : (
            <Empty icon={CircleCheck} title="代付的帳款" description="目前沒有應收款項。" />
          )}
        </section>
        <section className="surface">
          <SectionHeading title="我的應付款" subtitle="付款人申報，收款人確認。" />
          {reported.filter((p) => p.fromId === memberId || p.toId === memberId).length ? (
            reported
              .filter((p) => p.fromId === memberId || p.toId === memberId)
              .map((p) => (
                <article
                  className="py-5 px-0 border-t border-solid border-t-border [&:first-of-type]:border-t-0 [&:first-of-type]:border-solid [&:first-of-type]:border-t-current [&:first-of-type]:pt-0 [&_.field-row]:mt-[15px] [&_h3]:text-sm max-md:[&_h3]:text-[0.95rem] [&_strong]:text-base [&_strong]:text-[#698a4b] [&>p]:text-sm [&>p]:text-[#6a7c65] [&>p]:mt-[9px] [&>button]:mt-4.5"
                  key={p.id}
                >
                  <Status tone="amber">等待收款確認</Status>
                  <div className="field-row">
                    <h3>
                      {data.members.find((m) => m.id === p.fromId)?.name} 付給{' '}
                      {data.members.find((m) => m.id === p.toId)?.name}
                    </h3>
                    <strong
                      className={cashFlowClass(
                        p.toId === memberId ? p.amount : p.fromId === memberId ? -p.amount : 0,
                      )}
                    >
                      {money(p.amount)}
                    </strong>
                  </div>
                  <p>
                    {methodNames[p.method]}
                    {p.last5 ? ` · 帳號後五碼 ${p.last5}` : ''}
                  </p>
                  {p.note && <p className="muted-note">備註：{p.note}</p>}
                  {p.toId === memberId ? (
                    <Button onClick={() => void receive(p)} disabled={pending}>
                      <Check />
                      確認已收款
                    </Button>
                  ) : (
                    <div className="flex items-center gap-1.5 py-3 px-3.5 bg-[#fcf6e9] rounded-[8px] text-[#b29b67] text-xs mt-[15px] max-md:py-3.5 max-md:text-[0.8125rem] [&>svg]:size-3.5">
                      <Clock3 />
                      已申報，等待對方確認
                    </div>
                  )}
                </article>
              ))
          ) : (
            <Empty
              icon={ShieldCheck}
              title="目前沒有待確認款項"
              description="有人確認已付款後，會出現在這裡。"
            />
          )}
        </section>
      </div>
      <section className="surface">
        <SectionHeading title="成員結算總表" subtitle="每個人的分攤、代付與剩餘金額，一起看清楚。" />
        <div className="balance-table">
          <div className="grid grid-cols-[minmax(150px,_1.2fr)_repeat(3,_minmax(0,_1fr))] gap-[15px] items-center py-[13px] px-0 text-[0.8125rem] text-[#6d835c] border-b border-solid border-b-border max-md:hidden max-[1001px]:grid-cols-[130px_repeat(3,_minmax(0,_1fr))] max-[1001px]:gap-2 [&>span:not(:first-child)]:text-right">
            <span>成員</span>
            <span>應分攤</span>
            <span>已代付</span>
            <span>剩餘應收／付</span>
          </div>
          {rows.map((row) => (
            <div
              className="grid grid-cols-[minmax(150px,_1.2fr)_repeat(3,_minmax(0,_1fr))] gap-[15px] items-center py-4.5 px-0 text-sm border-b border-solid border-b-[#eef2e6] max-md:grid-cols-[1fr_1fr] max-md:gap-[16px_15px] max-md:p-[17px]! max-md:border-b-border max-md:border-t max-md:border-t-border max-md:border-r max-md:border-r-border max-md:border-l max-md:border-solid max-md:border-l-border max-md:rounded-[10px] max-md:mb-[13px] md:max-[1001px]:grid-cols-[130px_repeat(3,_minmax(0,_1fr))] md:max-[1001px]:gap-2 [&:last-child]:border-0 [&:last-child]:border-solid [&:last-child]:border-t-current [&:last-child]:border-r-current [&:last-child]:border-b-current [&:last-child]:border-l-current [&:last-child]:pb-0 max-md:[&:last-child]:border max-md:[&:last-child]:border-t-border max-md:[&:last-child]:border-r-border max-md:[&:last-child]:border-b-border max-md:[&:last-child]:border-l-border max-md:[&:last-child]:mb-0 [&>div]:flex [&>div]:gap-[9px] [&>div]:items-center max-md:[&>div]:col-span-full max-md:[&>div]:text-base [&>span]:text-right [&>span]:text-[#6c825b] [&>span]:text-sm max-md:[&>span]:text-left max-md:[&>span]:flex max-md:[&>span]:flex-col max-md:[&>span]:gap-1.5 [&>strong]:text-right [&>strong]:text-sm [&>strong]:text-[#6e8c4e] max-md:[&>strong]:text-left max-md:[&>strong]:text-[0.95rem] max-md:[&>strong]:flex max-md:[&>strong]:flex-row max-md:[&>strong]:gap-1.5 max-md:[&>strong]:col-span-full max-md:[&>strong]:items-center max-md:[&>strong]:justify-between max-md:[&>strong]:pt-[11px] max-md:[&>strong]:border-t max-md:[&>strong]:border-solid max-md:[&>strong]:border-t-border [&>strong.text-primary]:text-primary max-md:[&>[data-label]:before]:content-[attr(data-label)] max-md:[&>[data-label]:before]:text-xs max-md:[&>[data-label]:before]:text-[#9eac8c] max-md:[&>[data-label]:before]:font-normal"
              key={row.memberId}
            >
              <div>
                <Avatar member={data.members.find((m) => m.id === row.memberId)} small />
                <strong>{data.members.find((m) => m.id === row.memberId)?.name}</strong>
                {row.memberId === memberId && (
                  <span className="tiny text-[0.8125rem] text-muted-foreground">我</span>
                )}
              </div>
              <span data-label="應分攤">{money(row.share)}</span>
              <span data-label="已代付">{money(row.paid)}</span>
              <strong className={cashFlowClass(row.net)} data-label="剩餘">
                {row.net ? (row.net > 0 ? '收 ' : '付 ') : '已結清 '}
                {money(Math.abs(row.net))}
              </strong>
            </div>
          ))}
        </div>
      </section>
      {confirmed.length > 0 && (
        <section className="surface">
          <SectionHeading title="已確認還款" />
          {confirmed.map((p) => (
            <div
              className="flex items-center gap-[13px] border-t border-solid border-t-border py-4.5 px-0 [&:last-child]:pb-0 [&>.feature-icon]:size-8 [&>.feature-icon]:rounded-full [&>.feature-icon>svg]:size-4 [&>div]:flex-1 [&_h3]:text-sm max-md:[&_h3]:text-[0.95rem] [&_p]:text-sm [&_p]:text-[#6a7c65] [&_p]:mt-[5px] [&>strong]:text-[0.9rem] [&>strong]:text-[#73934f] max-md:[&>strong]:text-base"
              key={p.id}
            >
              <span className="feature-icon green">
                <Check />
              </span>
              <div>
                <h3>
                  {data.members.find((m) => m.id === p.fromId)?.name} 付給{' '}
                  {data.members.find((m) => m.id === p.toId)?.name}
                </h3>
                <p>{methodNames[p.method]} · 收款人已確認</p>
                {p.note && <p className="muted-note">{p.note}</p>}
                {p.toId === memberId && (
                  <Button
                    variant="outline"
                    disabled={pending}
                    onClick={() =>
                      void update(
                        (current) => undoPayment(current, p.id, memberId),
                        '已撤銷確認，還原雙方餘額',
                      ).catch(() => {})
                    }
                  >
                    撤銷收款確認
                  </Button>
                )}
              </div>
              <strong
                className={cashFlowClass(
                  p.toId === memberId ? p.amount : p.fromId === memberId ? -p.amount : 0,
                )}
              >
                {money(p.amount)}
              </strong>
            </div>
          ))}
        </section>
      )}
      <Info tone="neutral">
        <ShieldCheck className="size-5 shrink-0" />
        僅記錄與核對款項，並無串接任何金流。
      </Info>
      {settings && <CollectionSettings onClose={() => setSettings(false)} />}
      {payment && <PaymentForm {...payment} onClose={() => setPayment(null)} />}
    </>
  )
}
