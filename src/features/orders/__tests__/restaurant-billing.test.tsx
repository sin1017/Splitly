import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { AppProvider } from '@/lib/app-context'
import { createEmptyData } from '@/lib/initial-data'
import { mockRepository } from '@/mocks/repository'
import { balances } from '@/lib/domain'
import { router } from '@/router'

afterEach(() => vi.unstubAllEnvs())
it('carries a newly created restaurant bill into expenses, overview, and settlement', async () => {
  vi.stubEnv('MODE', 'production')
  window.scrollTo = vi.fn()
  const initial = createEmptyData()
  initial.members.push({ id: 'friend', name: '朋友', color: 'sage', tagline: '' })
  initial.activities.push({
    id: 'trip',
    name: '我的旅行',
    location: '',
    purpose: '旅行',
    start: '2026-12-11',
    end: '2026-12-12',
    hostId: 'local-user',
    memberIds: ['local-user', 'friend'],
    closed: false,
  })
  await mockRepository.update(() => initial)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <AppProvider>
        <RouterProvider router={router} />
      </AppProvider>
    </QueryClientProvider>,
  )
  const user = userEvent.setup()
  await screen.findByRole('heading', { name: '聚餐、旅行輕鬆分帳' })
  await act(() => router.navigate({ to: '/orders' }))
  await screen.findByRole('heading', { name: '今天吃什麼' })
  await user.click(await screen.findByRole('button', { name: '新增項目' }))
  await user.click(screen.getByRole('button', { name: /發起點餐/ }))
  await user.type(screen.getByLabelText('餐廳名稱'), '測試餐廳')
  await user.click(screen.getByRole('combobox', { name: '服務費' }))
  await user.click(await screen.findByRole('option', { name: /10%/ }))
  await user.click(screen.getByRole('button', { name: '建立點餐' }))
  await user.click(await screen.findByRole('button', { name: '品項' }))
  await user.type(screen.getByLabelText('品項名稱'), '測試餐點')
  await user.type(screen.getByLabelText('單價'), '100')
  await user.click(screen.getByRole('button', { name: '儲存品項' }))
  await user.click(await screen.findByRole('button', { name: '點選測試餐點' }))
  await user.click(screen.getByRole('combobox', { name: '這份餐點由誰享用？' }))
  await user.click(await screen.findByRole('option', { name: /指定成員共享/ }))
  await user.click(screen.getByRole('checkbox', { name: /朋友/ }))
  await user.click(screen.getByRole('button', { name: '加入點餐草稿' }))
  await waitFor(() => expect(screen.getByRole('button', { name: '送出本輪點餐' })).toBeEnabled())
  await user.click(screen.getByRole('button', { name: '送出本輪點餐' }))
  await waitFor(() => expect(screen.getByRole('button', { name: '鎖定點餐' })).toBeEnabled())
  await act(() => router.navigate({ to: '/expenses' }))
  expect(await screen.findByRole('heading', { name: '待核算餐廳（尚未計入總費用）' })).toBeInTheDocument()
  expect((await mockRepository.load()).expenses).toEqual([])
  await act(() => router.navigate({ to: '/orders' }))
  await user.click(await screen.findByRole('button', { name: '鎖定點餐' }))
  await user.click(await screen.findByRole('button', { name: '確認鎖定' }))
  await waitFor(() => expect(screen.getByRole('button', { name: '核算入帳' })).toBeEnabled())
  await user.click(screen.getByRole('button', { name: '核算入帳' }))
  expect(screen.getByLabelText('實際付款總額（含服務費／折扣）')).toHaveValue('110')
  await user.click(screen.getByRole('combobox', { name: '實際代付者' }))
  await user.click(await screen.findByRole('option', { name: '我' }))
  await user.click(screen.getByRole('button', { name: '確認並納入結算' }))
  expect(await screen.findByText('已核算入帳')).toBeInTheDocument()
  const data = await mockRepository.load()
  expect(data.expenses).toHaveLength(1)
  expect(data.expenses[0]).toMatchObject({
    activityId: 'trip',
    total: 11000,
    shares: [
      { memberId: 'local-user', amount: 5500 },
      { memberId: 'friend', amount: 5500 },
    ],
  })
  expect(balances(data, 'trip').find((row) => row.memberId === 'local-user')?.net).toBe(5500)
  await act(() => router.navigate({ to: '/expenses' }))
  expect(await screen.findByRole('heading', { name: '活動總費用' })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: '待核算餐廳（尚未計入總費用）' })).not.toBeInTheDocument()
  expect(screen.getAllByText('測試餐廳・晚餐').length).toBeGreaterThan(0)
  expect(screen.getAllByText('NT$ 110').length).toBeGreaterThan(0)
  await act(() => router.navigate({ to: '/overview' }))
  await screen.findByRole('heading', { name: '聚餐、旅行輕鬆分帳' })
  expect(screen.getAllByText('NT$ 110').length).toBeGreaterThan(0)
  await act(() => router.navigate({ to: '/settlement' }))
  await screen.findByRole('heading', { name: '費用結算' })
  expect(screen.getByText('應收 NT$ 55')).toBeInTheDocument()
  await act(() => router.navigate({ to: '/expenses' }))
  await user.click((await screen.findAllByRole('button', { name: /測試餐廳・晚餐/ }))[0])
  await user.click(await screen.findByRole('button', { name: '支出設定：測試餐廳・晚餐' }))
  expect(screen.queryByRole('menuitem', { name: '編輯金額' })).not.toBeInTheDocument()
  expect(await screen.findByRole('menuitem', { name: '刪除支出' })).toBeInTheDocument()
  await user.keyboard('{Escape}')
  await user.click(screen.getByRole('link', { name: '前往餐廳點餐頁' }))
  await user.click(await screen.findByRole('button', { name: '重新核算' }))
  const corrected = screen.getByLabelText('實際付款總額（含服務費／折扣）')
  await user.clear(corrected)
  await user.type(corrected, '120')
  await user.type(screen.getByLabelText('異動原因（必填）'), '餐廳更正帳單')
  await user.click(screen.getByRole('button', { name: '更新正式帳單' }))
  await waitFor(() => expect(screen.queryByRole('heading', { name: '核對餐廳帳單' })).not.toBeInTheDocument())
  await act(() => router.navigate({ to: '/expenses' }))
  expect((await screen.findAllByText('NT$ 120')).length).toBeGreaterThan(0)
  const updated = await mockRepository.load()
  expect(updated.expenses).toHaveLength(1)
  expect(updated.expenseAudit?.[0]).toMatchObject({
    actorId: 'local-user',
    reason: '餐廳更正帳單',
    before: { total: 11000 },
    after: { total: 12000 },
  })
  expect(balances(updated, 'trip').find((row) => row.memberId === 'local-user')?.net).toBe(6000)
  client.clear()
})
