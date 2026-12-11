import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createSeed } from './seed'

beforeEach(() => {
  vi.resetModules()
  vi.stubEnv('MODE', 'production')
  localStorage.clear()
})
afterEach(() => vi.unstubAllEnvs())

it('starts with an empty local ledger and ignores previously stored demo fixtures', async () => {
  localStorage.setItem('splitly-react-demo-v1', JSON.stringify(createSeed()))
  const { mockRepository, MOCK_ENABLED } = await import('./repository')
  const data = await mockRepository.load()
  expect(MOCK_ENABLED).toBe(false)
  expect(data.members.map((member) => member.id)).toEqual(['local-user'])
  for (const key of [
    'activities',
    'restaurants',
    'menu',
    'orders',
    'expenses',
    'payments',
    'collections',
    'audit',
  ] as const) {
    expect(data[key]).toEqual([])
  }
  expect(localStorage.getItem('splitly-react-demo-v1')).not.toBeNull()
})

it('keeps locally created activities on reload and never resets to demo data', async () => {
  const { mockRepository } = await import('./repository')
  await mockRepository.update((data) => ({
    ...data,
    activities: [
      {
        id: 'my-trip',
        name: '我的活動',
        location: '',
        purpose: '聚餐',
        start: '2026-12-11',
        end: '2026-12-11',
        hostId: 'local-user',
        memberIds: ['local-user'],
        closed: false,
      },
    ],
  }))
  vi.resetModules()
  const fresh = await import('./repository')
  expect((await fresh.mockRepository.load()).activities[0].name).toBe('我的活動')
  expect((await fresh.mockRepository.reset()).activities).toEqual([])
})

it('preserves menu descriptions on reload and accepts older menu items without descriptions', async () => {
  const seed = createSeed()
  seed.menu[0].description = '含牛肉，微辣；含小麥。\n紅燒湯頭。'
  seed.menu[1].category = '一起分享'
  localStorage.setItem('splitly-local-v1', JSON.stringify(seed))
  const { mockRepository } = await import('./repository')
  const loaded = await mockRepository.load()
  expect(loaded.menu[0].description).toBe(seed.menu[0].description)
  expect(loaded.menu[1].description).toBeUndefined()
  expect(loaded.menu[1].category).toBe('小菜')
  await mockRepository.update((data) => ({
    ...data,
    menu: data.menu.map((item, index) => (index === 0 ? { ...item, description: '含花生，微辣' } : item)),
  }))
  vi.resetModules()
  const fresh = await import('./repository')
  expect((await fresh.mockRepository.load()).menu[0].description).toBe('含花生，微辣')
})
