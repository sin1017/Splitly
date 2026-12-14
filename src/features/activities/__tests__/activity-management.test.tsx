import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { AppProvider } from '@/lib/app-context'
import { mockRepository } from '@/mocks/repository'
import { router } from '@/router'

afterEach(() => vi.unstubAllEnvs())

it('creates members, edits persisted activity details, cancels deletion, then deletes the last activity safely', async () => {
  vi.stubEnv('MODE', 'production')
  window.scrollTo = vi.fn()
  await mockRepository.reset()
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const user = userEvent.setup()
  render(
    <QueryClientProvider client={client}>
      <AppProvider>
        <RouterProvider router={router} />
      </AppProvider>
    </QueryClientProvider>,
  )
  await user.click(await screen.findByRole('button', { name: '建立第一個活動' }))
  await user.type(screen.getByLabelText('主揪姓名／暱稱'), '小林')
  await user.type(screen.getByLabelText('活動名稱'), '週末旅行')
  await user.type(screen.getByLabelText('新成員暱稱'), '新朋友')
  await user.click(screen.getByRole('button', { name: '加入名單' }))
  expect(screen.getByRole('checkbox', { name: /新朋友/ })).toBeChecked()
  await user.click(screen.getByRole('button', { name: '建立活動' }))
  await screen.findByRole('heading', { name: '週末旅行' })
  let data = await mockRepository.load()
  expect(data.members.find((m) => m.id === 'local-user')?.name).toBe('小林')
  const friend = data.members.find((m) => m.name === '新朋友')!
  expect(data.activities[0].memberIds).toContain(friend.id)
  expect(screen.queryByRole('menuitem', { name: '編輯活動' })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: '活動設定：週末旅行' }))
  await user.click(await screen.findByRole('menuitem', { name: '編輯活動' }))
  expect(screen.getByLabelText('活動名稱')).toHaveValue('週末旅行')
  await user.clear(screen.getByLabelText('活動名稱'))
  await user.type(screen.getByLabelText('活動名稱'), '週末旅行・更新')
  await user.type(screen.getByLabelText('地點（選填）'), '高雄')
  fireEvent.change(screen.getByLabelText('開始日期'), { target: { value: '2026-12-15' } })
  fireEvent.change(screen.getByLabelText('結束日期'), { target: { value: '2026-12-20' } })
  await user.click(screen.getByRole('checkbox', { name: /新朋友/ }))
  await user.click(screen.getByRole('button', { name: '儲存活動' }))
  await screen.findByRole('heading', { name: '週末旅行・更新' })
  data = await mockRepository.load()
  expect(data.activities[0]).toMatchObject({
    name: '週末旅行・更新',
    location: '高雄',
    start: '2026-12-15',
    end: '2026-12-20',
    memberIds: ['local-user'],
  })
  expect(JSON.parse(localStorage.getItem('splitly-react-demo-v1')!).activities[0].name).toBe('週末旅行・更新')
  await user.click(screen.getByRole('button', { name: '活動設定：週末旅行・更新' }))
  await user.click(await screen.findByRole('menuitem', { name: '刪除活動' }))
  expect(await screen.findByRole('heading', { name: '刪除活動？' })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: '保留活動' }))
  expect((await mockRepository.load()).activities).toHaveLength(1)
  await user.click(screen.getByRole('button', { name: '活動設定：週末旅行・更新' }))
  await user.click(await screen.findByRole('menuitem', { name: '刪除活動' }))
  await user.click(screen.getByRole('button', { name: '確認刪除活動' }))
  await waitFor(() => expect(screen.getByRole('heading', { name: '尚未建立活動' })).toBeInTheDocument())
  expect(screen.queryByText('頁面暫時出了點狀況')).not.toBeInTheDocument()
  expect((await mockRepository.load()).activities).toEqual([])
  client.clear()
})
