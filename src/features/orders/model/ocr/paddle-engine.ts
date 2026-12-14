import type cvModule from '@techstark/opencv-js'
import { env, InferenceSession, Tensor } from 'onnxruntime-web/wasm'
import type { Mat } from '@techstark/opencv-js'
import type { OcrLine } from '../parse-menu'
import { decodeCtc, normalizedTensor, rectanglePoints, type Point } from './paddle-math'

export type CV = typeof cvModule
export interface Pixels {
  data: Uint8Array
  width: number
  height: number
}
export interface PaddleAssets {
  detection: Uint8Array
  recognition: Uint8Array
  dictionary: string
  wasmPath: string
}
const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])

/** Same engine is exercised with real image pixels in Node and used in a browser Worker. */
export async function createPaddleEngine(assets: PaddleAssets, cv: CV) {
  // This OpenCV build is a self-resolving thenable; awaiting it directly loops forever.
  await new Promise<void>((resolve) => {
    if (cv.Mat) resolve()
    else (cv as CV & { then: (ready: () => void) => void }).then(() => resolve())
  })
  env.wasm.numThreads = 1 // Safari compatibility; cancellation terminates the outer Worker.
  env.wasm.proxy = false
  env.wasm.wasmPaths = assets.wasmPath
  const options = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' } as const
  const detection = await InferenceSession.create(assets.detection, {
    ...options,
    executionProviders: ['wasm'],
  })
  let recognition: InferenceSession
  try {
    recognition = await InferenceSession.create(assets.recognition, {
      ...options,
      executionProviders: ['wasm'],
    })
  } catch (error) {
    await detection.release()
    throw error
  }
  const dictionary = assets.dictionary.replace(/\r/g, '').replace(/\n$/, '').split('\n')
  return {
    async detect(pixels: Pixels, progress: (message: string) => void): Promise<OcrLine[]> {
      const rgba = cv.matFromArray(pixels.height, pixels.width, cv.CV_8UC4, pixels.data),
        bgr = new cv.Mat()
      try {
        cv.cvtColor(rgba, bgr, cv.COLOR_RGBA2BGR)
        progress('正在尋找菜單文字與欄位…')
        const boxes = await detectBoxes(cv, detection, bgr)
        if (boxes.length > 500) throw new Error('這張照片文字區塊過多，請分頁或裁切後重試')
        const lines: OcrLine[] = []
        for (let i = 0; i < boxes.length; i++) {
          progress(`正在辨識文字 ${i + 1}／${boxes.length}…`)
          const points = boxes[i],
            crop = cropLine(cv, bgr, points),
            resized = new cv.Mat()
          try {
            const width = Math.min(1600, Math.max(1, Math.ceil((48 * crop.cols) / crop.rows))),
              padded = Math.max(320, width)
            cv.resize(crop, resized, new cv.Size(width, 48), 0, 0, cv.INTER_LINEAR)
            const input = new Tensor('float32', normalizedTensor(resized.data, width, 48, padded), [
              1,
              3,
              48,
              padded,
            ])
            const outputs = await recognition.run({ [recognition.inputNames[0]]: input })
            try {
              const output = outputs[recognition.outputNames[0]]
              const decoded = decodeCtc(
                output.data as Float32Array,
                output.dims[1],
                output.dims[2],
                dictionary,
              )
              if (decoded.text && decoded.confidence >= 45)
                lines.push({
                  ...decoded,
                  bbox: {
                    x0: Math.min(...points.map((p) => p[0])),
                    y0: Math.min(...points.map((p) => p[1])),
                    x1: Math.max(...points.map((p) => p[0])),
                    y1: Math.max(...points.map((p) => p[1])),
                  },
                })
            } finally {
              input.dispose()
              for (const output of Object.values(outputs)) output.dispose()
            }
          } finally {
            resized.delete()
            crop.delete()
          }
        }
        return lines
      } finally {
        rgba.delete()
        bgr.delete()
      }
    },
    async release() {
      await detection.release()
      await recognition.release()
    },
  }
}
async function detectBoxes(cv: CV, session: InferenceSession, image: Mat): Promise<Point[][]> {
  const scale = Math.min(1, 1600 / Math.max(image.cols, image.rows))
  const w = Math.max(32, Math.round((image.cols * scale) / 32) * 32),
    h = Math.max(32, Math.round((image.rows * scale) / 32) * 32)
  const resized = new cv.Mat()
  let input: Tensor | undefined
  try {
    cv.resize(image, resized, new cv.Size(w, h), 0, 0, cv.INTER_LINEAR)
    input = new Tensor('float32', normalizedTensor(resized.data, w, h), [1, 3, h, w])
    const outputs = await session.run({ [session.inputNames[0]]: input })
    try {
      const prediction = outputs[session.outputNames[0]],
        values = prediction.data as Float32Array
      const mh = prediction.dims[2],
        mw = prediction.dims[3]
      const mask = cv.matFromArray(
        mh,
        mw,
        cv.CV_8UC1,
        Uint8Array.from(values, (x) => (x > 0.3 ? 255 : 0)),
      )
      const dilated = new cv.Mat(),
        kernel = cv.Mat.ones(2, 2, cv.CV_8U),
        contours = new cv.MatVector(),
        hierarchy = new cv.Mat()
      try {
        cv.dilate(mask, dilated, kernel)
        cv.findContours(dilated, contours, hierarchy, cv.RETR_LIST, cv.CHAIN_APPROX_SIMPLE)
        const boxes: Point[][] = []
        for (let i = 0; i < Math.min(contours.size(), 1000); i++) {
          const contour = contours.get(i)
          try {
            const rect = cv.minAreaRect(contour),
              { width, height } = rect.size
            if (Math.min(width, height) < 3) continue
            const bounds = cv.boundingRect(contour)
            let score = 0,
              count = 0
            for (let y = bounds.y; y < Math.min(mh, bounds.y + bounds.height); y++)
              for (let x = bounds.x; x < Math.min(mw, bounds.x + bounds.width); x++) {
                score += values[y * mw + x]
                count++
              }
            if (!count || score / count < 0.5) continue
            // DB unclip distance = rectangle area * ratio / perimeter.
            const padding = (width * height * 1.6) / (2 * (width + height))
            const points = rectanglePoints(
              rect.center.x,
              rect.center.y,
              width + 2 * padding,
              height + 2 * padding,
              rect.angle,
            ).map(([x, y]): Point => [
              Math.max(0, Math.min(image.cols - 1, (x * image.cols) / mw)),
              Math.max(0, Math.min(image.rows - 1, (y * image.rows) / mh)),
            ])
            if (distance(points[0], points[1]) > 3 && distance(points[0], points[3]) > 3) boxes.push(points)
          } finally {
            contour.delete()
          }
        }
        return boxes.sort((a, b) => a[0][1] - b[0][1] || a[0][0] - b[0][0])
      } finally {
        mask.delete()
        dilated.delete()
        kernel.delete()
        contours.delete()
        hierarchy.delete()
      }
    } finally {
      for (const output of Object.values(outputs)) output.dispose()
    }
  } finally {
    input?.dispose()
    resized.delete()
  }
}
function cropLine(cv: CV, image: Mat, points: Point[]): Mat {
  const width = Math.max(
    1,
    Math.round(Math.max(distance(points[0], points[1]), distance(points[2], points[3]))),
  )
  const height = Math.max(
    1,
    Math.round(Math.max(distance(points[0], points[3]), distance(points[1], points[2]))),
  )
  const source = cv.matFromArray(4, 1, cv.CV_32FC2, points.flat()),
    destination = cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, width, 0, width, height, 0, height])
  const matrix = cv.getPerspectiveTransform(source, destination),
    crop = new cv.Mat()
  try {
    cv.warpPerspective(image, crop, matrix, new cv.Size(width, height), cv.INTER_CUBIC, cv.BORDER_REPLICATE)
    return crop
  } catch (error) {
    crop.delete()
    throw error
  } finally {
    source.delete()
    destination.delete()
    matrix.delete()
  }
}
