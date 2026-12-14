import { api, CloudError } from '@/lib/api/client'
import {
  menuAiAvailabilitySchema,
  menuAiResponseSchema,
  type MenuAiFallbackReason,
  type MenuAiResponse,
} from '@/shared/menu-recognition-schema'
export const fallbackMessages: Record<MenuAiFallbackReason, string> = {
  not_configured: 'AI 尚未啟用，使用本機辨識',
  quota_exhausted: 'AI 免費額度已用完，改用本機辨識',
  rate_limited: 'AI 暫時忙碌，改用本機辨識',
  daily_limit: '已達今日 AI 辨識次數上限，改用本機辨識',
  unavailable: 'AI 暫時無法使用，改用本機辨識',
  invalid_result: 'AI 回傳內容不完整，改用本機辨識',
  image_too_large: '照片超過 AI 處理上限，改用本機辨識',
}
function fallback(error: unknown): MenuAiFallbackReason {
  if (error instanceof CloudError) {
    if ([401, 403, 404].includes(error.status)) throw error
    if (error.status === 429) return 'rate_limited'
    if (error.status === 413) return 'image_too_large'
  }
  return 'unavailable'
}
export async function aiAvailability(id: string, signal: AbortSignal) {
  try {
    return menuAiAvailabilitySchema.parse(
      await api(`/restaurants/${encodeURIComponent(id)}/menu-recognition`, {
        signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
      }),
    )
  } catch (error) {
    if (signal.aborted) throw new DOMException('辨識已取消', 'AbortError')
    return { available: false, reason: fallback(error) }
  }
}
export async function recognizeAi(id: string, image: Blob, signal: AbortSignal): Promise<MenuAiResponse> {
  try {
    return menuAiResponseSchema.parse(
      await api(`/restaurants/${encodeURIComponent(id)}/menu-recognition`, {
        method: 'POST',
        body: image,
        headers: { 'Content-Type': image.type },
        signal: AbortSignal.any([signal, AbortSignal.timeout(90000)]),
      }),
    )
  } catch (error) {
    if (signal.aborted) throw new DOMException('辨識已取消', 'AbortError')
    return { mode: 'local', reason: fallback(error) }
  }
}
