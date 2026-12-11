import { BedDouble, Coffee, Receipt, Ticket, TrainFront, Utensils, type LucideIcon } from 'lucide-react'

const categoryIcons: Record<string, LucideIcon> = {
  住宿: BedDouble,
  交通: TrainFront,
  門票: Ticket,
  早餐: Coffee,
  午餐: Utensils,
  晚餐: Utensils,
  飲料: Coffee,
}

export function ExpenseIcon({ category }: { category: string }) {
  const Icon = categoryIcons[category] || Receipt
  return (
    <span
      className={
        'expense-icon inline-flex items-center justify-center shrink-0 size-11 rounded-[12px] bg-[#eff4f0] text-[#4d7b62] [&.sage]:bg-[#e9f3ec] [&.sage]:text-[#41836a] [&.blue]:bg-[#edf2fb] [&.blue]:text-[#6688b7] [&.peach]:bg-[#fcf0e7] [&.peach]:text-[#bd8a64] [&.lavender]:bg-[#f1edfa] [&.lavender]:text-[#8a76b0] ' +
        (category === '住宿'
          ? 'lavender'
          : category === '交通'
            ? 'blue'
            : category === '門票'
              ? 'peach'
              : 'sage')
      }
    >
      <Icon />
    </span>
  )
}
