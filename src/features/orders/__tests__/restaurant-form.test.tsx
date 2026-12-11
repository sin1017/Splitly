import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { AppProvider } from '@/lib/app-context'
import { mockRepository } from '@/mocks/repository'
import { RestaurantForm } from '@/features/orders'

describe('custom restaurant service rate', () => {
  it('creates ordering with a custom decimal rate and rejects invalid percentages', async () => {
    await mockRepository.reset()
    const user = userEvent.setup(),
      onClose = vi.fn()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <AppProvider>
          <RestaurantForm onClose={onClose} />
        </AppProvider>
      </QueryClientProvider>,
    )
    await user.type(await screen.findByLabelText('餐廳名稱'), '自訂服務費測試餐廳')
    await user.click(screen.getByRole('combobox', { name: '名稱' }))
    await user.click(await screen.findByRole('option', { name: '其他' }))
    await user.type(await screen.findByLabelText('自訂名稱'), '宵夜加點')
    await user.click(screen.getByRole('combobox', { name: '服務費' }))
    await user.click(await screen.findByRole('option', { name: '自訂比例' }))
    const input = await screen.findByLabelText('自訂服務費（%）')
    await user.type(input, '101')
    await user.click(screen.getByRole('button', { name: '建立點餐' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('0–100%')
    expect(onClose).not.toHaveBeenCalled()
    await user.clear(input)
    await user.type(input, '7.5')
    await user.click(screen.getByRole('button', { name: '建立點餐' }))
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    const data = await mockRepository.load()
    expect(data.restaurants.find((r) => r.name === '自訂服務費測試餐廳')?.serviceRate).toBe(7.5)
    expect(data.restaurants.find((r) => r.name === '自訂服務費測試餐廳')?.title).toBe('宵夜加點')
    client.clear()
  })

  it('restores a saved custom rate when editing and records the changed percentage', async () => {
    await mockRepository.reset()
    const data = await mockRepository.update((current) => ({
      ...current,
      restaurants: current.restaurants.map((r) => (r.id === 'noodle' ? { ...r, serviceRate: 7.5 } : r)),
    }))
    const user = userEvent.setup(),
      onClose = vi.fn()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <AppProvider>
          <RestaurantForm existing={data.restaurants[0]} onClose={onClose} />
        </AppProvider>
      </QueryClientProvider>,
    )
    const input = await screen.findByLabelText('自訂服務費（%）')
    expect(input).toHaveValue('7.5')
    await user.clear(input)
    await user.type(input, '12.25')
    await user.type(screen.getByLabelText('異動原因'), '店家服務費調整')
    await user.click(screen.getByRole('button', { name: '儲存設定' }))
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    const updated = await mockRepository.load()
    expect(updated.restaurants[0].serviceRate).toBe(12.25)
    expect(updated.audit[0].before).toContain('7.5%')
    expect(updated.audit[0].after).toContain('12.25%')
    client.clear()
  })
})
