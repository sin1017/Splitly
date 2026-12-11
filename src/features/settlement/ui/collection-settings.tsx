import { Choice, Info, Modal, SubmitButton } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { methodNames } from '@/features/settlement/model/payment-methods'
import { type Collection, type Method } from '@/lib/domain'
import { useApp } from '@/lib/use-app'
import banks from '@/mocks/banks.json'
import { Banknote, CreditCard, Smartphone } from 'lucide-react'
import { useState, type FormEvent } from 'react'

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
            <section
              className={
                'panel-frame rounded-[12px] overflow-hidden [&.enabled]:border-[#bcd1b0] ' +
                (value[method] ? 'enabled' : '')
              }
              key={method}
            >
              <div className="flex items-center gap-3 p-[17px] max-md:py-[19px] max-md:px-4 [&>.feature-icon]:size-9 [&>.feature-icon]:rounded-[9px] [&_label]:text-base [&_label]:font-medium [&_label]:flex-1 [&_label]:cursor-pointer max-md:[&_label]:text-[1.0625rem] [&>[data-slot='switch']]:ml-auto">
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
                <div className="flex flex-col gap-[17px] pt-0 pb-[19px] px-[17px] max-md:gap-5 max-md:pb-5 max-md:px-4">
                  {method === 'bank' ? (
                    <>
                      <Choice
                        label="銀行／金融機構"
                        value={value.bankCode}
                        onChange={(bankCode) => setValue({ ...value, bankCode })}
                        options={banks.map((b) => ({ value: b.code, label: `${b.code} · ${b.name}` }))}
                      />
                      <div className="form-field">
                        <label htmlFor="collection-account">收款帳號</label>
                        <Input
                          id="collection-account"
                          inputMode="numeric"
                          value={value.account}
                          onChange={(e) => setValue({ ...value, account: e.target.value.replace(/\D/g, '') })}
                          placeholder="請輸入帳號"
                        />
                      </div>
                      <p className="muted-note">金融機構代碼依財金公司 2026/12/09 資料快照整理。</p>
                    </>
                  ) : method === 'linepay' ? (
                    <div className="form-field">
                      <label htmlFor="linepay-note">
                        LINE Pay 收款說明 <span>選填</span>
                      </label>
                      <Textarea
                        id="linepay-note"
                        value={value.linepayNote}
                        onChange={(e) => setValue({ ...value, linepayNote: e.target.value })}
                        placeholder="例如：請從 LINE 聯絡我取得收款資訊"
                      />
                      <p className="muted-note">提供收款資訊，尚未串接 LINE Pay 金流。</p>
                    </div>
                  ) : (
                    <p className="muted-note">收到現金後，由你確認收款並更新餘額。</p>
                  )}
                </div>
              )}
            </section>
          )
        })}
        <Info tone="neutral">目前為示範模式，請使用測試帳號，不要填入真實金融資料。</Info>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <Button type="button" variant="outline" onClick={onClose}>
            取消
          </Button>
          <SubmitButton>儲存收款方式</SubmitButton>
        </div>
      </form>
    </Modal>
  )
}
