import type { OcrLine } from '../parse-menu'
export function createLocalRecognizer(signal: AbortSignal) {
  const worker = new Worker(new URL('./paddle.worker.ts', import.meta.url), { type: 'module' })
  let rejectPending: ((reason: Error) => void) | undefined
  const cancel = () => {
    rejectPending?.(new DOMException('辨識已取消', 'AbortError'))
    worker.terminate()
  }
  signal.addEventListener('abort', cancel, { once: true })
  return {
    recognize(image: Blob, onProgress: (message: string) => void) {
      if (signal.aborted) return Promise.reject(new DOMException('辨識已取消', 'AbortError'))
      return new Promise<OcrLine[]>((resolve, reject) => {
        const timeout = setTimeout(
          () => finish(new Error('辨識逾時，照片已保留。請確認網路或裁切照片後重試')),
          180000,
        )
        const finish = (error?: Error, value?: OcrLine[]) => {
          clearTimeout(timeout)
          rejectPending = undefined
          worker.onmessage = null
          worker.onerror = null
          if (error) reject(error)
          else resolve(value || [])
        }
        rejectPending = (error) => finish(error)
        worker.onmessage = ({ data }) => {
          if (data.type === 'progress') onProgress(data.message)
          else if (data.type === 'result') finish(undefined, data.lines)
          else if (data.type === 'error') finish(new Error(data.message))
        }
        worker.onerror = (event) => {
          event.preventDefault()
          finish(new Error('無法啟動本機辨識工具，請重新整理後重試。照片會保留供預覽。'))
        }
        worker.postMessage({ image })
      })
    },
    dispose() {
      signal.removeEventListener('abort', cancel)
      worker.terminate()
    },
  }
}
