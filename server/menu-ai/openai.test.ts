// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest'
import { runOpenAi } from './openai'
import type { Env } from '../types'
const env = { OPENAI_API_KEY: 'test-only-key' } as Env
const item = {
  name: '牛肉麵',
  price: 180,
  category: '主食',
  description: '含小麥',
  uncertain: false,
  warning: '',
}
const run = () => runOpenAi(env, new Uint8Array([255, 216, 255]), 'image/jpeg', new AbortController().signal)
const completed = (items: unknown[]) => ({
  status: 'completed',
  output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify({ items }) }] }],
})
afterEach(() => vi.unstubAllGlobals())
it('accepts structured image recognition and sends secrets only to the server-side OpenAI endpoint', async () => {
  const fetcher = vi.fn().mockResolvedValue(Response.json(completed([item])))
  vi.stubGlobal('fetch', fetcher)
  expect(await run()).toEqual({ mode: 'ai', items: [item] })
  const [url, init] = fetcher.mock.calls[0]
  expect(url).toBe('https://api.openai.com/v1/responses')
  const request = JSON.parse(init.body)
  expect(request.store).toBe(false)
  expect(request.input[0].content[0].image_url).toMatch(/^data:image\/jpeg;base64,/)
  expect(request.text.format.strict).toBe(true)
})
it.each(['credit_balance_exhausted', 'insufficient_quota', 'billing_hard_limit_reached'])(
  'falls back on exhausted credits (%s) without another paid request',
  async (code) => {
    const fetcher = vi.fn().mockResolvedValue(Response.json({ error: { code } }, { status: 429 }))
    vi.stubGlobal('fetch', fetcher)
    expect(await run()).toEqual({ mode: 'local', reason: 'quota_exhausted' })
    expect(fetcher).toHaveBeenCalledTimes(1)
  },
)
it('treats rate limits separately from exhausted credits', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(Response.json({ error: { code: 'rate_limit_exceeded' } }, { status: 429 })),
  )
  expect(await run()).toEqual({ mode: 'local', reason: 'rate_limited' })
})
it.each([
  { status: 'incomplete', output: [] },
  { status: 'completed', output: [{ type: 'message', content: [{ type: 'refusal', refusal: 'no' }] }] },
  completed([{ ...item, price: 1.234 }]),
  completed([{ ...item, name: '' }]),
  completed([{ ...item, category: 4 }]),
])('falls back for truncated, refused or invalid recognition results', async (result) => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(result)))
  expect(await run()).toEqual({ mode: 'local', reason: 'invalid_result' })
})
it('falls back when the upstream connection fails', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network')))
  expect(await run()).toEqual({ mode: 'local', reason: 'unavailable' })
})
