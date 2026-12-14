import { expect, it } from 'vitest'
import { normalizedTensor, decodeCtc } from '../model/ocr/paddle-math'
it('normalizes BGR into separate planes and pads recognition tensors with zeros', () => {
  const result = normalizedTensor(new Uint8Array([0, 127, 255]), 1, 1, 2)
  expect([result[0], result[1], result[3], result[4], result[5]]).toEqual([-1, 0, 0, 1, 0])
  expect(result[2]).toBeCloseTo(127 / 127.5 - 1, 7)
})
it('decodes CTC blanks, duplicate tokens and the space token using the model dictionary', () => {
  const indices = [0, 1, 1, 0, 1, 3, 2],
    classes = 4,
    data = new Float32Array(indices.length * classes)
  indices.forEach((value, index) => {
    data[index * classes + value] = 0.95
  })
  expect(decodeCtc(data, indices.length, classes, ['牛', '肉']).text).toBe('牛牛 肉')
  expect(() => decodeCtc(data, indices.length, classes, ['牛'])).toThrow('字典')
})
