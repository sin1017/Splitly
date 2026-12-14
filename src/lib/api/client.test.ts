import { afterEach, expect, it, vi } from 'vitest'
import { api } from './client'
afterEach(() => vi.unstubAllGlobals())
it('preserves a proxy 502 and explains how to start the local API', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () => new Response('Bad Gateway', { status: 502, headers: { 'Content-Type': 'text/plain' } }),
    ),
  )
  await expect(api('/ledger')).rejects.toMatchObject({
    status: 502,
    message: expect.stringContaining('pnpm dev:api'),
  })
})
it('distinguishes an HTML SPA fallback from a gateway failure', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('<html></html>', { headers: { 'Content-Type': 'text/html' } })),
  )
  await expect(api('/ledger')).rejects.toMatchObject({
    status: 503,
    message: expect.stringContaining('/api 路由'),
  })
})
it('keeps the server error message from a JSON API failure', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ error: '資料版本衝突' }, { status: 409 })),
  )
  await expect(api('/ledger')).rejects.toMatchObject({ status: 409, message: '資料版本衝突' })
})
