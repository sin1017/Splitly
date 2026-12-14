import { useState } from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { expect, it } from 'vitest'
import { AppProvider } from '@/lib/app-context'
import { useApp } from '@/lib/use-app'
import { mockRepository } from '@/mocks/repository'
import { MenuPhotos } from '../ui/menu-photos'
function Harness() {
  const { data, setMemberId } = useApp()
  const [viewer, setViewer] = useState(false)
  return (
    <>
      <button
        onClick={() => {
          setMemberId('mei')
          setViewer(true)
        }}
      >
        切換參與者
      </button>
      {viewer && <p>參與者模式</p>}
      <MenuPhotos restaurant={data.restaurants[0]} />
    </>
  )
}
it('opens a zoomable image dialog and deletes a photo without changing menu items or orders', async () => {
  await mockRepository.reset()
  const initial = await mockRepository.update((d) => ({
    ...d,
    restaurants: d.restaurants.map((r, i) =>
      i === 0
        ? { ...r, menuUrl: null, menuPhotos: [{ name: 'menu.jpg', url: 'data:image/jpeg;base64,/9j/' }] }
        : r,
    ),
  }))
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
    user = userEvent.setup()
  render(
    <QueryClientProvider client={client}>
      <AppProvider>
        <Harness />
      </AppProvider>
    </QueryClientProvider>,
  )
  await user.click(await screen.findByRole('button', { name: /原始菜單第 1 張，放大預覽/ }))
  expect(await screen.findByRole('heading', { name: '菜單照片預覽' })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: '放大照片' }))
  expect(screen.getByText('150%')).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: '開啟原圖' })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: '關閉視窗' }))
  await user.click(screen.getByRole('button', { name: '刪除菜單照片：menu.jpg' }))
  await user.click(screen.getByRole('button', { name: '確認刪除照片' }))
  await waitFor(() => expect(screen.queryByText('menu.jpg')).not.toBeInTheDocument())
  const saved = await mockRepository.load()
  expect(saved.restaurants[0].menuPhotos).toEqual([])
  expect(saved.menu).toEqual(initial.menu)
  expect(saved.orders).toEqual(initial.orders)
  expect(saved.audit[0].action).toBe('刪除菜單照片')
  client.clear()
})
it('allows participants to preview but hides photo deletion controls', async () => {
  await mockRepository.reset()
  await mockRepository.update((d) => ({
    ...d,
    restaurants: d.restaurants.map((r, i) =>
      i === 0 ? { ...r, menuPhotos: [{ name: 'menu.jpg', url: 'data:image/jpeg;base64,/9j/' }] } : r,
    ),
  }))
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
    user = userEvent.setup()
  render(
    <QueryClientProvider client={client}>
      <AppProvider>
        <Harness />
      </AppProvider>
    </QueryClientProvider>,
  )
  await user.click(await screen.findByRole('button', { name: '切換參與者' }))
  expect(screen.queryByRole('button', { name: '刪除菜單照片：menu.jpg' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: /原始菜單第 1 張，放大預覽/ })).toBeEnabled()
  client.clear()
})

it('does not render a persisted external image tracking URL', async () => {
  await mockRepository.reset()
  await mockRepository.update((d) => ({
    ...d,
    restaurants: d.restaurants.map((r, i) =>
      i === 0 ? { ...r, menuUrl: 'https://tracker.example/pixel.png', menuPhotos: [] } : r,
    ),
  }))
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <AppProvider>
        <Harness />
      </AppProvider>
    </QueryClientProvider>,
  )
  expect(await screen.findByText('無法預覽此照片，請重新上傳菜單。')).toBeInTheDocument()
  expect(document.querySelector('img[src^="https://tracker.example"]')).toBeNull()
  client.clear()
})
