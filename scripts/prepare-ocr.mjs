import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { mkdir, copyFile, readFile, writeFile, rename, rm } from 'node:fs/promises'
import { createHash } from 'node:crypto'
const require = createRequire(import.meta.url)
const target = resolve('public/ocr')
const ort = dirname(dirname(require.resolve('onnxruntime-web')))
await mkdir(target, { recursive: true })
// Remove legacy Tesseract files so they cannot accidentally remain in a deployment.
for (const name of ['core', 'lang', 'worker.min.js', 'worker.min.js.LICENSE.txt', 'LICENSE-tesseract.txt'])
  await rm(resolve(target, name), { recursive: true, force: true })
for (const name of ['ort-wasm-simd-threaded.wasm', 'ort-wasm-simd-threaded.mjs'])
  await copyFile(resolve(ort, 'dist', name), resolve(target, name))
const models = [
  ['det', '4d97c44a20d30a81aad087d6a396b08f786c4635742afc391f6621f5c6ae78ae'],
  ['rec', '5825fc7ebf84ae7a412be049820b4d86d77620f204a041697b0494669b1742c5'],
]
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex')
for (const [task, expected] of models) {
  const name = `ch_PP-OCRv5_${task}_mobile.onnx`,
    path = resolve(target, name)
  try {
    if (sha(await readFile(path)) === expected) continue
  } catch {
    /* Download missing model. */
  }
  const url = `https://www.modelscope.cn/models/RapidAI/RapidOCR/resolve/v3.10.0/onnx/PP-OCRv5/${task}/${name}`
  console.log(`Preparing local OCR model: ${name}`)
  const response = await fetch(url, { signal: AbortSignal.timeout(120_000) })
  if (!response.ok) throw new Error(`OCR model download failed: HTTP ${response.status}`)
  const bytes = Buffer.from(await response.arrayBuffer())
  if (sha(bytes) !== expected) throw new Error(`OCR model checksum mismatch: ${name}`)
  await writeFile(path + '.tmp', bytes)
  await rename(path + '.tmp', path)
}
await copyFile(resolve('scripts/ocr-assets/ppocrv5-characters.txt'), resolve(target, 'characters.txt'))
await copyFile(resolve('scripts/ocr-assets/NOTICE.txt'), resolve(target, 'NOTICE.txt'))

// The upstream UMD uses top-level `this`, which is undefined inside a module Worker.
// Expose a namespace (not the self-resolving OpenCV thenable) to avoid import deadlocks.
const cvPath = require.resolve('@techstark/opencv-js')
const cvSource = (await readFile(cvPath, 'utf8')).replace('(this,function()', '(globalThis,function()')
await writeFile(resolve(target, 'opencv.mjs'), cvSource + '\nexport const cv = globalThis.cv;\n')

await copyFile(
  resolve('scripts/ocr-assets/LICENSE-APACHE-2.0.txt'),
  resolve(target, 'LICENSE-APACHE-2.0.txt'),
)
