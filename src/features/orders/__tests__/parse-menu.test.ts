import { expect, it } from 'vitest'
import { parseMenu } from '../model/parse-menu'
import { importMenu, markDuplicates } from '../model/import-menu'
import { createSeed } from '@/mocks/seed'
it('extracts prices, categories and explicit descriptions without inventing ingredient information', () => {
  const rows = parseMenu(
    ['主食', 'A01 紅 燒 牛 肉 麵 … NT$180', '含牛肉、微辣、含小麥', '飲料', '紅茶 30元'].map((text) => ({
      text,
      confidence: 95,
    })),
  )
  expect(rows).toHaveLength(2)
  expect(rows[0]).toMatchObject({
    name: '紅燒牛肉麵',
    price: '180',
    category: '主食',
    description: '含牛肉、微辣、含小麥',
    selected: true,
  })
  expect(rows[1]).toMatchObject({ name: '紅茶', price: '30', category: '飲料', description: '' })
})
it('leaves missing, low confidence and multi-size prices for review', () => {
  const rows = parseMenu([
    { text: '紅茶 M 30 L 45', confidence: 90 },
    { text: '招牌沙拉', confidence: 90 },
    { text: '濃湯 60', confidence: 45 },
  ])
  expect(rows.map((r) => r.selected)).toEqual([false, false, false])
  expect(rows[0].price).toBe('')
  expect(rows[1].price).toBe('')
  expect(rows[2].price).toBe('60')
})
it('pairs geometrically aligned name and price columns', () => {
  const rows = parseMenu([
    { text: '牛肉麵', bbox: { x0: 10, y0: 10, x1: 120, y1: 35 } },
    { text: '紅茶', bbox: { x0: 10, y0: 70, x1: 80, y1: 95 } },
    { text: '180', bbox: { x0: 250, y0: 10, x1: 300, y1: 35 } },
    { text: '30', bbox: { x0: 250, y0: 70, x1: 300, y1: 95 } },
  ])
  expect(rows.map((r) => [r.name, r.price])).toEqual([
    ['牛肉麵', '180'],
    ['紅茶', '30'],
  ])
})
it('splits multiple dishes on one line, handles decimals and excludes service fee notices', () => {
  const rows = parseMenu([{ text: '牛肉麵 180 酸辣湯 60.5' }, { text: '服務費 10%' }])
  expect(rows.map((r) => [r.name, r.price])).toEqual([
    ['牛肉麵', '180'],
    ['酸辣湯', '60.5'],
  ])
})
it('imports only checked rows, records an audit and enforces manager permissions', () => {
  const data = createSeed(),
    r = data.restaurants[0],
    actor = r.creatorId
  const rows = parseMenu([{ text: '新餐點 125.5' }, { text: '未確認品項' }])
  const next = importMenu(data, r, actor, rows)
  expect(next.menu.at(-1)).toMatchObject({
    restaurantId: r.id,
    name: '新餐點',
    price: 12550,
    available: true,
  })
  expect(next.menu.length).toBe(data.menu.length + 1)
  expect(next.audit[0]).toMatchObject({ actorId: actor, action: '匯入辨識菜單' })
  expect(() => importMenu(data, r, 'mei', rows)).toThrow('主揪')
  expect(markDuplicates(rows, next.menu)[0]).toMatchObject({ selected: false })
})
it('keeps categories local to each column and excludes address and phone text', () => {
  const line = (text: string, x: number, y: number, width = 80) => ({
    text,
    confidence: 96,
    bbox: { x0: x, y0: y, x1: x + width, y1: y + 20 },
  })
  const rows = parseMenu([
    line('肉品類', 10, 10),
    line('海味', 300, 10),
    line('猪五花', 10, 50),
    line('300', 200, 50, 40),
    line('草蝦', 300, 50),
    line('260', 500, 50, 40),
    line('蔬菜', 300, 100),
    line('絲瓜', 300, 140),
    line('100', 500, 140, 40),
    line('牛小排', 10, 140),
    line('580', 200, 140, 40),
    line('台北市信義區基隆路一段147巷13號1樓', 10, 300, 400),
    line('02-27570060', 10, 330),
  ])
  expect(rows.map((row) => [row.name, row.price, row.category])).toEqual([
    ['豬五花', '300', '肉品'],
    ['草蝦', '260', '海鮮'],
    ['牛小排', '580', '肉品'],
    ['絲瓜', '100', '蔬菜'],
  ])
  expect(rows[0].source).toContain('猪五花')
})
it('does not reuse one name for two different price boxes', () => {
  const rows = parseMenu([
    { text: '湯品', bbox: { x0: 10, y0: 0, x1: 80, y1: 20 } },
    { text: '玉米濃湯', bbox: { x0: 10, y0: 30, x1: 100, y1: 50 } },
    { text: '60', bbox: { x0: 140, y0: 30, x1: 180, y1: 50 } },
    { text: '90', bbox: { x0: 220, y0: 30, x1: 260, y1: 50 } },
  ])
  expect(rows.map((row) => [row.name, row.price])).toEqual([['玉米濃湯', '60']])
})
