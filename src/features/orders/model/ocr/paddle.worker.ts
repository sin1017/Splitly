import { createPaddleEngine, type CV } from './paddle-engine'
import type { OcrLine } from '../parse-menu'
type Engine = Awaited<ReturnType<typeof createPaddleEngine>>
let engine: Engine | undefined
const progress = (message: string) => self.postMessage({ type: 'progress', message })
async function bytes(path: string) {
  const response = await fetch(path, { credentials: 'same-origin' })
  if (!response.ok) throw new Error(`無法載入辨識資源（${response.status}），請確認網路後重試`)
  return new Uint8Array(await response.arrayBuffer())
}
self.onmessage = async ({ data }: MessageEvent<{ image: Blob }>) => {
  let bitmap: ImageBitmap | undefined
  try {
    if (!engine) {
      progress('首次正在載入 PP-OCRv5 本機模型與辨識工具…')
      const base = new URL('/ocr/', self.location.origin).href
      const detection = await bytes(base + 'ch_PP-OCRv5_det_mobile.onnx')
      progress('正在載入菜名辨識模型（約 16 MB）…')
      const recognition = await bytes(base + 'ch_PP-OCRv5_rec_mobile.onnx')
      const dictionary = new TextDecoder().decode(await bytes(base + 'characters.txt'))
      progress('正在初始化本機辨識工具…')
      const { cv } = (await import(/* @vite-ignore */ base + 'opencv.mjs')) as { cv: CV }
      engine = await createPaddleEngine({ detection, recognition, dictionary, wasmPath: base }, cv)
    }
    if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined')
      throw new Error('此瀏覽器版本不支援本機照片辨識，請更新 Safari 或 Chrome 後再試')
    bitmap = await createImageBitmap(data.image)
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height),
      context = canvas.getContext('2d')
    if (!context) throw new Error('無法讀取照片像素，請重新選擇照片')
    context.drawImage(bitmap, 0, 0)
    const pixels = context.getImageData(0, 0, bitmap.width, bitmap.height)
    const lines: OcrLine[] = await engine.detect(
      { data: new Uint8Array(pixels.data.buffer), width: pixels.width, height: pixels.height },
      progress,
    )
    self.postMessage({ type: 'result', lines })
  } catch (error) {
    self.postMessage({
      type: 'error',
      message: error instanceof Error ? error.message : '本機辨識失敗，請重新整理後重試',
    })
  } finally {
    bitmap?.close()
  }
}
