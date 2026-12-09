import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function cashFlowClass(net: number) {
  return net > 0 ? 'amount-receive' : net < 0 ? 'amount-pay' : 'amount-neutral'
}
