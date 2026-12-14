import { StrictMode, useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { AppProvider } from '@/lib/app-context'
import { useApp } from '@/lib/use-app'
import { mockRepository } from '@/mocks/repository'
import { MenuImportForm } from '../ui/menu-import-form'
import { RestaurantMenu } from '../ui/restaurant-menu'
import { recognizeMenu } from '../model/recognize-menu'
import { parseMenu } from '../model/parse-menu'
vi.mock('../model/recognize-menu', () => ({ recognizeMenu: vi.fn() }))
afterEach(() => vi.unstubAllGlobals())
function Harness() {
  const { data } = useApp()
  const [open, setOpen] = useState(true)
  return (
    <>
      {open && <MenuImportForm restaurant={data.restaurants[0]} onClose={() => setOpen(false)} />}
      <RestaurantMenu
        restaurant={data.restaurants[0]}
        setEditing={() => {}}
        setImporting={() => {}}
        setMenuEdit={() => {}}
      />
    </>
  )
}
it('requires review, saves the source photo and imports corrected menu items into ordering choices', async () => {
  await mockRepository.reset()
  const OriginalURL = URL
  vi.stubGlobal(
    'URL',
    class extends OriginalURL {
      static createObjectURL() {
        return 'blob:test-menu'
      }
      static revokeObjectURL() {}
    },
  )
  const file = new File(['test-image'], 'menu.jpg', { type: 'image/jpeg' })
  vi.mocked(recognizeMenu).mockResolvedValue({
    rows: parseMenu([
      { text: '甜品', confidence: 95 },
      { text: '芝麻布丁 60', confidence: 95 },
      { text: '含芝麻、奶製品', confidence: 95 },
      { text: '未標價餐點', confidence: 90 },
    ]),
    photos: [{ original: file, stored: file, name: file.name }],
    text: '芝麻布丁 60\n含芝麻、奶製品\n未標價餐點',
  })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
    user = userEvent.setup()
  render(
    <QueryClientProvider client={client}>
      <AppProvider>
        <Harness />
      </AppProvider>
    </QueryClientProvider>,
  )
  await user.upload(await screen.findByLabelText('選擇菜單照片（最多 4 張）'), file)
  await user.click(await screen.findByRole('button', { name: '編輯品項 1' }))
  expect(await screen.findByLabelText('菜名 1')).toHaveValue('芝麻布丁')
  expect(screen.getByLabelText('餐點說明／注意事項 1')).toHaveValue('含芝麻、奶製品')
  const price = screen.getByLabelText('價格 1（元）')
  await user.clear(price)
  await user.type(price, '65.5')
  expect(screen.getByRole('button', { name: '匯入 1 個品項' })).toBeDisabled()
  await user.click(screen.getByRole('checkbox', { name: /我已對照照片/ }))
  await user.click(screen.getByRole('button', { name: '匯入 1 個品項' }))
  await waitFor(() =>
    expect(screen.queryByRole('heading', { name: '照片辨識匯入菜單' })).not.toBeInTheDocument(),
  )
  expect(screen.getByRole('button', { name: '點選芝麻布丁' })).toBeEnabled()
  await user.click(screen.getByRole('tab', { name: '甜點（1）' }))
  expect(screen.getByRole('button', { name: '點選芝麻布丁' })).toBeEnabled()
  expect(screen.queryByRole('button', { name: '點選紅燒牛肉麵' })).not.toBeInTheDocument()
  expect(screen.getByText('含芝麻、奶製品')).toBeInTheDocument()
  const saved = await mockRepository.load()
  expect(saved.menu.find((m) => m.name === '芝麻布丁')).toMatchObject({
    price: 6550,
    description: '含芝麻、奶製品',
    recognizedCategory: true,
  })
  expect(saved.menu.some((m) => m.name === '未標價餐點')).toBe(false)
  expect(saved.restaurants[0].menuPhotos).toHaveLength(1)
  expect(saved.audit[0].action).toBe('匯入辨識菜單')
  client.clear()
})

it('cancels an in-progress recognition without saving photos or menu items', async () => {
  const initial = await mockRepository.reset()
  const OriginalURL = URL
  vi.stubGlobal(
    'URL',
    class extends OriginalURL {
      static createObjectURL() {
        return 'blob:cancel-menu'
      }
      static revokeObjectURL() {}
    },
  )
  let signal: AbortSignal | undefined
  vi.mocked(recognizeMenu).mockImplementation((_files, pendingSignal) => {
    signal = pendingSignal
    return new Promise((_resolve, reject) =>
      pendingSignal.addEventListener('abort', () => reject(new DOMException('取消', 'AbortError'))),
    )
  })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
    user = userEvent.setup()
  render(
    <QueryClientProvider client={client}>
      <AppProvider>
        <Harness />
      </AppProvider>
    </QueryClientProvider>,
  )
  await user.upload(
    await screen.findByLabelText('選擇菜單照片（最多 4 張）'),
    new File(['image'], 'cancel.jpg', { type: 'image/jpeg' }),
  )
  await user.click(await screen.findByRole('button', { name: '取消辨識' }))
  expect(signal?.aborted).toBe(true)
  expect(screen.queryByRole('heading', { name: '照片辨識匯入菜單' })).not.toBeInTheDocument()
  const saved = await mockRepository.load()
  expect(saved.menu).toEqual(initial.menu)
  expect(saved.restaurants[0].menuPhotos).toBeUndefined()
  client.clear()
})

it('retains a live photo preview after StrictMode cleanup and an OCR failure, then retries the same file', async () => {
  await mockRepository.reset()
  const OriginalURL = URL,
    active = new Set<string>()
  let sequence = 0
  vi.stubGlobal(
    'URL',
    class extends OriginalURL {
      static createObjectURL() {
        const url = `blob:preview-${++sequence}`
        active.add(url)
        return url
      }
      static revokeObjectURL(url: string) {
        active.delete(url)
      }
    },
  )
  const file = new File(['image'], 'retry.jpg', { type: 'image/jpeg' })
  vi.mocked(recognizeMenu)
    .mockRejectedValueOnce(new Error('模型無法載入'))
    .mockResolvedValueOnce({
      rows: parseMenu([{ text: '紅茶 30', confidence: 95 }]),
      photos: [{ original: file, stored: file, name: file.name }],
      text: '紅茶 30',
    })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
    user = userEvent.setup()
  render(
    <StrictMode>
      <QueryClientProvider client={client}>
        <AppProvider>
          <Harness />
        </AppProvider>
      </QueryClientProvider>
    </StrictMode>,
  )
  await user.upload(await screen.findByLabelText('選擇菜單照片（最多 4 張）'), file)
  expect(await screen.findByRole('alert')).toHaveTextContent('模型無法載入')
  const image = screen.getByRole('img', { name: 'retry.jpg' })
  expect(active.has(image.getAttribute('src')!)).toBe(true)
  expect(screen.getByLabelText('選擇菜單照片（最多 4 張）')).toBeEnabled()
  await user.click(screen.getByRole('button', { name: '重新辨識這些照片' }))
  expect(await screen.findByRole('button', { name: '編輯品項 1' })).toBeEnabled()
  expect(active.has(screen.getByRole('img', { name: 'retry.jpg' }).getAttribute('src')!)).toBe(true)
  client.clear()
})
