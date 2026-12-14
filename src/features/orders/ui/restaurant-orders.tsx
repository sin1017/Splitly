import { MenuPhotos } from './menu-photos'
import { MenuImportForm } from './menu-import-form'
import { Empty, Info, Modal } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useRestaurantOrders } from '@/features/orders/model/use-restaurant-orders'
import { BillingForm } from '@/features/orders/ui/billing-form'
import { MenuForm } from '@/features/orders/ui/menu-form'
import { OrderForm } from '@/features/orders/ui/order-form'
import { RestaurantForm } from '@/features/orders/ui/restaurant-form'
import { money, type Restaurant } from '@/lib/domain'
import { Check, LockKeyhole, ShoppingBag, Utensils } from 'lucide-react'
import { OrderHistory } from './order-history'
import { OrderRow } from './order-row'
import { OrderSummary } from './order-summary'
import { RestaurantHeader } from './restaurant-header'
import { RestaurantMenu } from './restaurant-menu'

export function RestaurantOrders({ restaurant: r }: { restaurant: Restaurant }) {
  const {
    memberId,
    pending,
    view,
    setView,
    editing,
    setEditing,
    settings,
    setSettings,
    menuView,
    setMenuView,
    log,
    setLog,
    lock,
    setLock,
    summary,
    setSummary,
    billing,
    setBilling,
    importing,
    setImporting,
    menuEdit,
    setMenuEdit,
    cancelling,
    setCancelling,
    reason,
    setReason,
    menu,
    mine,
    drafts,
    shown,
    myEstimated,
    sendOrders,
    changeRound,
    cancel,
  } = useRestaurantOrders(r)

  return (
    <>
      <RestaurantHeader
        restaurant={r}
        setMenuView={setMenuView}
        setSettings={setSettings}
        setSummary={setSummary}
        setBilling={setBilling}
        setLog={setLog}
        setLock={setLock}
        changeRound={changeRound}
      />
      <div className="flex items-center gap-[13px] bg-[#edf5e9] border border-solid border-t-[#e0ecd9] border-r-[#e0ecd9] border-b-[#e0ecd9] border-l-[#e0ecd9] py-4 px-[19px] rounded-[11px] mb-[25px] max-md:items-start max-md:gap-[11px] max-md:px-[15px] [&_strong]:text-[0.9375rem] [&_strong]:text-[#5b7848] [&_strong]:font-[550] max-md:[&_strong]:leading-loose max-md:[&_strong]:block [&_p]:text-sm [&_p]:text-[#6a7c65] [&_p]:mt-1 max-md:[&_p]:mt-[5px] max-md:[&_p]:leading-[1.9]">
        <span
          className={
            'size-8.5 grid place-items-center bg-[#dfedd8] text-[#7c9c69] rounded-[9px] shrink-0 max-md:mt-0.5 [&_svg]:size-[17px] ' +
            (r.locked ? 'neutral' : '')
          }
        >
          {r.locked ? <LockKeyhole /> : <Utensils />}
        </span>
        <div>
          <strong>
            {r.locked
              ? '點餐已鎖定。'
              : r.round > 1
                ? '想再來一份？第 ' + r.round + ' 輪加點開放中。'
                : '點餐開放中，選一份喜歡的吧。'}
          </strong>
          <p>
            {r.locked
              ? '由活動主揪與餐廳建立者管理，重新開放後可以新增餐點。'
              : r.round > 1
                ? '先前鎖定的原單保持不變，新加點會另外記錄。'
                : '送出後、鎖定前，可以自由調整自己的餐點。'}
          </p>
        </div>
      </div>
      <div className="grid grid-cols-[minmax(0,_1.5fr)_minmax(315px,_1fr)] gap-6 items-start max-md:flex max-[1001px]:grid-cols-1 max-md:gap-[25px] max-md:flex-col md:max-[1201px]:gap-4.5 min-[1001px]:max-[1201px]:grid-cols-[minmax(0,_1.3fr)_minmax(290px,_1fr)] max-md:[&>section]:w-full">
        <RestaurantMenu
          restaurant={r}
          setImporting={setImporting}
          setMenuEdit={setMenuEdit}
          setEditing={setEditing}
        />
        <section className="surface sticky top-5.5 pt-[23px] pb-0 px-[23px] overflow-hidden max-[1001px]:static max-md:pt-5.5 max-md:px-5 max-[1001px]:[&_.empty-state]:col-span-full">
          <div className="flex items-center justify-between gap-2.5 [&>div]:flex [&>div]:gap-[9px] [&>div]:items-center [&_svg]:size-4.5 [&_svg]:text-[#839c6e] [&_h2]:text-base max-md:[&_h2]:text-[1.1rem] [&>span]:text-[0.7rem] [&>span]:text-[#9eac8c] [&>span]:bg-[#f2f6ec] [&>span]:rounded-[5px] [&>span]:py-1 [&>span]:px-[7px] max-md:[&>span]:text-xs">
            <div>
              <ShoppingBag />
              <h2>點餐紀錄</h2>
            </div>
            <span>{mine.filter((o) => !o.cancelled).length} 項</span>
          </div>
          <div className="filter-tabs compact">
            <button className={view === 'mine' ? 'active' : ''} onClick={() => setView('mine')}>
              我的點餐
            </button>
            <button className={view === 'all' ? 'active' : ''} onClick={() => setView('all')}>
              大家的點餐
            </button>
          </div>
          <div className="py-[15px] px-[17px] bg-[#f4f8ef] rounded-[10px] flex flex-col gap-[7px] max-md:p-[19px] max-[1001px]:max-w-full [&>span]:text-sm [&>span]:text-[#6b8358] [&>strong]:text-[1.45rem] [&>strong]:text-[#5c7f43] [&>strong]:tracking-[-0.03em] max-md:[&>strong]:text-[1.6rem] [&>small]:text-[0.8125rem] [&>small]:text-[#6f835f] [&>small]:leading-[1.7] max-md:[&>small]:text-xs max-md:[&>small]:leading-[1.8]">
            <span>我的已送出預估分攤</span>
            <strong>{money(myEstimated)}</strong>
            <small>含共享與服務費，核算後正式入帳</small>
          </div>
          <div className="max-md:block max-[1001px]:grid-cols-[1fr_1fr] max-[1001px]:gap-[0_20px] md:max-[1001px]:grid">
            {shown.length ? (
              shown.map((order) => (
                <OrderRow
                  key={order.id}
                  order={order}
                  restaurant={r}
                  onEdit={(order) => {
                    const item = menu.find((i) => i.id === order.itemId)
                    if (item) setEditing({ item, order })
                  }}
                  onCancel={(order) => {
                    setReason('')
                    setCancelling(order)
                  }}
                />
              ))
            ) : (
              <Empty icon={ShoppingBag} title="還沒有餐點" description="從左側選一份喜歡的，先加入草稿。" />
            )}
          </div>
          <div className="my-0 mx-[-23px] py-[19px] px-[23px] bg-[#fbfcf8] border-t border-solid border-t-[#edf1e5] max-md:mx-[-20px] max-md:py-[21px] max-md:px-5 [&>div]:flex [&>div]:justify-between [&>div]:text-sm [&>div]:text-[#6b8358] [&>div]:mb-[13px] [&>button]:w-full [&>button]:min-h-[43px] max-md:[&>button]:min-h-12 max-md:[&>button]:text-base [&>p]:text-[0.6875rem] [&>p]:text-[#a4b08c] [&>p]:mt-2.5 max-md:[&>p]:text-[0.8rem] max-md:[&>p]:leading-[1.8]">
            <div>
              <span>我的待送出草稿</span>
              <strong>{drafts.length} 項</strong>
            </div>
            <Button onClick={() => void sendOrders()} disabled={pending || !drafts.length || r.locked}>
              <Check />
              送出本輪點餐
            </Button>
            {r.locked && drafts.length > 0 && <p>草稿未列入大家的點餐清單，重新開放後可再送出。</p>}
          </div>
        </section>
      </div>
      {editing && (
        <OrderForm
          restaurant={r}
          item={editing.item}
          existing={editing.order}
          onClose={() => setEditing(null)}
        />
      )}
      {settings && <RestaurantForm existing={r} onClose={() => setSettings(false)} />}
      {menuEdit && (
        <MenuForm
          restaurant={r}
          item={menuEdit === 'new' ? undefined : menuEdit}
          onClose={() => setMenuEdit(null)}
        />
      )}
      {billing && <BillingForm restaurant={r} onClose={() => setBilling(false)} />}
      <Modal
        open={menuView}
        onOpenChange={setMenuView}
        title={r.name + '・原始菜單'}
        description="保留原始菜單供大家對照；辨識後的品項需核對確認，這裡保留原始照片供參與者對照。"
      >
        <MenuPhotos restaurant={r} />
      </Modal>
      {importing && <MenuImportForm restaurant={r} onClose={() => setImporting(false)} />}
      <Modal
        open={lock}
        onOpenChange={setLock}
        title={`鎖定第 ${r.round} 輪點餐？`}
        description="鎖定已送出的餐點，並暫停新增。"
      >
        <div className="form-stack">
          <Info>未送出的草稿不會列入大家的點餐清單。重新開放時會進入下一輪，原單不會解鎖。</Info>
          <div className="form-actions">
            <Button variant="outline" onClick={() => setLock(false)}>
              先不要
            </Button>
            <Button onClick={() => void changeRound(false)} disabled={pending}>
              <LockKeyhole />
              確認鎖定
            </Button>
          </div>
        </div>
      </Modal>
      <Modal
        open={!!cancelling}
        onOpenChange={(open) => !open && setCancelling(null)}
        title={cancelling?.submitted ? '取消這份餐點？' : '刪除這份草稿？'}
        description={cancelling?.name}
      >
        <div className="form-stack">
          {cancelling?.submitted && (
            <>
              <Info tone="neutral">取消後不列入有效訂餐金額，原紀錄與異動原因仍會保留。</Info>
              <div className="form-field">
                <label htmlFor="cancel-reason">
                  取消原因{cancelling.frozen || cancelling.ownerId !== memberId ? '・必填' : '・選填'}
                </label>
                <Textarea
                  id="cancel-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="例如：店家售完、餐點未到"
                />
              </div>
            </>
          )}
          <div className="form-actions">
            <Button variant="outline" onClick={() => setCancelling(null)}>
              保留餐點
            </Button>
            <Button variant="destructive" onClick={() => void cancel()} disabled={pending}>
              確認{cancelling?.submitted ? '取消' : '刪除'}
            </Button>
          </div>
        </div>
      </Modal>
      <OrderSummary restaurant={r} open={summary} onOpenChange={setSummary} />
      <OrderHistory restaurant={r} open={log} onOpenChange={setLog} />
    </>
  )
}
