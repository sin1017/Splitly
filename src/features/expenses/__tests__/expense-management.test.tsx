import { useState } from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { expect, it } from 'vitest'
import { AppProvider } from '@/lib/app-context'
import { useApp } from '@/lib/use-app'
import { mockRepository } from '@/mocks/repository'
import { ExpenseDetail } from '@/features/expenses'
import { ExpenseHistory } from '@/features/expenses'

function Harness({ id }: { id: string }) {
  const { data, setMemberId } = useApp()
  const [open, setOpen] = useState(true)
  const expense = data.expenses.find((e) => e.id === id)
  return (
    <>
      <button onClick={() => setMemberId('zhe')}>切換主揪</button>
      {expense && !open && <button onClick={() => setOpen(true)}>查看支出</button>}
      {expense && open ? (
        <ExpenseDetail expense={expense} onClose={() => setOpen(false)} />
      ) : (
        <ExpenseHistory />
      )}
    </>
  )
}
it('allows creator edits, reserves deletion for the host, and displays history after the expense is deleted', async () => {
  await mockRepository.reset()
  const initial = await mockRepository.update((data) => ({
    ...data,
    expenses: data.expenses.map((e, i) =>
      i === 0
        ? {
            ...e,
            creatorId: 'an',
            base: 10000,
            service: 0,
            total: 10000,
            payers: [{ memberId: 'an', amount: 10000 }],
            shares: [
              { memberId: 'an', amount: 5000 },
              { memberId: 'zhe', amount: 5000 },
            ],
          }
        : e,
    ),
  }))
  const expense = initial.expenses[0]
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const user = userEvent.setup()
  render(
    <QueryClientProvider client={client}>
      <AppProvider>
        <Harness id={expense.id} />
      </AppProvider>
    </QueryClientProvider>,
  )
  await user.click(await screen.findByRole('button', { name: `支出設定：${expense.name}` }))
  expect(screen.queryByRole('menuitem', { name: '刪除支出' })).not.toBeInTheDocument()
  await user.click(await screen.findByRole('menuitem', { name: '編輯金額' }))
  const base = await screen.findByLabelText('費用金額（不含服務費）')
  await user.clear(base)
  await user.type(base, '200')
  await user.clear(screen.getByLabelText('服務費金額'))
  await user.type(screen.getByLabelText('服務費金額'), '20')
  await user.type(screen.getByLabelText('異動原因（必填）'), '店家更新帳單')
  await user.click(screen.getByRole('button', { name: '儲存支出金額' }))
  await waitFor(() => expect(screen.queryByRole('heading', { name: '編輯支出金額' })).not.toBeInTheDocument())
  let data = await mockRepository.load()
  expect(data.expenses.find((e) => e.id === expense.id)?.total).toBe(22000)
  expect(data.expenseAudit?.[0]).toMatchObject({
    actorId: 'an',
    reason: '店家更新帳單',
    before: { total: 10000 },
    after: { total: 22000 },
  })
  expect(screen.getAllByText('NT$ 220').length).toBeGreaterThan(0)
  await user.click(screen.getByRole('button', { name: '關閉視窗' }))
  await user.click(screen.getByRole('button', { name: '切換主揪' }))
  await user.click(screen.getByRole('button', { name: '查看支出' }))
  await user.click(screen.getByRole('button', { name: `支出設定：${expense.name}` }))
  await user.click(await screen.findByRole('menuitem', { name: '刪除支出' }))
  await user.type(screen.getByLabelText('刪除原因（必填）'), '重複費用')
  await user.click(screen.getByRole('button', { name: '確認刪除支出' }))
  await waitFor(() => expect(screen.queryByRole('heading', { name: '刪除支出？' })).not.toBeInTheDocument())
  data = await mockRepository.load()
  expect(data.expenses.some((e) => e.id === expense.id)).toBe(false)
  expect(data.expenseAudit).toHaveLength(2)
  expect(await screen.findByText(/阿哲・重複費用/)).toBeInTheDocument()
  expect(data.expenseAudit?.[0].before.total).toBe(22000)
  expect(JSON.parse(localStorage.getItem('splitly-react-demo-v1')!).expenseAudit).toHaveLength(2)
  client.clear()
})
