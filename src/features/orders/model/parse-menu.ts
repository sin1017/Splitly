import { Converter } from 'opencc-js/cn2t'
import { menuCategories } from './menu-categories'
export interface MenuDraft {
  id: string
  name: string
  price: string
  category: string
  recognizedCategory?: boolean
  description: string
  selected: boolean
  warnings: string[]
  source: string
  page: number
  sourceBox?: { x0: number; y0: number; x1: number; y1: number }
}
export interface OcrLine {
  text: string
  confidence?: number
  rawText?: string
  category?: string
  bbox?: { x0: number; y0: number; x1: number; y1: number }
}
const traditional = Converter({ from: 'cn', to: 'tw' })
export const normalizeMenuText = (text: string) =>
  traditional(text)
    .normalize('NFKC')
    .replace(/(?<=[\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g, '')
    .replace(/\s+/g, ' ')
    .trim()
const normalize = normalizeMenuText
const headings: Record<string, string> = {
  mains: '主食',
  'main courses': '主食',
  drinks: '飲料',
  beverages: '飲料',
  soups: '湯',
  desserts: '甜點',
  sides: '小菜',
  mushroom: '菇類',
  meat: '肉品',
  'sea food': '海鮮',
  seafood: '海鮮',
  vegetable: '蔬菜',
  vegetables: '蔬菜',
  grilled: '燒烤',
  food: '主食',
  meatball: '丸餃',
  dessert: '甜點',
  肉品類: '肉品',
  海味: '海鮮',
  私房料理: '燒烤',
  涮品丸滑: '丸餃',
  麵類: '主食',
  飯類: '主食',
  主餐: '主食',
  湯品: '湯',
  飲品: '飲料',
  甜品: '甜點',
}
const amountPattern = /(?:NT\s*\$|\$)?\s*(\d{1,3}(?:,\d{3})+|\d+)(\.\d{1,2})?\s*(?:元|圓)?/gi
const onlyPrice = (text: string) =>
  /^(?:NT\s*\$|\$)?\s*\d+(?:\.\d{1,2})?\s*(?:元|圓)?$/i.test(normalize(text))
function headingCategory(text: string) {
  const heading = normalize(text)
    .replace(/^[【[「]|[】\]」:：]$/g, '')
    .trim()
  const chinese = heading.replace(/[A-Za-z][A-Za-z ]*$/, '').trim()
  if (chinese.length < 15 && /(?:山珍|菇).*(?:類|味)$/.test(chinese)) return '菇類'
  return (
    headings[heading.toLowerCase()] ||
    headings[chinese] ||
    (menuCategories.includes(chinese as (typeof menuCategories)[number]) ? chinese : undefined)
  )
}
function orderedLines(lines: OcrLine[]) {
  const copy = lines.map((l) => ({ ...l, rawText: l.text, text: normalize(l.text) })),
    used = new Set<number>(),
    pairedNames = new Set<number>()
  const headers = copy.filter((l) => l.bbox && headingCategory(l.text))
  for (const line of copy) {
    if (!line.bbox || headingCategory(line.text)) continue
    const box = line.bbox
    const applicable = headers
      .filter((header) => {
        const h = header.bbox!,
          tolerance = (h.y1 - h.y0) * 0.8
        if (h.y0 > box.y0 || h.x0 > box.x0 + tolerance) return false
        const right = headers
          .filter(
            (other) =>
              other.bbox!.x0 > h.x0 + tolerance &&
              Math.abs(other.bbox!.y0 - h.y0) < Math.max(h.y1 - h.y0, other.bbox!.y1 - other.bbox!.y0) * 1.5,
          )
          .sort((a, b) => a.bbox!.x0 - b.bbox!.x0)[0]
        const fallback = headers
          .filter((other) => other.bbox!.x0 > h.x0 + tolerance)
          .sort((a, b) => a.bbox!.x0 - b.bbox!.x0)[0]
        const boundary = right || fallback
        return !boundary || box.x0 < boundary.bbox!.x0 - tolerance
      })
      .sort((a, b) => b.bbox!.y0 - a.bbox!.y0 || b.bbox!.x0 - a.bbox!.x0)
    line.category = applicable[0] ? headingCategory(applicable[0].text) : undefined
  }
  // OCR sometimes separates a right-aligned price column into a different block.
  for (let i = 0; i < copy.length; i++) {
    const price = copy[i]
    if (!price.bbox || !onlyPrice(price.text)) continue
    const box = price.bbox
    const candidates = copy
      .map((line, index) => ({ line, index }))
      .filter(
        ({ line, index }) =>
          !used.has(index) &&
          !pairedNames.has(index) &&
          !headingCategory(line.text) &&
          index !== i &&
          line.bbox &&
          line.bbox.x1 <= box.x0 &&
          !/\d/.test(line.text) &&
          Math.abs((line.bbox.y0 + line.bbox.y1 - box.y0 - box.y1) / 2) <=
            Math.max(box.y1 - box.y0, line.bbox.y1 - line.bbox.y0) * 0.6,
      )
      .sort((a, b) => b.line.bbox!.x1 - a.line.bbox!.x1)
    const found = candidates[0]
    if (found) {
      found.line.text += ' ' + price.text
      found.line.rawText += ' ' + price.rawText
      pairedNames.add(found.index)
      found.line.bbox = {
        x0: found.line.bbox!.x0,
        y0: Math.min(found.line.bbox!.y0, box.y0),
        x1: box.x1,
        y1: Math.max(found.line.bbox!.y1, box.y1),
      }
      if (price.confidence !== undefined)
        found.line.confidence = Math.min(found.line.confidence ?? 100, price.confidence)
      used.add(i)
    }
  }
  return copy
    .filter((_, i) => !used.has(i))
    .sort((a, b) =>
      a.bbox && b.bbox
        ? Math.abs(a.bbox.y0 - b.bbox.y0) > Math.min(a.bbox.y1 - a.bbox.y0, b.bbox.y1 - b.bbox.y0) * 0.6
          ? a.bbox.y0 - b.bbox.y0
          : a.bbox.x0 - b.bbox.x0
        : 0,
    )
}
export function parseMenu(lines: OcrLine[], page = 1): MenuDraft[] {
  const result: MenuDraft[] = []
  let category = '其他',
    last: MenuDraft | undefined,
    sourceBox: OcrLine['bbox']
  function add(name: string, price: string, source: string, confidence?: number, warnings: string[] = []) {
    if (!name.trim()) return
    if (!price) warnings.push('未辨識到單一價格，請補填')
    if (confidence !== undefined && confidence < 85) warnings.push('辨識信心偏低，請對照照片')
    const row: MenuDraft = {
      id: crypto.randomUUID(),
      name: name.trim(),
      price,
      category,
      recognizedCategory: category !== '其他',
      description: '',
      selected: !!price && !warnings.length,
      warnings,
      source,
      page,
      sourceBox,
    }
    result.push(row)
    last = row
  }
  for (const line of orderedLines(lines)) {
    sourceBox = line.bbox
    const raw = line.rawText || line.text,
      text = line.text.replace(/^(?:[A-Za-z]\d{1,3}|\d{1,3}[.、])\s+/, '')
    if (!text) continue
    const heading = headingCategory(text)
    if (heading) {
      category = heading
      last = undefined
      continue
    }
    if (line.category) category = line.category
    if (
      /https?:|www\.|@|(?:\d[ -]?){7,}|[縣市].{0,20}[路街].{0,20}(?:號|樓)|^\+?\d[\d() -]{7,}$/.test(text)
    ) {
      last = undefined
      continue
    }
    if (/^[A-Za-z .·&-]+$/.test(text)) continue
    if (/^(?:服務費|最低消費|低消|加收|營業|電話|訂位|地址)/.test(text)) {
      last = undefined
      continue
    }
    if (
      last &&
      /^(?:[（(]|使用|選用|嚴選|內含|含有?|微辣|小辣|中辣|大辣|辣度|過敏|食材|成分|搭配|風味|口感|Ingredients?:|Contains |Allergens?:|Served with )/i.test(
        text,
      ) &&
      !/(?:\$|元|圓)/.test(text)
    ) {
      last.description = [last.description, text].filter(Boolean).join('\n')
      last.source += '\n' + raw
      continue
    }
    const allMatches = [...text.matchAll(amountPattern)]
    if (
      allMatches.length > 1 &&
      (/(?:(?:大|中|小)(?:杯|份|碗)?|(?:^|[\s（(])(?:S|M|L)[）)]?)\s*(?:NT\s*\$|\$)?\s*\d/i.test(text) ||
        /\d\s*[/／]\s*\d/.test(text))
    ) {
      add(text, '', raw, line.confidence, ['含多種規格或價格，請拆成各別品項'])
      continue
    }
    const matches = allMatches.filter(
      (m) => !/^\s*(?:%|(?:ml|kg|g|cc|oz)\b|人|份|顆|杯|片)/i.test(text.slice(m.index! + m[0].length)),
    )
    let offset = 0,
      added = false
    for (const m of matches) {
      const name = text
        .slice(offset, m.index)
        .replace(/[.·…•\s]+$/g, '')
        .trim()
      if (!name) continue
      const price = m[1].replace(/,/g, '') + (m[2] || '')
      if (Number(price) > 10_000_000) continue
      add(name, price, raw, line.confidence)
      added = true
      offset = m.index! + m[0].length
    }
    if (added) {
      const tail = text.slice(offset).trim()
      if (tail && last) last.description = tail
    } else if (!onlyPrice(text)) add(text, '', raw, line.confidence)
  }
  return result
}
