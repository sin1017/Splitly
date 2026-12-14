import { Choice, Info, Modal, SubmitButton } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { methodNames } from '@/features/settlement/model/payment-methods'
import { balances, money, toCents, transfers, type Method, type Payment, type Transfer } from '@/lib/domain'
import { useApp } from '@/lib/use-app'
import banks from '@/mocks/banks.json'
import { Copy } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'

export function PaymentForm({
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
      description={`${sender.id === memberId ? '我' : sender.name} 支付給 ${recipient.id === memberId ? '我' : recipient.name}`}
    >
      <form className="form-stack" onSubmit={submit}>
        <div className="form-field">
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
          <p className="muted-note">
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
          <div className="form-field">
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
        <div className="form-field">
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
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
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
