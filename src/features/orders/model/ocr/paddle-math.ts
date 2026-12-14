/** PP-OCRv5 expects BGR, CHW, normalized to [-1, 1]. */
export function normalizedTensor(pixels: Uint8Array, width: number, height: number, paddedWidth = width) {
  const plane = paddedWidth * height,
    data = new Float32Array(plane * 3)
  // Padding stays zero in normalized space, matching Paddle's recognition preprocessing.
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      for (let c = 0; c < 3; c++)
        data[c * plane + y * paddedWidth + x] = pixels[(y * width + x) * 3 + c] / 127.5 - 1
  return data
}
export function decodeCtc(data: Float32Array, steps: number, classes: number, dictionary: string[]) {
  if (classes !== dictionary.length + 2) throw new Error('辨識模型與字典版本不相符，請重新整理後重試')
  let text = '',
    total = 0,
    count = 0,
    previous = -1
  for (let t = 0; t < steps; t++) {
    let best = 0,
      score = -Infinity
    for (let c = 0; c < classes; c++) {
      const value = data[t * classes + c]
      if (value > score) {
        score = value
        best = c
      }
    }
    if (best !== 0 && best !== previous) {
      text += best === classes - 1 ? ' ' : dictionary[best - 1]
      total += score
      count++
    }
    previous = best
  }
  return { text: text.trim(), confidence: count ? (total / count) * 100 : 0 }
}
export type Point = [number, number]
export function rectanglePoints(
  cx: number,
  cy: number,
  width: number,
  height: number,
  angle: number,
): Point[] {
  const radians = (angle * Math.PI) / 180,
    cos = Math.cos(radians),
    sin = Math.sin(radians)
  const points = [
    [-width / 2, -height / 2],
    [width / 2, -height / 2],
    [width / 2, height / 2],
    [-width / 2, height / 2],
  ].map(([x, y]): Point => [cx + x * cos - y * sin, cy + x * sin + y * cos])
  // Order corners by x, then y; supports photographed menus with moderate skew.
  points.sort((a, b) => a[0] - b[0])
  const left = points.slice(0, 2).sort((a, b) => a[1] - b[1]),
    right = points.slice(2).sort((a, b) => a[1] - b[1])
  return [left[0], right[0], right[1], left[1]]
}
