import { requireRestaurant } from '../ledger'
import { imageType } from '../photos'
import { insist, json, type Env } from '../types'
import { availability, reserveRequest, block } from './state'
import { runOpenAi } from './openai'
const imageLimit = 4 * 1024 * 1024
export async function menuRecognition(request: Request, env: Env, actor: string, restaurantId: string) {
  await requireRestaurant(env, restaurantId, actor)
  const status = await availability(env, actor)
  if (request.method === 'GET') return json(status)
  if (!status.available) return json({ mode: 'local', reason: status.reason })
  if (Number(request.headers.get('Content-Length') || 0) > imageLimit)
    return json({ mode: 'local', reason: 'image_too_large' })
  insist(request.body, '請提供菜單照片', 400)
  const reader = request.body.getReader(),
    chunks: Uint8Array[] = []
  let length = 0
  for (;;) {
    const part = await reader.read()
    if (part.done) break
    length += part.value.length
    if (length > imageLimit) {
      await reader.cancel()
      return json({ mode: 'local', reason: 'image_too_large' })
    }
    chunks.push(part.value)
  }
  const bytes = new Uint8Array(length)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.length
  }
  const type = imageType(bytes)
  insist(
    type && type === request.headers.get('Content-Type') && bytes.length > 0,
    '只接受有效的 JPG、PNG 或 WebP 菜單照片',
    400,
  )
  if (!(await reserveRequest(env, actor))) return json({ mode: 'local', reason: 'daily_limit' })
  const result = await runOpenAi(env, bytes, type, request.signal)
  if (result.mode === 'local') await block(env, result.reason)
  return json(result)
}
