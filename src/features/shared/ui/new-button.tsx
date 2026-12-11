import { Modal } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { ExpenseForm } from '@/features/expenses/ui/expense-form'
import { RestaurantForm } from '@/features/orders/ui/restaurant-form'
import { Plus, Receipt, Utensils } from 'lucide-react'
import { useState } from 'react'

export function NewButton({ compact = false }: { compact?: boolean }) {
  const [view, setView] = useState<'choose' | 'expense' | 'restaurant' | null>(null)
  return (
    <>
      <Button aria-label={compact ? '新增' : '新增項目'} onClick={() => setView('choose')}>
        <Plus />
        {compact && '新增'}
      </Button>
      <Modal
        open={view === 'choose'}
        onOpenChange={(open) => !open && setView(null)}
        title="一起把這次活動安排好"
        description="依照目前的情況，選擇新增方式。"
      >
        <div className="grid gap-[15px] [&>button]:flex [&>button]:text-left [&>button]:gap-4 [&>button]:border [&>button]:border-solid [&>button]:border-t-border [&>button]:border-r-border [&>button]:border-b-border [&>button]:border-l-border [&>button]:rounded-[12px] [&>button]:py-5.5 [&>button]:px-4.5 [&>button]:items-start max-md:[&>button]:gap-3 max-md:[&>button]:px-[17px] [&>button:hover]:border-[#b0cdb8] [&>button:hover]:bg-[#f9fcf9] [&>button>div]:flex-1 [&>button>div]:min-w-0 [&>button>svg]:text-[#9ab09c] [&>button>svg]:size-4.5 max-md:[&>button>svg]:hidden [&_p]:text-sm [&_p]:text-[#92a18f] [&_p]:mt-[7px] [&_p]:mb-3 [&_p]:mx-0 max-[375px]:[&_p]:text-[0.8125rem] max-md:[&_p]:leading-[1.8] min-[375px]:max-md:[&_p]:text-[0.9rem] [&>button>div>span]:text-xs [&>button>div>span]:text-[#7c9a7d] max-md:[&>button>div>span]:text-[0.8rem] max-[375px]:[&_.feature-icon]:size-8.5">
          <button onClick={() => setView('restaurant')}>
            <span className="feature-icon green">
              <Utensils />
            </span>
            <div>
              <h3>發起點餐</h3>
              <p>加入餐廳與菜單，讓成員點餐。</p>
              <span>餐廳・早餐・飲料</span>
            </div>
            <Plus />
          </button>
          <button onClick={() => setView('expense')}>
            <span className="feature-icon blue">
              <Receipt />
            </span>
            <div>
              <h3>記錄已發生的支出</h3>
              <p>已經有人代付了？記下金額，選擇實際分攤的人。</p>
              <span>交通・住宿・門票・其他費用</span>
            </div>
            <Plus />
          </button>
        </div>
      </Modal>
      {view === 'expense' && <ExpenseForm onClose={() => setView(null)} />}
      {view === 'restaurant' && <RestaurantForm onClose={() => setView(null)} />}
    </>
  )
}
