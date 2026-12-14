// @vitest-environment node
import { createRequire } from 'node:module'
import type { CV } from '../model/ocr/paddle-engine'
import { expect, it } from 'vitest'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { PNG } from 'pngjs'
import { createPaddleEngine } from '../model/ocr/paddle-engine'
import { parseMenu } from '../model/parse-menu'
it('runs the actual PP-OCRv5 WASM engine on Traditional Chinese image pixels', async () => {
  const cv: CV = createRequire(import.meta.url)('@techstark/opencv-js')
  const engine = await createPaddleEngine(
    {
      detection: await readFile('public/ocr/ch_PP-OCRv5_det_mobile.onnx'),
      recognition: await readFile('public/ocr/ch_PP-OCRv5_rec_mobile.onnx'),
      dictionary: await readFile('public/ocr/characters.txt', 'utf8'),
      wasmPath: resolve('public/ocr') + '/',
    },
    cv,
  )
  try {
    const image = PNG.sync.read(await readFile('src/features/orders/__tests__/fixtures/printed-menu.png'))
    const lines = await engine.detect(image, () => {})
    const rows = parseMenu(lines)
    const text = lines.map((l) => l.text).join('\n')
    expect(
      rows.find((r) => r.name.includes('牛肉麵')),
      text,
    ).toMatchObject({ price: '180' })
    expect(
      rows.find((r) => r.name.includes('紅茶')),
      text,
    ).toMatchObject({ price: '30', category: '飲料' })
    expect(
      rows.find((r) => r.name.includes('玉米濃湯')),
      text,
    ).toMatchObject({ price: '60' })
  } finally {
    await engine.release()
  }
}, 90_000)

// Opt-in real-photo evaluation; the user's photo and generated output stay outside the repository.
if (process.env.SPLITLY_OCR_SAMPLE) {
  it('evaluates the supplied real menu through the browser engine', async () => {
    const { writeFile } = await import('node:fs/promises')
    const cv: CV = createRequire(import.meta.url)('@techstark/opencv-js')
    const engine = await createPaddleEngine(
      {
        detection: await readFile('public/ocr/ch_PP-OCRv5_det_mobile.onnx'),
        recognition: await readFile('public/ocr/ch_PP-OCRv5_rec_mobile.onnx'),
        dictionary: await readFile('public/ocr/characters.txt', 'utf8'),
        wasmPath: resolve('public/ocr') + '/',
      },
      cv,
    )
    try {
      const image = PNG.sync.read(await readFile(process.env.SPLITLY_OCR_SAMPLE!))
      const lines = await engine.detect(image, () => {})
      const rows = parseMenu(lines)
      const expected = [
        ['竹笙', '180'],
        ['牛小排', '580'],
        ['豬五花', '300'],
        ['牛培根', '320'],
        ['雪白菇', '160'],
        ['黑美人', '180'],
        ['袖珍菇', '120'],
        ['絲瓜', '100'],
        ['山藥', '180'],
        ['玉米', '120'],
        ['腐竹', '100'],
        ['娃娃菜', '120'],
        ['酥脆油條', '100'],
        ['香煎豆包', '100'],
        ['白飯', '25'],
        ['冬粉', '50'],
        ['山野朵朵珍香飯', '268'],
        ['芝士丸', '120'],
        ['北港貢丸', '120'],
        ['厚打墨魚滑', '200'],
      ]
      const missing = expected.filter(
        ([name, price]) => !rows.some((row) => row.name === name && row.price === price),
      )
      console.log({
        realSampleAnchors: expected.length - missing.length,
        missing,
        rows: rows.length,
        selected: rows.filter((r) => r.selected).length,
      })
      if (process.env.SPLITLY_OCR_OUTPUT)
        await writeFile(process.env.SPLITLY_OCR_OUTPUT, JSON.stringify({ lines, rows, missing }, null, 2))
      expect(missing.length).toBeLessThanOrEqual(2)
      expect(rows.some((row) => /基隆路|\d{7}/.test(row.name))).toBe(false)
    } finally {
      await engine.release()
    }
  }, 90_000)
}
