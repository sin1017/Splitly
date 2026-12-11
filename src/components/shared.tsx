import { useId, type ReactNode } from 'react'
import { X, LoaderCircle, type LucideIcon } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { useApp } from '@/lib/use-app'
import { cn } from '@/lib/utils'
import type { Member } from '@/lib/domain'

const avatarColors: Record<string, string> = {
  sage: 'bg-[#e5eee1] text-[#5b7862]',
  peach: 'bg-[#f6e5d9] text-[#a77e62]',
  lavender: 'bg-[#eae4f4] text-[#8e77a3]',
  blue: 'bg-[#e0ebf3] text-[#6f91a4]',
  yellow: 'bg-[#f5eed6] text-[#aa965a]',
  rose: 'bg-[#f5e3e6] text-[#b2818a]',
}
export function Avatar({ member, small = false }: { member?: Member; small?: boolean }) {
  return (
    <span
      className={cn(
        'member-avatar inline-flex shrink-0 items-center justify-center rounded-full font-medium',
        small ? 'size-7 text-xs' : 'size-[43px] text-base',
        avatarColors[member?.color || 'sage'] || avatarColors.sage,
      )}
      aria-label={member?.name}
    >
      {member?.name.slice(-1) || '?'}
    </span>
  )
}
export function AvatarStack({ ids }: { ids: string[] }) {
  const { data } = useApp()
  return (
    <div className="flex items-center pl-1 [&_.member-avatar]:-ml-1 [&_.member-avatar]:size-[31px] [&_.member-avatar]:border-2 [&_.member-avatar]:border-white">
      {ids.slice(0, 5).map((id) => (
        <Avatar key={id} member={data.members.find((m) => m.id === id)} small />
      ))}
      {ids.length > 5 && (
        <span className="avatar-more -ml-1 grid size-[31px] place-items-center rounded-full border-2 border-white bg-[#f2f5f1] text-[0.65rem] text-[#7e8a80]">
          +{ids.length - 5}
        </span>
      )}
    </div>
  )
}
const statusColors = {
  neutral: 'bg-[#f1f4f2] text-[#7b8880]',
  green: 'bg-[#e8f3ec] text-[#397b5e]',
  amber: 'bg-[#fff3df] text-[#aa7a2f]',
  red: 'bg-[#fbece9] text-[#b5665b]',
}
export function Status({
  children,
  tone = 'neutral',
}: {
  children: ReactNode
  tone?: keyof typeof statusColors
}) {
  return (
    <Badge
      variant="secondary"
      className={cn(
        'status-badge h-auto rounded-md border-0 px-[9px] py-[5px] text-xs leading-[1.2] whitespace-nowrap',
        statusColors[tone],
      )}
    >
      {children}
    </Badge>
  )
}
export function PageHeading({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow?: string
  title: string
  subtitle?: string
  action?: ReactNode
}) {
  return (
    <div className="mt-[7px] mb-7 flex items-center justify-between gap-6 max-md:mt-0 max-md:mb-[23px] max-md:items-start max-md:gap-3.5 max-[375px]:flex-wrap [&>div]:min-w-0 [&>button]:shrink-0 max-md:[&>button]:min-h-10 max-md:[&>button]:px-[11px] max-md:[&>button]:text-xs">
      <div>
        {eyebrow && (
          <p className="mb-2 text-[0.6875rem] font-semibold tracking-[0.18em] text-[#8c9c92] max-md:mb-[9px] max-md:text-[0.55rem] max-md:tracking-[0.14em]">
            {eyebrow}
          </p>
        )}
        <h1 className="max-md:text-[1.45rem] max-md:leading-[1.45] max-md:tracking-[-0.035em] max-[375px]:text-[1.4rem]">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-2 text-sm text-[#6a7c65] max-md:mt-[7px] max-md:max-w-82.5 max-md:leading-[1.8]">
            {subtitle}
          </p>
        )}
      </div>
      {action}
    </div>
  )
}
export function SectionHeading({
  title,
  subtitle,
  action,
}: {
  title: string
  subtitle?: string
  action?: ReactNode
}) {
  return (
    <div className="section-heading mb-[21px] flex items-center justify-between gap-[15px] [&>div]:min-w-0">
      <div>
        <h2>{title}</h2>
        {subtitle && <p className="mt-[5px] text-sm text-[#6a7c65]">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}
export function Empty({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="empty-state flex flex-col items-center gap-3 px-5 py-9.5 text-center">
      <span className="mb-0.5 grid size-[57px] place-items-center rounded-full bg-[#f1f5f2] text-[#8da495]">
        <Icon className="size-[25px]" />
      </span>
      <h3>{title}</h3>
      <p className="max-w-80 text-sm text-muted-foreground">{description}</p>
      {action}
    </div>
  )
}
export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  wide = false,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children: ReactNode
  wide?: boolean
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          'fixed inset-auto top-1/2 left-1/2 flex h-auto max-h-[calc(100dvh-32px-env(safe-area-inset-top)-env(safe-area-inset-bottom))] w-[calc(100%-32px)] -translate-x-1/2 -translate-y-1/2 flex-col gap-0 overflow-hidden rounded-[18px] border-0 p-0 shadow-[0_24px_100px_#203a2921] md:max-h-[calc(100dvh-64px)]',
          wide ? 'max-w-160 sm:max-w-160' : 'max-w-127.5 sm:max-w-127.5',
        )}
        showCloseButton={false}
      >
        <DialogHeader className="shrink-0 flex-row items-start justify-between gap-[15px] border-b border-border px-[27px] pt-[25px] pb-[19px] max-md:gap-3 max-md:px-5.5 max-md:pt-[calc(20px+env(safe-area-inset-top))] max-md:pb-[17px]">
          <div className="min-w-0">
            <DialogTitle className="text-[1.2rem] leading-normal font-semibold tracking-[-0.025em] max-md:text-xl max-md:leading-[1.6]">
              {title}
            </DialogTitle>
            <DialogDescription className="mt-1.5 text-[0.8125rem] leading-[1.7] text-[#94a194] max-md:mt-[7px]">
              {description || ' '}
            </DialogDescription>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="min-h-[35px] min-w-[35px] p-2 text-[#8b9a8d] max-md:min-h-10 max-md:min-w-10"
            aria-label="關閉視窗"
            onClick={() => onOpenChange(false)}
          >
            <X />
          </Button>
        </DialogHeader>
        <div className="min-h-0 overflow-auto overscroll-contain px-[27px] py-6 max-md:px-5.5 max-md:pt-5.5 max-md:pb-[calc(25px+env(safe-area-inset-bottom))] max-[375px]:px-4.5">
          {children}
        </div>
      </DialogContent>
    </Dialog>
  )
}
export function Choice({
  label,
  value,
  options,
  onChange,
  placeholder = '請選擇',
  disabled = false,
}: {
  label: string
  value: string
  options: { value: string; label: string; hint?: string; disabled?: boolean }[]
  onChange: (value: string) => void
  placeholder?: string
  disabled?: boolean
}) {
  const id = useId(),
    selected = options.find((o) => o.value === value)
  return (
    <div className="choice-field flex min-w-0 flex-col gap-2">
      <label htmlFor={id} className="text-sm leading-normal font-[550] text-[#526b59] max-md:text-base">
        {label}
      </label>
      <Select
        value={value}
        onValueChange={(next) => {
          if (next !== null) onChange(next)
        }}
        items={options.map((o) => ({ value: o.value, label: o.label }))}
        disabled={disabled}
      >
        <SelectTrigger
          id={id}
          aria-label={label}
          className="choice-trigger h-auto min-h-11.5 w-full justify-between bg-white px-3 py-[11px] text-left text-base font-normal whitespace-normal max-md:min-h-14 [&>span]:min-w-0 [&>span]:flex-1 [&>span]:wrap-anywhere [&>svg]:size-4 [&>svg]:text-[#8c9c8f]"
        >
          <SelectValue className="block overflow-visible whitespace-normal">
            {selected?.label || placeholder}
          </SelectValue>
        </SelectTrigger>
        <SelectContent
          align="start"
          alignItemWithTrigger={false}
          className="choice-popup max-h-[min(340px,var(--available-height))] max-w-[calc(100vw-32px)] overscroll-contain rounded-[11px] p-[5px] max-md:max-h-[min(320px,55dvh,var(--available-height))]"
          aria-label={label}
        >
          {options.map((o) => (
            <SelectItem
              key={o.value}
              value={o.value}
              disabled={o.disabled}
              className="min-h-11 py-[11px] pr-8.5 pl-3 text-base leading-[1.55] whitespace-normal data-highlighted:bg-accent data-highlighted:text-accent-foreground data-selected:bg-accent data-selected:text-accent-foreground max-md:min-h-13 max-md:py-[13px] max-md:text-[1.0625rem] [&>span]:min-w-0 [&>span]:shrink [&>span]:whitespace-normal"
            >
              <span className="block min-w-0 wrap-anywhere">
                {o.label}
                {o.hint && (
                  <small className="mt-1 block text-[0.8125rem] text-muted-foreground">{o.hint}</small>
                )}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
export function MemberPicker({
  ids,
  selected,
  onChange,
  label = '分攤成員',
  members,
}: {
  ids: string[]
  selected: string[]
  onChange: (ids: string[]) => void
  label?: string
  members?: Member[]
}) {
  const { data } = useApp()
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm leading-normal font-[550] text-[#526b59] max-md:text-base">
          {label}
          <span className="text-muted-foreground">（{selected.length} 人）</span>
        </span>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            type="button"
            className="min-h-8 px-[9px] py-[5px] text-xs text-[#8c9c8d]"
            onClick={() => onChange([...ids])}
          >
            全選
          </Button>
          <Button
            variant="ghost"
            type="button"
            className="min-h-8 px-[9px] py-[5px] text-xs text-[#8c9c8d]"
            onClick={() => onChange([])}
          >
            清除
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2.5 max-md:grid-cols-2 max-[375px]:gap-2">
        {ids.map((id) => {
          const m = (members || data.members).find((x) => x.id === id)
          return (
            <label
              className={cn(
                'flex min-w-0 cursor-pointer items-center gap-[9px] rounded-[9px] border px-2.5 py-3 text-[0.8125rem] max-md:min-h-14 max-md:gap-2.5 max-md:px-3 max-md:py-[13px] max-md:text-base max-[375px]:gap-[7px] max-[375px]:px-[9px] max-[375px]:text-sm [&_.member-avatar]:size-[25px] [&_.member-avatar]:text-[0.6875rem] max-md:[&_.member-avatar]:size-7 max-md:[&_.member-avatar]:text-xs max-[375px]:[&_.member-avatar]:hidden',
                selected.includes(id) ? 'border-[#b8d4bf] bg-[#f4f9f4]' : 'border-border',
              )}
              key={id}
            >
              <Checkbox
                checked={selected.includes(id)}
                onCheckedChange={(checked) =>
                  onChange(checked ? [...selected, id] : selected.filter((x) => x !== id))
                }
              />
              <Avatar member={m} small />
              <span>{m?.name}</span>
            </label>
          )
        })}
      </div>
    </section>
  )
}
export function SubmitButton({ children, disabled = false }: { children: ReactNode; disabled?: boolean }) {
  const { pending } = useApp()
  return (
    <Button type="submit" disabled={pending || disabled}>
      {pending && <LoaderCircle className="animate-spin" />}
      {children}
    </Button>
  )
}
const infoColors = {
  green: 'bg-[#edf5ef] text-[#537362]',
  neutral: 'bg-[#f2f5f3] text-[#748379]',
  amber: 'bg-[#fff5e4] text-[#977436]',
}
export function Info({ children, tone = 'green' }: { children: ReactNode; tone?: keyof typeof infoColors }) {
  return (
    <div
      className={cn(
        'flex items-start gap-2.5 rounded-[10px] px-[17px] py-[15px] text-sm leading-loose max-md:px-[15px] [&>svg]:mt-[3px]',
        infoColors[tone],
      )}
    >
      {children}
    </div>
  )
}
