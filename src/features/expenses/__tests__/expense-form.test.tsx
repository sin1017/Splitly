import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { AppProvider } from '@/lib/app-context'
import { mockRepository } from '@/mocks/repository'
import { balances } from '@/lib/domain'
import { ExpenseForm } from '@/features/expenses'

describe('member expense workflow', () => {
  it('saves an expense as a participant and excludes dinner-only members', async () => {
    await mockRepository.reset()
    const onClose = vi.fn(),
      user = userEvent.setup()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <AppProvider>
          <ExpenseForm onClose={onClose} />
        </AppProvider>
      </QueryClientProvider>,
    )
    await user.type(await screen.findByLabelText('費用金額（新台幣）'), '1200')
    await user.click(screen.getByRole('button', { name: '儲存支出' }))
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    const data = await mockRepository.load(),
      expense = data.expenses[0]
    expect(expense.name).toBe('交通')
    expect(expense.payers).toEqual([{ memberId: 'an', amount: 120000 }])
    expect(expense.shares).toHaveLength(4)
    expect(expense.shares.find((a) => a.memberId === 'ming')).toBeUndefined()
    expect(balances(data, 'tainan').find((r) => r.memberId === 'an')?.paid).toBe(168000)
    expect(data.expenses.filter((e) => e.activityId === 'tainan').reduce((s, e) => s + e.total, 0)).toBe(
      1004000,
    )
    client.clear()
  })
})
