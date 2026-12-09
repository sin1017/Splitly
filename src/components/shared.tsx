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

export function Avatar({ member, small = false }: { member?: Member; small?: boolean }) {
  return (
    <span
      className={cn('member-avatar', member?.color || 'sage', small && 'small')}
      aria-label={member?.name}
    >
      {member?.name.slice(-1) || '?'}
    </span>
  )
}
export function AvatarStack({ ids }: { ids: string[] }) {
  const { data } = useApp()
  return (
    <div className="avatar-stack">
      {ids.slice(0, 5).map((id) => (
        <Avatar key={id} member={data.members.find((m) => m.id === id)} small />
      ))}
      {ids.length > 5 && <span className="avatar-more">+{ids.length - 5}</span>}
    </div>
  )
}
export function Status({
  children,
  tone = 'neutral',
}: {
  children: ReactNode
  tone?: 'green' | 'amber' | 'neutral' | 'red'
}) {
  return (
    <Badge variant="secondary" className={cn('status-badge', tone)}>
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
    <div className="page-heading">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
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
    <div className="section-heading">
      <div>
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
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
    <div className="empty-state">
      <span className="empty-icon">
        <Icon />
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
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
      <DialogContent className={cn('app-dialog', wide && 'wide')} showCloseButton={false}>
        <DialogHeader className="app-dialog-header">
          <div>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description || ' '}</DialogDescription>
          </div>
          <Button variant="ghost" size="icon" aria-label="關閉視窗" onClick={() => onOpenChange(false)}>
            <X />
          </Button>
        </DialogHeader>
        <div className="dialog-body">{children}</div>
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
  const id = useId()
  const selected = options.find((o) => o.value === value)
  return (
    <div className="choice-field">
      <label htmlFor={id}>{label}</label>
      <Select
        value={value}
        onValueChange={(next) => {
          if (next !== null) onChange(next)
        }}
        items={options.map((o) => ({ value: o.value, label: o.label }))}
        disabled={disabled}
      >
        <SelectTrigger id={id} aria-label={label} className="choice-trigger">
          <SelectValue>{selected?.label || placeholder}</SelectValue>
        </SelectTrigger>
        <SelectContent align="start" alignItemWithTrigger={false} className="choice-popup" aria-label={label}>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value} disabled={o.disabled} className="choice-select-option">
              <span className="choice-option-copy">
                {o.label}
                {o.hint && <small>{o.hint}</small>}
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
}: {
  ids: string[]
  selected: string[]
  onChange: (ids: string[]) => void
  label?: string
}) {
  const { data } = useApp()
  return (
    <section className="member-picker">
      <div className="field-row">
        <label>
          {label}
          <span className="muted">（{selected.length} 人）</span>
        </label>
        <div>
          <Button variant="ghost" type="button" onClick={() => onChange([...ids])}>
            全選
          </Button>
          <Button variant="ghost" type="button" onClick={() => onChange([])}>
            清除
          </Button>
        </div>
      </div>
      <div className="member-options">
        {ids.map((id) => {
          const m = data.members.find((x) => x.id === id)
          return (
            <label className={cn('member-option', selected.includes(id) && 'selected')} key={id}>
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
export function Info({
  children,
  tone = 'green',
}: {
  children: ReactNode
  tone?: 'green' | 'amber' | 'neutral'
}) {
  return <div className={cn('info-box', tone)}>{children}</div>
}
