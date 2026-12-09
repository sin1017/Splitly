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
      <form className="form-stack" onSubmit={submit}>
        {(['bank', 'cash', 'linepay'] as Method[]).map((method) => {
          const Icon = method === 'bank' ? CreditCard : method === 'cash' ? Banknote : Smartphone
          return (
            <section className={'collection-option ' + (value[method] ? 'enabled' : '')} key={method}>
              <div className="collection-option-heading">
                <span className="feature-icon">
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
                <div className="collection-option-body">
                  {method === 'bank' ? (
                    <>
                      <Choice
                        label="銀行／金融機構"
                        value={value.bankCode}
                        onChange={(bankCode) => setValue({ ...value, bankCode })}
                        options={banks.map((b) => ({ value: b.code, label: `${b.code} · ${b.name}` }))}
                      />
                      <div className="field">
                        <label htmlFor="collection-account">收款帳號</label>
                        <Input
                          id="collection-account"
                          inputMode="numeric"
                          value={value.account}
                          onChange={(e) => setValue({ ...value, account: e.target.value.replace(/\D/g, '') })}
                          placeholder="請輸入帳號"
                        />
                      </div>
                      <p className="helper">金融機構代碼依財金公司 2026/12/09 資料快照整理。</p>
                    </>
                  ) : method === 'linepay' ? (
                    <div className="field">
                      <label htmlFor="linepay-note">
                        LINE Pay 收款說明 <span>選填</span>
                      </label>
                      <Textarea
                        id="linepay-note"
                        value={value.linepayNote}
                        onChange={(e) => setValue({ ...value, linepayNote: e.target.value })}
                        placeholder="例如：請從 LINE 聯絡我取得收款資訊"
                      />
                      <p className="helper">提供收款資訊，尚未串接 LINE Pay 金流。</p>
                    </div>
                  ) : (
                    <p className="helper">收到現金後，由你確認收款並更新餘額。</p>
                  )}
                </div>
              )}
            </section>
          )
        })}
        <Info tone="neutral">目前為示範模式，請使用測試帳號，不要填入真實金融資料。</Info>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-footer">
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
      <div className="settlement-stats">
        <div className="surface my-balance">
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
        <div className="surface settlement-progress">
          <span className="feature-icon peach">
            <Clock3 />
          </span>
          <div>
            <h3>{reported.filter((p) => p.toId === memberId).length} 筆款項待我確認</h3>
            <p>已申報付款不代表入帳，收到後再確認。</p>
            <span className="tiny">已確認還款 {confirmed.length} 筆</span>
          </div>
        </div>
      </div>
      <div className="settlement-columns">
        <section className="surface">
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
                <article className="transfer-card" key={t.fromId + t.toId}>
                  <div className="transfer-person">
                    <Avatar member={other} />
                    <div>
                      <h3>{receive ? `${other?.name} 付給我` : `付給 ${other?.name}`}</h3>
                      <p>{receive ? '應收款項' : '應付款項'}</p>
                    </div>
                    <span className={'transfer-direction ' + (receive ? 'receive' : '')}>
                      {receive ? <ArrowDownLeft /> : <ArrowUpRight />}
                    </span>
                  </div>
                  <div className="transfer-amount">
                    <strong className={receive ? 'amount-receive' : 'amount-pay'}>{money(t.amount)}</strong>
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
        <section className="surface">
          <SectionHeading title="待確認的付款" subtitle="付款人申報，收款人確認。" />
          {reported.filter((p) => p.fromId === memberId || p.toId === memberId).length ? (
            reported
              .filter((p) => p.fromId === memberId || p.toId === memberId)
              .map((p) => (
                <article className="pending-payment" key={p.id}>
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
                  {p.note && <p className="helper">備註：{p.note}</p>}
                  {p.toId === memberId ? (
                    <Button onClick={() => void receive(p)} disabled={pending}>
                      <Check />
                      確認已收款
                    </Button>
                  ) : (
                    <div className="payment-wait">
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
      <section className="surface">
        <SectionHeading title="成員結算總表" subtitle="每個人的分攤、代付與剩餘金額，一起看清楚。" />
        <div className="balance-table">
          <div className="balance-table-header">
            <span>成員</span>
            <span>應分攤</span>
            <span>已代付</span>
            <span>剩餘應收／付</span>
          </div>
          {rows.map((row) => (
            <div className="balance-table-row" key={row.memberId}>
              <div>
                <Avatar member={data.members.find((m) => m.id === row.memberId)} small />
                <strong>{data.members.find((m) => m.id === row.memberId)?.name}</strong>
                {row.memberId === memberId && <span className="tiny">我</span>}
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
            <div className="confirmed-payment" key={p.id}>
              <span className="feature-icon green">
                <Check />
              </span>
              <div>
                <h3>
                  {data.members.find((m) => m.id === p.fromId)?.name} 付給{' '}
                  {data.members.find((m) => m.id === p.toId)?.name}
                </h3>
                <p>{methodNames[p.method]} · 收款人已確認</p>
                {p.note && <p className="helper">{p.note}</p>}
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
      <form className="form-stack" onSubmit={submit}>
        <div className="field">
          <label htmlFor="payment-amount">本次{receive ? '收款' : '付款'}金額</label>
          <Input
            id="payment-amount"
            className={receive ? 'amount-receive' : 'amount-pay'}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            inputMode="decimal"
            required
          />
          <p className="helper">
            可分次付款，本筆尚可處理{' '}
            <span className={receive ? 'amount-receive' : 'amount-pay'}>{money(transfer.amount)}</span>。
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
          <div className="bank-info">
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
          <div className="field">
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
        <div className="field">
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
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-footer">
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
