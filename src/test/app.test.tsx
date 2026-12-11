import userEvent from '@testing-library/user-event'
import { act, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { describe, expect, it, vi } from 'vitest'
import { AppProvider } from '@/lib/app-context'
import { mockRepository } from '@/mocks/repository'
import { router } from '@/router'

describe('frontend preview routes', () => {
  it('loads every real page with the same provider and mock dataset', async () => {
    window.scrollTo = vi.fn()
    await mockRepository.reset()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <AppProvider>
          <RouterProvider router={router} />
        </AppProvider>
      </QueryClientProvider>,
    )
    await screen.findByRole('heading', { name: '一起出發，帳目都清楚。' })
    for (const [to, title] of [
      ['/orders', '好吃的，一起點。'],
      ['/expenses', '每一筆，都算得明白。'],
      ['/settlement', '把帳結清，輕鬆回家。'],
      ['/members', '一起出發的夥伴'],
      ['/activities', '每一場相聚，都好好記著。'],
    ] as const) {
      await act(() => router.navigate({ to }))
      expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument()
      expect(screen.queryByText('頁面暫時出了點狀況')).not.toBeInTheDocument()
      if (to === '/settlement') {
        expect(screen.getAllByText('NT$ 1,730').some((el) => el.classList.contains('amount-pay'))).toBe(true)
        expect(screen.getByText('收 NT$ 4,990')).toHaveClass('amount-receive')
        expect(
          screen.getAllByText('已結清 NT$ 0').every((el) => el.classList.contains('amount-neutral')),
        ).toBe(true)
      }
    }
    const user = userEvent.setup()
    await act(() => router.navigate({ to: '/orders', search: { restaurant: 'noodle' } }))
    await user.click(await screen.findByRole('button', { name: '匯入菜單' }))
    await user.upload(
      screen.getByLabelText('上傳原始菜單照片'),
      new File(['mock image'], 'menu-test.png', { type: 'image/png' }),
    )
    expect(await screen.findByText('menu-test.png')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '關閉視窗' }))
    expect((await mockRepository.load()).restaurants[0].menuPhotos?.[0].url).toMatch(
      /^data:image\/png;base64,/,
    )
    await user.click(screen.getByRole('button', { name: '鎖定點餐' }))
    await user.click(screen.getByRole('button', { name: '確認鎖定' }))
    await waitFor(() => expect(screen.getByRole('button', { name: '核算' })).toBeEnabled())
    await user.click(screen.getByRole('button', { name: '核算' }))
    const total = screen.getByLabelText('實際付款總額（含服務費／折扣）')
    await user.clear(total)
    await user.type(total, '100')
    await user.click(screen.getByRole('combobox', { name: '實際代付者' }))
    await user.click(await screen.findByRole('option', { name: '阿哲' }))
    await user.click(screen.getByRole('button', { name: '新增共同代付者' }))
    await user.click(screen.getByRole('combobox', { name: '其他代付者 1' }))
    await user.click(await screen.findByRole('option', { name: '小安' }))
    await user.type(screen.getByLabelText('代付金額'), '20')
    await user.click(screen.getByRole('combobox', { name: '核算分攤方式' }))
    await user.click(await screen.findByRole('option', { name: '自訂各人分攤金額' }))
    for (const input of screen.getAllByLabelText(/分攤金額$/)) {
      await user.clear(input)
      await user.type(input, '0')
    }
    await user.clear(screen.getByLabelText('小安 分攤金額'))
    await user.type(screen.getByLabelText('小安 分攤金額'), '100')
    await user.click(screen.getByRole('button', { name: '確認並納入結算' }))
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: '核對餐廳帳單' })).not.toBeInTheDocument(),
    )
    const bill = (await mockRepository.load()).expenses.find((e) => e.restaurantId === 'noodle')!
    expect(bill.payers).toEqual([
      { memberId: 'zhe', amount: 8000 },
      { memberId: 'an', amount: 2000 },
    ])
    expect(bill.shares.find((p) => p.memberId === 'an')?.amount).toBe(10000)
    expect(bill.shares.reduce((sum, p) => sum + p.amount, 0)).toBe(bill.total)
    client.clear()
  })
  it('lets an empty local ledger create its first activity without a missing-activity error', async () => {
    vi.stubEnv('MODE', 'production')
    try {
      await mockRepository.reset()
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
      render(
        <QueryClientProvider client={client}>
          <AppProvider>
            <RouterProvider router={router} />
          </AppProvider>
        </QueryClientProvider>,
      )
      const user = userEvent.setup()
      await user.click(await screen.findByRole('button', { name: '建立第一個活動' }))
      await user.type(await screen.findByLabelText('活動名稱'), '我的第一趟旅行')
      await user.click(screen.getByRole('button', { name: '建立活動' }))
      expect(await screen.findByRole('heading', { name: '一起出發，帳目都清楚。' })).toBeInTheDocument()
      const data = await mockRepository.load()
      expect(data.activities.map((a) => a.name)).toEqual(['我的第一趟旅行'])
      expect(data.expenses).toEqual([])
      expect(screen.queryByText('頁面暫時出了點狀況')).not.toBeInTheDocument()
      client.clear()
    } finally {
      vi.unstubAllEnvs()
    }
  })
})
