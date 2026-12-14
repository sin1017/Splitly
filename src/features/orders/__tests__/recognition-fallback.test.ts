import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { recognizeMenu } from '../model/recognize-menu'
import { aiAvailability, recognizeAi } from '../model/ai-menu-client'
import { prepareMenuPhoto } from '../model/menu-images'
import { createLocalRecognizer } from '../model/ocr/local-client'
vi.mock('../model/ai-menu-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../model/ai-menu-client')>()),
  aiAvailability: vi.fn(),
  recognizeAi: vi.fn(),
}))
vi.mock('../model/menu-images', () => ({ prepareMenuPhoto: vi.fn() }))
vi.mock('../model/ocr/local-client', () => ({ createLocalRecognizer: vi.fn() }))
const item = {
  name: '牛肉麵',
  price: 180,
  category: '主食',
  description: '含小麥',
  uncertain: false,
  warning: '',
}
const local = { recognize: vi.fn(), dispose: vi.fn() }
const files = () => [
  new File(['image'], 'one.jpg', { type: 'image/jpeg' }),
  new File(['image'], 'two.jpg', { type: 'image/jpeg' }),
]
beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(prepareMenuPhoto).mockImplementation(async (file) => ({
    original: file,
    stored: file,
    name: file.name,
  }))
  vi.mocked(createLocalRecognizer).mockReturnValue(local)
  local.recognize.mockResolvedValue([{ text: '飲料' }, { text: '紅茶 30', confidence: 95 }])
  vi.mocked(aiAvailability).mockResolvedValue({ available: true })
})
afterEach(() => vi.unstubAllGlobals())
it('uses AI results and recognized categories without loading a local worker', async () => {
  vi.mocked(recognizeAi).mockResolvedValue({ mode: 'ai', items: [item] })
  const result = await recognizeMenu(files().slice(0, 1), new AbortController().signal, () => {}, {
    restaurantId: 'restaurant',
    preferAI: true,
  })
  expect(result.rows[0]).toMatchObject({
    name: '牛肉麵',
    price: '180',
    recognizedCategory: true,
    description: '含小麥',
  })
  expect(result.sources).toEqual([{ page: 1, engine: 'ai' }])
  expect(createLocalRecognizer).not.toHaveBeenCalled()
  expect(result.photos).toHaveLength(1)
})
it('uses local OCR without sending photos if the server already knows credits are exhausted', async () => {
  vi.mocked(aiAvailability).mockResolvedValue({ available: false, reason: 'quota_exhausted' })
  const selected = files()
  const result = await recognizeMenu(selected, new AbortController().signal, () => {}, {
    restaurantId: 'restaurant',
    preferAI: true,
  })
  expect(recognizeAi).not.toHaveBeenCalled()
  expect(createLocalRecognizer).toHaveBeenCalledTimes(1)
  expect(local.recognize).toHaveBeenCalledTimes(2)
  expect(local.dispose).toHaveBeenCalledTimes(1)
  expect(result.photos.map((p) => p.stored)).toEqual(selected)
  expect(result.rows.every((row) => row.name === '紅茶' && row.recognizedCategory)).toBe(true)
})
it('preserves completed AI pages and switches the remaining pages to local when credits run out', async () => {
  vi.mocked(recognizeAi)
    .mockResolvedValueOnce({ mode: 'ai', items: [item] })
    .mockResolvedValueOnce({ mode: 'local', reason: 'quota_exhausted' })
  const selected = [...files(), new File(['image'], 'three.jpg', { type: 'image/jpeg' })]
  const result = await recognizeMenu(selected, new AbortController().signal, () => {}, {
    restaurantId: 'restaurant',
    preferAI: true,
  })
  expect(recognizeAi).toHaveBeenCalledTimes(2)
  expect(result.rows.map((r) => [r.name, r.page])).toEqual([
    ['牛肉麵', 1],
    ['紅茶', 2],
    ['紅茶', 3],
  ])
  expect(result.sources).toEqual([
    { page: 1, engine: 'ai' },
    { page: 2, engine: 'local', reason: 'quota_exhausted' },
    { page: 3, engine: 'local', reason: 'quota_exhausted' },
  ])
})
it('cancels AI work without silently starting a local worker', async () => {
  const controller = new AbortController()
  vi.mocked(recognizeAi).mockImplementation(async () => {
    controller.abort()
    throw new DOMException('取消', 'AbortError')
  })
  await expect(
    recognizeMenu(files(), controller.signal, () => {}, { restaurantId: 'restaurant', preferAI: true }),
  ).rejects.toMatchObject({ name: 'AbortError' })
  expect(createLocalRecognizer).not.toHaveBeenCalled()
})
it('does not invent classification metadata when AI finds no category', async () => {
  vi.mocked(recognizeAi).mockResolvedValue({ mode: 'ai', items: [{ ...item, category: null }] })
  const result = await recognizeMenu(files().slice(0, 1), new AbortController().signal, () => {}, {
    restaurantId: 'restaurant',
    preferAI: true,
  })
  expect(result.rows[0]).toMatchObject({ category: '其他', recognizedCategory: false })
})
