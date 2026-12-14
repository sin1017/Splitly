// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest'
import { createEmptyData } from '../initial-data'
import type { Data } from '../domain'
afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
})
function ledger() {
  const data = createEmptyData(),
    id = 'trip'
  data.activities = [
    {
      id,
      name: '旅行',
      location: '',
      purpose: '旅行',
      start: '2026-12-11',
      end: '2026-12-11',
      hostId: 'local-user',
      memberIds: ['local-user'],
      closed: false,
    },
  ]
  return { data, memberId: 'local-user', revisions: { [id]: 3 } }
}
it('sends only the changed activity and its server revision, retaining server-authoritative data', async () => {
  const initial = ledger(),
    calls: { path: string; init: RequestInit }[] = []
  initial.data.activities.push({ ...initial.data.activities[0], id: 'other', name: '其他活動' })
  const fetcher = vi.fn(async (path: string, init: RequestInit) => {
    calls.push({ path, init })
    if (path === '/api/session') return Response.json({ memberId: 'local-user' })
    if (init.method === 'POST') {
      const saved = structuredClone(initial)
      saved.data.activities[0].name = '已修改'
      saved.revisions.trip = 4
      return Response.json(saved)
    }
    return Response.json(initial)
  })
  vi.stubGlobal('fetch', fetcher)
  const { cloudRepository } = await import('./cloud-repository')
  await cloudRepository.load()
  const result = await cloudRepository.update((d) => ({
    ...d,
    activities: d.activities.map((a) => (a.id === 'trip' ? { ...a, name: '已修改' } : a)),
  }))
  const body = JSON.parse(calls.at(-1)!.init.body as string)
  expect(body.revision).toBe(3)
  expect(body.data.activities.map((a: { id: string }) => a.id)).toEqual(['trip'])
  expect(result.activities[0].name).toBe('已修改')
  expect(result.activities).toHaveLength(2)
})
it('rejects a failed save without treating local data as successfully persisted', async () => {
  const initial = ledger()
  vi.stubGlobal(
    'fetch',
    vi.fn(async (path: string, init: RequestInit) =>
      path === '/api/session'
        ? Response.json({ memberId: 'local-user' })
        : init.method === 'POST'
          ? Response.json({ error: '資料已更新' }, { status: 409 })
          : Response.json(initial),
    ),
  )
  const { cloudRepository } = await import('./cloud-repository')
  await cloudRepository.load()
  await expect(
    cloudRepository.update((d: Data) => ({
      ...d,
      activities: d.activities.map((a) => ({ ...a, name: '未儲存' })),
    })),
  ).rejects.toMatchObject({ status: 409 })
  expect((await cloudRepository.load()).activities[0].name).toBe('旅行')
})
