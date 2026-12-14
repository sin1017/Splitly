import { prepareMenuPhoto, type MenuPhoto } from './menu-images'
import { createLocalRecognizer } from './ocr/local-client'
import { aiAvailability, recognizeAi, fallbackMessages } from './ai-menu-client'
import type { MenuAiFallbackReason } from '@/shared/menu-recognition-schema'
import type { MenuDraft } from './parse-menu'
export interface RecognitionSource {
  page: number
  engine: 'ai' | 'local'
  reason?: MenuAiFallbackReason
}
export interface Recognition {
  rows: MenuDraft[]
  photos: MenuPhoto[]
  text: string
  sources?: RecognitionSource[]
}
export async function recognizeMenu(
  files: File[],
  signal: AbortSignal,
  onProgress: (message: string) => void,
  options: { restaurantId?: string; preferAI?: boolean } = {},
): Promise<Recognition> {
  const aborted = () => {
    if (signal.aborted) throw new DOMException('辨識已取消', 'AbortError')
  }
  aborted()
  const rows: MenuDraft[] = [],
    photos: MenuPhoto[] = [],
    texts: string[] = [],
    sources: RecognitionSource[] = []
  let local: ReturnType<typeof createLocalRecognizer> | undefined
  let useAI = !!options.preferAI && !!options.restaurantId
  let reason: MenuAiFallbackReason | undefined
  try {
    if (useAI) {
      onProgress('正在確認 AI 免費額度辨識是否可用…')
      const status = await aiAvailability(options.restaurantId!, signal)
      aborted()
      useAI = status.available
      reason = status.reason
    }
    for (let i = 0; i < files.length; i++) {
      const page = i + 1,
        progress = (message: string) => onProgress(`第 ${page}／${files.length} 張 · ${message}`)
      aborted()
      progress('正在處理照片…')
      const photo = await prepareMenuPhoto(files[i])
      aborted()
      photos.push(photo)
      if (useAI) {
        progress('正在使用 AI 辨識菜名、價格與分類…')
        const result = await recognizeAi(options.restaurantId!, photo.original, signal)
        aborted()
        if (result.mode === 'ai') {
          const { aiMenuDrafts } = await import('./ai-menu-drafts')
          aborted()
          const drafts = aiMenuDrafts(result.items, page)
          rows.push(...drafts)
          texts.push(drafts.map((row) => row.source).join('\n'))
          sources.push({ page, engine: 'ai' })
          continue
        }
        reason = result.reason
        // Avoid sending every remaining page when AI already failed or exhausted its allowance.
        useAI = false
      }
      if (reason) progress(fallbackMessages[reason])
      const { parseMenu } = await import('./parse-menu')
      aborted()
      local ||= createLocalRecognizer(signal)
      const lines = await local.recognize(photo.original, progress)
      aborted()
      rows.push(...parseMenu(lines, page))
      texts.push(lines.map((line) => line.text).join('\n'))
      sources.push({ page, engine: 'local', ...(reason ? { reason } : {}) })
    }
    return { rows, photos, text: texts.join('\n\n'), sources }
  } finally {
    local?.dispose()
  }
}
