// @vitest-environment node
import { expect, it, vi } from 'vitest'
import { limitWrites, secure } from './security'
import { authorize } from './permissions'
import { bundle, fromBundle } from './store'
import { createSeed } from '../src/mocks/seed'
import type { Env } from './types'
it('returns 429 before writing when an anonymous session is rate-limited', async () => {
  const limiter = { limit: vi.fn(async () => ({ success: false })) }
  const response = await limitWrites(
    new Request('https://splitly.test/api/session', {
      method: 'POST',
      headers: { 'CF-Connecting-IP': '192.0.2.1' },
    }),
    { SESSION_LIMITER: limiter } as unknown as Env,
  )
  expect(response?.status).toBe(429)
  expect(response?.headers.get('Retry-After')).toBe('60')
  expect(limiter.limit).toHaveBeenCalledWith({ key: 'splitly:ip:192.0.2.1' })
})
it('adds anti-framing and referrer headers without replacing private image CSP', () => {
  const response = secure(
    new Response('image', { headers: { 'Content-Security-Policy': "default-src 'none'; sandbox" } }),
  )
  expect(response.headers.get('X-Frame-Options')).toBe('DENY')
  expect(response.headers.get('Referrer-Policy')).toBe('no-referrer')
  expect(response.headers.get('Content-Security-Policy')).toBe("default-src 'none'; sandbox")
})
function sample() {
  const data = createSeed()
  for (const r of data.restaurants) r.menuUrl = null
  return fromBundle(bundle(data, 'tainan'), data.members)
}
it('rejects made-up expense history for an expense that was not changed', () => {
  const before = sample(),
    next = structuredClone(before),
    e = next.expenses[0]
  next.expenseAudit = [
    {
      id: crypto.randomUUID(),
      activityId: 'tainan',
      expenseId: e.id,
      actorId: 'an',
      time: new Date().toISOString(),
      action: 'delete',
      reason: '偽造紀錄',
      before: e,
      after: null,
    },
  ]
  expect(() => authorize(before, next, 'an')).toThrow('不對應實際費用異動')
})
it('rejects external menu image tracking URLs and invalid calendar dates', () => {
  const before = sample(),
    next = structuredClone(before)
  next.restaurants[0].menuUrl = 'https://tracker.example/menu.png'
  expect(() => authorize(before, next, 'an')).toThrow('餐廳日期')
  next.restaurants[0].menuUrl = null
  next.activities[0].start = '2026-02-31'
  expect(() => authorize(before, next, 'zhe')).toThrow('活動名稱或日期')
})

it('preserves the order of historical audit entries', () => {
  const before = sample(),
    first = before.audit[0]
  before.audit = [first, { ...first, id: crypto.randomUUID() }]
  const next = structuredClone(before)
  next.audit.reverse()
  expect(() => authorize(before, next, 'an')).toThrow('重排既有異動紀錄')
})
