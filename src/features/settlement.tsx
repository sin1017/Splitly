import { useState, type FormEvent } from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  CreditCard,
  Copy,
  Wallet,
  Clock3,
  Settings2,
  Banknote,
  Smartphone,
  CircleCheck,
  ShieldCheck,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import {
  Avatar,
  Choice,
  Empty,
  Info,
  Modal,
  PageHeading,
  SectionHeading,
  Status,
  SubmitButton,
} from '@/components/shared'
import { useApp } from '@/lib/use-app'
import {
  balances,
  confirmPayment,
  undoPayment,
  money,
  toCents,
  transfers,
  type Collection,
  type Method,
  type Payment,
  type Transfer,
} from '@/lib/domain'
import banks from '@/mocks/banks.json'
import { cashFlowClass } from '@/lib/utils'

const methodNames: Record<Method, string> = { bank: '銀行轉帳', cash: '現金面交', linepay: 'LINE Pay' }
export function CollectionSettings({ onClose }: { onClose: () => void }) {
  const { data, memberId, update } = useApp()
  const initial = data.collections.find((c) => c.memberId === memberId) || {
    memberId,
    bank: false,
    cash: true,
    linepay: false,
    bankCode: '',
    account: '',
    linepayNote: '',
  }
  const [value, setValue] = useState<Collection>(initial),
    [error, setError] = useState('')
  function toggle(key: Method, checked: boolean) {
    setValue({ ...value, [key]: checked })
  }
  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (!value.bank && !value.cash && !value.linepay) {
      setError('請至少選擇一種收款方式。')
      return
    }
    if (value.bank && (!banks.some((b) => b.code === value.bankCode) || !/^\d{5,20}$/.test(value.account))) {
      setError('請選擇銀行，並填寫 5–20 位數字帳號。')
      return
    }
    try {
      await update(
        (current) => ({
          ...current,
          collections: current.collections.some((c) => c.memberId === memberId)
            ? current.collections.map((c) => (c.memberId === memberId ? value : c))
            : [...current.collections, value],
        }),
        '已更新收款方式',
      )
      onClose()
    } catch {
      /* Shared error toast. */
    }
  }
  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title="你想怎麼收款？"
      description="可以同時接受多種方式，不需要提供銀行帳戶也能使用。"
    >
      <form className="flex flex-col gap-5.5 max-md:gap-[23px]" onSubmit={submit}>
        {(['bank', 'cash', 'linepay'] as Method[]).map((method) => {
          const Icon = method === 'bank' ? CreditCard : method === 'cash' ? Banknote : Smartphone
          return (
            <section
              className={
                'border border-solid border-t-border border-r-border border-b-border border-l-border rounded-[12px] overflow-hidden [&.enabled]:border-[#bcd1b0] ' +
                (value[method] ? 'enabled' : '')
              }
              key={method}
            >
              <div className="flex items-center gap-3 p-[17px] max-md:py-[19px] max-md:px-4 [&>.feature-icon]:size-9 [&>.feature-icon]:rounded-[9px] [&_label]:text-base [&_label]:font-medium [&_label]:flex-1 [&_label]:cursor-pointer max-md:[&_label]:text-[1.0625rem] [&>[data-slot='switch']]:ml-auto">
                <span className="feature-icon inline-flex items-center justify-center shrink-0 size-11 rounded-[12px] bg-[#eff4f0] text-[#4d7b62] max-md:size-[41px] [&.green]:bg-[#e9f3ec] [&.green]:text-[#41836a] [&.blue]:bg-[#edf2fb] [&.blue]:text-[#6688b7] [&.peach]:bg-[#fcf0e7] [&.peach]:text-[#bd8a64]">
                  <Icon />
                </span>
                <label htmlFor={'enable-' + method}>{methodNames[method]}</label>
                <Switch
                  id={'enable-' + method}
                  checked={value[method]}
                  onCheckedChange={(checked) => toggle(method, !!checked)}
                />
              </div>
              {value[method] && (
                <div className="flex flex-col gap-[17px] pt-0 pb-[19px] px-[17px] max-md:gap-5 max-md:pb-5 max-md:px-4">
                  {method === 'bank' ? (
                    <>
                      <Choice
                        label="銀行／金融機構"
                        value={value.bankCode}
                        onChange={(bankCode) => setValue({ ...value, bankCode })}
                        options={banks.map((b) => ({ value: b.code, label: `${b.code} · ${b.name}` }))}
                      />
                      <div className="flex flex-col gap-2 min-w-0 [&>label]:text-sm [&>label]:font-[550] [&>label]:text-[#526b59] [&>label]:leading-normal max-md:[&>label]:text-base [&>label>span]:text-xs [&>label>span]:text-[#a1ada4] [&>label>span]:font-normal [&>label>span]:ml-1 max-md:[&>label>span]:text-[0.8125rem]">
                        <label htmlFor="collection-account">收款帳號</label>
                        <Input
                          id="collection-account"
                          inputMode="numeric"
                          value={value.account}
                          onChange={(e) => setValue({ ...value, account: e.target.value.replace(/\D/g, '') })}
                          placeholder="請輸入帳號"
                        />
                      </div>
                      <p className="text-muted-foreground text-sm leading-[1.7]">
                        金融機構代碼依財金公司 2026/12/09 資料快照整理。
                      </p>
                    </>
                  ) : method === 'linepay' ? (
                    <div className="flex flex-col gap-2 min-w-0 [&>label]:text-sm [&>label]:font-[550] [&>label]:text-[#526b59] [&>label]:leading-normal max-md:[&>label]:text-base [&>label>span]:text-xs [&>label>span]:text-[#a1ada4] [&>label>span]:font-normal [&>label>span]:ml-1 max-md:[&>label>span]:text-[0.8125rem]">
                      <label htmlFor="linepay-note">
                        LINE Pay 收款說明 <span>選填</span>
                      </label>
                      <Textarea
                        id="linepay-note"
                        value={value.linepayNote}
                        onChange={(e) => setValue({ ...value, linepayNote: e.target.value })}
                        placeholder="例如：請從 LINE 聯絡我取得收款資訊"
                      />
                      <p className="text-muted-foreground text-sm leading-[1.7]">
                        提供收款資訊，尚未串接 LINE Pay 金流。
                      </p>
                    </div>
                  ) : (
                    <p className="text-muted-foreground text-sm leading-[1.7]">
                      收到現金後，由你確認收款並更新餘額。
                    </p>
                  )}
                </div>
              )}
            </section>
          )
        })}
        <Info tone="neutral">目前為示範模式，請使用測試帳號，不要填入真實金融資料。</Info>
        {error && (
          <p className="text-sm leading-[1.7] text-destructive" role="alert">
            {error}
          </p>
        )}
        <div className="flex justify-end items-center gap-3 mt-1 mb-[-24px] mx-[-27px] py-5 px-[27px] bg-[#fcfdfb] border-t border-solid border-t-border sticky bottom-[-24px] z-1 max-md:mt-[3px] max-md:mb-[calc(-25px_-_env(safe-area-inset-bottom))] max-[375px]:mx-[-18px] max-md:pt-[17px] max-md:pb-[calc(17px+env(safe-area-inset-bottom))] max-[375px]:px-4.5 max-md:bg-white max-md:bottom-[calc(-25px_-_env(safe-area-inset-bottom))] min-[375px]:max-md:mx-[-22px] min-[375px]:max-md:px-5.5 [&>[data-slot='button']]:min-h-11 max-md:[&>button]:min-h-12 max-md:[&>button]:text-base max-md:[&>button]:px-5">
          <Button type="button" variant="outline" onClick={onClose}>
            取消
          </Button>
          <SubmitButton>儲存收款方式</SubmitButton>
        </div>
      </form>
    </Modal>
  )
}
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
        title="把帳結清，輕鬆回家。"
        subtitle="先確認實際支出，再把代付與還款一筆筆對好。"
        action={
          <Button variant="outline" onClick={() => setSettings(true)}>
            <Settings2 />
            我的收款方式
          </Button>
        }
      />
      <div className="grid grid-cols-[1.1fr_1fr] gap-5.5 mb-[25px] max-md:grid-cols-1 max-md:gap-4">
        <div className="surface border border-solid rounded-[15px] p-[25px] max-md:rounded-[12px] max-md:p-5 md:max-[1201px]:p-5.5 flex items-center gap-5 bg-[#eef5eb] border-t-[#e0e9d8] border-r-[#e0e9d8] border-b-[#e0e9d8] border-l-[#e0e9d8] max-md:pt-[23px] max-md:pb-[23px] max-md:px-[23px] [&_p]:text-[#6c835a] [&_p]:text-sm [&_strong]:block [&_strong]:text-[2rem] [&_strong]:text-[#4a783a] [&_strong]:tracking-[-0.045em] [&_strong]:my-2 [&_strong]:mx-0 [&>div>span]:text-sm [&>div>span]:text-[#6c835a] max-md:[&>div>span]:leading-[1.8]">
          <span className="feature-icon inline-flex items-center justify-center shrink-0 size-11 rounded-[12px] bg-[#eff4f0] text-[#4d7b62] max-md:size-[41px] [&.green]:bg-[#e9f3ec] [&.green]:text-[#41836a] [&.blue]:bg-[#edf2fb] [&.blue]:text-[#6688b7] [&.peach]:bg-[#fcf0e7] [&.peach]:text-[#bd8a64] green">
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
        <div className="surface bg-card border border-solid border-t-border border-r-border border-b-border border-l-border rounded-[15px] p-[25px] max-md:rounded-[12px] max-md:py-5 md:max-[1201px]:p-5.5 flex items-center gap-[19px] max-md:gap-[15px] max-md:pt-5 max-md:px-5 [&_h3]:text-[0.9rem] max-md:[&_h3]:text-[0.95rem] [&_p]:text-sm [&_p]:text-[#6a7c65] [&_p]:my-[7px] [&_p]:mx-0 max-md:[&_p]:leading-[1.8]">
          <span className="feature-icon inline-flex items-center justify-center shrink-0 size-11 rounded-[12px] bg-[#eff4f0] text-[#4d7b62] max-md:size-[41px] [&.green]:bg-[#e9f3ec] [&.green]:text-[#41836a] [&.blue]:bg-[#edf2fb] [&.blue]:text-[#6688b7] [&.peach]:bg-[#fcf0e7] [&.peach]:text-[#bd8a64] peach">
            <Clock3 />
          </span>
          <div>
            <h3>{reported.filter((p) => p.toId === memberId).length} 筆款項待我確認</h3>
            <p>已申報付款不代表入帳，收到後再確認。</p>
            <span className="tiny text-[0.8125rem] text-muted-foreground">
              已確認還款 {confirmed.length} 筆
            </span>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-[1fr_1fr] gap-6 mb-6 max-md:grid-cols-1 max-md:gap-5 md:max-[1001px]:gap-4.5 [&>.surface]:self-start [&~.surface]:mb-[23px]">
        <section className="surface bg-card border border-solid border-t-border border-r-border border-b-border border-l-border rounded-[15px] p-[25px] max-md:rounded-[12px] max-md:p-5 md:max-[1201px]:p-5.5">
          <SectionHeading title="我的應收付" subtitle="合併代付後，讓轉帳少一點。" />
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
                  className="border border-solid border-t-border border-r-border border-b-border border-l-border rounded-[11px] p-5 my-[15px] mx-0 max-md:my-4.5 [&:last-child]:mb-0 [&>button]:w-full max-md:[&>button]:min-h-11.5 max-md:[&>button]:text-[0.95rem]"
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
            <Empty
              icon={CircleCheck}
              title="這次的帳，已經清楚了。"
              description="目前沒有你的未結清款項，新的支出會重新計算。"
            />
          )}
        </section>
        <section className="surface bg-card border border-solid border-t-border border-r-border border-b-border border-l-border rounded-[15px] p-[25px] max-md:rounded-[12px] max-md:p-5 md:max-[1201px]:p-5.5">
          <SectionHeading title="待確認的付款" subtitle="付款人申報，收款人確認。" />
          {reported.filter((p) => p.fromId === memberId || p.toId === memberId).length ? (
            reported
              .filter((p) => p.fromId === memberId || p.toId === memberId)
              .map((p) => (
                <article
                  className="py-5 px-0 border-t border-solid border-t-border [&:first-of-type]:border-t-0 [&:first-of-type]:border-solid [&:first-of-type]:border-t-current [&:first-of-type]:pt-0 [&_.field-row]:mt-[15px] [&_h3]:text-sm max-md:[&_h3]:text-[0.95rem] [&_strong]:text-base [&_strong]:text-[#698a4b] [&>p]:text-sm [&>p]:text-[#6a7c65] [&>p]:mt-[9px] [&>button]:mt-4.5"
                  key={p.id}
                >
                  <Status tone="amber">等待收款確認</Status>
                  <div className="field-row flex items-center justify-between gap-3 flex-wrap [&>div]:flex [&>div]:items-center [&>div]:gap-1">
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
                  {p.note && <p className="text-muted-foreground text-sm leading-[1.7]">備註：{p.note}</p>}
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
              description="有人標記已付款後，會出現在這裡。"
            />
          )}
        </section>
      </div>
      <section className="surface bg-card border border-solid border-t-border border-r-border border-b-border border-l-border rounded-[15px] p-[25px] max-md:rounded-[12px] max-md:p-5 md:max-[1201px]:p-5.5">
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
        <section className="surface bg-card border border-solid border-t-border border-r-border border-b-border border-l-border rounded-[15px] p-[25px] max-md:rounded-[12px] max-md:p-5 md:max-[1201px]:p-5.5">
          <SectionHeading title="已確認還款" />
          {confirmed.map((p) => (
            <div
              className="flex items-center gap-[13px] border-t border-solid border-t-border py-4.5 px-0 [&:last-child]:pb-0 [&>.feature-icon]:size-8 [&>.feature-icon]:rounded-full [&>.feature-icon>svg]:size-4 [&>div]:flex-1 [&_h3]:text-sm max-md:[&_h3]:text-[0.95rem] [&_p]:text-sm [&_p]:text-[#6a7c65] [&_p]:mt-[5px] [&>strong]:text-[0.9rem] [&>strong]:text-[#73934f] max-md:[&>strong]:text-base"
              key={p.id}
            >
              <span className="feature-icon inline-flex items-center justify-center shrink-0 size-11 rounded-[12px] bg-[#eff4f0] text-[#4d7b62] max-md:size-[41px] [&.green]:bg-[#e9f3ec] [&.green]:text-[#41836a] [&.blue]:bg-[#edf2fb] [&.blue]:text-[#6688b7] [&.peach]:bg-[#fcf0e7] [&.peach]:text-[#bd8a64] green">
                <Check />
              </span>
              <div>
                <h3>
                  {data.members.find((m) => m.id === p.fromId)?.name} 付給{' '}
                  {data.members.find((m) => m.id === p.toId)?.name}
                </h3>
                <p>{methodNames[p.method]} · 收款人已確認</p>
                {p.note && <p className="text-muted-foreground text-sm leading-[1.7]">{p.note}</p>}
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
        這裡只記錄與核對款項，不會代你執行轉帳。LINE Pay 與銀行金流尚未串接。
      </Info>
      {settings && <CollectionSettings onClose={() => setSettings(false)} />}
      {payment && <PaymentForm {...payment} onClose={() => setPayment(null)} />}
    </>
  )
}
function PaymentForm({
  transfer,
  receive,
  onClose,
}: {
  transfer: Transfer
  receive: boolean
  onClose: () => void
}) {
  const { data, activityId, memberId, update } = useApp()
  const recipient = data.members.find((m) => m.id === transfer.toId)!,
    sender = data.members.find((m) => m.id === transfer.fromId)!
  const collection = data.collections.find((c) => c.memberId === transfer.toId),
    methods = (['bank', 'cash', 'linepay'] as Method[]).filter((m) => collection?.[m])
  const [method, setMethod] = useState<Method>(methods[0] || 'cash'),
    [amount, setAmount] = useState(String(transfer.amount / 100)),
    [last5, setLast5] = useState(''),
    [note, setNote] = useState(''),
    [error, setError] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    try {
      const cents = toCents(amount)
      if (!cents || cents > transfer.amount) throw new Error('付款金額需大於 0，且不超過本筆剩餘金額。')
      if (!receive && !methods.includes(method)) throw new Error('收款人尚未開啟這個收款方式。')
      if (method === 'bank' && last5 && !/^\d{5}$/.test(last5))
        throw new Error('帳號後五碼請填五位數字，或留空。')
      await update(
        (current) => {
          if (receive ? transfer.toId !== memberId : transfer.fromId !== memberId)
            throw new Error('沒有這筆付款的操作權限')
          const pending = current.payments
            .filter(
              (p) =>
                p.activityId === activityId &&
                p.fromId === transfer.fromId &&
                p.toId === transfer.toId &&
                p.status === 'reported',
            )
            .reduce((s, p) => s + p.amount, 0)
          const planned = transfers(balances(current, activityId)).find(
            (t) => t.fromId === transfer.fromId && t.toId === transfer.toId,
          )
          if (!planned || cents > planned.amount - pending)
            throw new Error('待付款金額已改變，請關閉視窗後重新確認。')
          const payment: Payment = {
            id: crypto.randomUUID(),
            activityId,
            fromId: transfer.fromId,
            toId: transfer.toId,
            amount: cents,
            status: receive ? 'confirmed' : 'reported',
            method,
            last5: method === 'bank' ? last5 : '',
            note,
          }
          return { ...current, payments: [...current.payments, payment] }
        },
        receive ? '已記錄收款，雙方餘額同步更新' : '已標記付款，等待收款人確認',
      )
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : '無法儲存')
    }
  }
  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title={receive ? '確認收到款項' : '標記已付款'}
      description={`${sender.name} 支付給 ${recipient.name}`}
    >
      <form className="flex flex-col gap-5.5 max-md:gap-[23px]" onSubmit={submit}>
        <div className="flex flex-col gap-2 min-w-0 [&>label]:text-sm [&>label]:font-[550] [&>label]:text-[#526b59] [&>label]:leading-normal max-md:[&>label]:text-base [&>label>span]:text-xs [&>label>span]:text-[#a1ada4] [&>label>span]:font-normal [&>label>span]:ml-1 max-md:[&>label>span]:text-[0.8125rem]">
          <label htmlFor="payment-amount">本次{receive ? '收款' : '付款'}金額</label>
          <Input
            id="payment-amount"
            className={
              receive
                ? "amount-receive [[data-slot='dialog-content']_&]:text-amount-receive"
                : "amount-pay [[data-slot='dialog-content']_&]:text-amount-pay"
            }
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            inputMode="decimal"
            required
          />
          <p className="text-muted-foreground text-sm leading-[1.7]">
            可分次付款，本筆尚可處理{' '}
            <span
              className={
                receive
                  ? "amount-receive [[data-slot='dialog-content']_&]:text-amount-receive"
                  : "amount-pay [[data-slot='dialog-content']_&]:text-amount-pay"
              }
            >
              {money(transfer.amount)}
            </span>
            。
          </p>
        </div>
        {receive || methods.length ? (
          <Choice
            label="收款方式"
            value={method}
            onChange={(v) => setMethod(v as Method)}
            options={(receive ? (['bank', 'cash', 'linepay'] as Method[]) : methods).map((value) => ({
              value,
              label: methodNames[value],
            }))}
          />
        ) : (
          <Info tone="amber">對方尚未提供收款方式，請先聯絡收款人。</Info>
        )}
        {method === 'bank' && collection?.bank && (
          <div className="p-5 bg-[#f1f7eb] rounded-[10px] [&_p]:text-sm [&_p]:text-[#8ba56c] max-md:[&_p]:text-[0.9375rem] max-md:[&_p]:leading-[1.8] [&_strong]:font-mono [&_strong]:text-[1.2rem] [&_strong]:block [&_strong]:my-[13px] [&_strong]:mx-0 [&_strong]:tracking-[0.05em] [&_strong]:wrap-anywhere max-md:[&_strong]:text-xl [&_button]:text-xs [&_button]:bg-white max-md:[&_button]:text-sm">
            <p>
              {collection.bankCode} · {banks.find((b) => b.code === collection.bankCode)?.name}
            </p>
            <strong>{collection.account}</strong>
            <Button
              variant="outline"
              type="button"
              onClick={() =>
                void navigator.clipboard
                  .writeText(collection.account)
                  .then(() => toast.success('已複製帳號'))
                  .catch(() => toast.error('無法複製，請手動選取帳號'))
              }
            >
              <Copy />
              複製帳號
            </Button>
          </div>
        )}
        {method === 'linepay' && (
          <Info tone="neutral">{collection?.linepayNote || '請向收款人確認 LINE Pay 收款資訊。'}</Info>
        )}
        {method === 'bank' && !receive && (
          <div className="flex flex-col gap-2 min-w-0 [&>label]:text-sm [&>label]:font-[550] [&>label]:text-[#526b59] [&>label]:leading-normal max-md:[&>label]:text-base [&>label>span]:text-xs [&>label>span]:text-[#a1ada4] [&>label>span]:font-normal [&>label>span]:ml-1 max-md:[&>label>span]:text-[0.8125rem]">
            <label htmlFor="payment-last5">
              轉出帳號後五碼 <span>選填</span>
            </label>
            <Input
              id="payment-last5"
              value={last5}
              maxLength={5}
              inputMode="numeric"
              onChange={(e) => setLast5(e.target.value)}
              placeholder="例如：12345"
            />
          </div>
        )}
        <div className="flex flex-col gap-2 min-w-0 [&>label]:text-sm [&>label]:font-[550] [&>label]:text-[#526b59] [&>label]:leading-normal max-md:[&>label]:text-base [&>label>span]:text-xs [&>label>span]:text-[#a1ada4] [&>label>span]:font-normal [&>label>span]:ml-1 max-md:[&>label>span]:text-[0.8125rem]">
          <label htmlFor="payment-note">
            備註 <span>選填</span>
          </label>
          <Textarea id="payment-note" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <Info>
          {receive
            ? '確認後會正式沖帳，付款人與收款人的剩餘金額都會更新。'
            : '送出後僅標記為待確認，收到款項後由收款人確認。'}
        </Info>
        {error && (
          <p className="text-sm leading-[1.7] text-destructive" role="alert">
            {error}
          </p>
        )}
        <div className="flex justify-end items-center gap-3 mt-1 mb-[-24px] mx-[-27px] py-5 px-[27px] bg-[#fcfdfb] border-t border-solid border-t-border sticky bottom-[-24px] z-1 max-md:mt-[3px] max-md:mb-[calc(-25px_-_env(safe-area-inset-bottom))] max-[375px]:mx-[-18px] max-md:pt-[17px] max-md:pb-[calc(17px+env(safe-area-inset-bottom))] max-[375px]:px-4.5 max-md:bg-white max-md:bottom-[calc(-25px_-_env(safe-area-inset-bottom))] min-[375px]:max-md:mx-[-22px] min-[375px]:max-md:px-5.5 [&>[data-slot='button']]:min-h-11 max-md:[&>button]:min-h-12 max-md:[&>button]:text-base max-md:[&>button]:px-5">
          <Button variant="outline" type="button" onClick={onClose}>
            取消
          </Button>
          <SubmitButton disabled={!receive && !methods.length}>
            {receive ? '確認已收到' : '我已付款'}
          </SubmitButton>
        </div>
      </form>
    </Modal>
  )
}
