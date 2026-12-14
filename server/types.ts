export interface Statement {
  bind(...values: unknown[]): Statement
  first<T = Record<string, unknown>>(): Promise<T | null>
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>
  run(): Promise<unknown>
}
export interface Database {
  prepare(sql: string): Statement
  batch<T = Record<string, unknown>>(statements: Statement[]): Promise<{ results: T[] }[]>
}
export interface Bucket {
  put(key: string, data: ArrayBuffer, options: { httpMetadata: { contentType: string } }): Promise<unknown>
  get(
    key: string,
  ): Promise<{ body: ReadableStream; httpEtag: string; writeHttpMetadata(headers: Headers): void } | null>
  delete(keys: string | string[]): Promise<void>
}
export interface Env {
  OPENAI_API_KEY?: string
  OPENAI_MENU_MODEL?: string
  MENU_AI_FREE_ONLY_CONFIRMED?: string
  MENU_AI_DAILY_LIMIT?: string
  DB: Database
  MENU_PHOTOS: Bucket
  SESSION_LIMITER: { limit(options: { key: string }): Promise<{ success: boolean }> }
  API_WRITE_LIMITER: { limit(options: { key: string }): Promise<{ success: boolean }> }
  ASSETS: { fetch(request: Request): Promise<Response> }
}
export interface Execution {
  waitUntil(promise: Promise<unknown>): void
}
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}
export function insist(value: unknown, message: string, status = 403): asserts value {
  if (!value) throw new ApiError(status, message)
}
export const json = (value: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(value, { status, headers: { 'Cache-Control': 'no-store', ...headers } })
export async function bodyJson(request: Request, limit = 1_500_000): Promise<unknown> {
  const reader = request.body?.getReader()
  insist(reader, '請提供資料', 400)
  let size = 0
  const chunks: Uint8Array[] = []
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > limit) {
      await reader.cancel()
      throw new ApiError(413, '資料過大，請分次處理')
    }
    chunks.push(value)
  }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const c of chunks) {
    bytes.set(c, offset)
    offset += c.length
  }
  try {
    return JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    throw new ApiError(400, '資料格式錯誤')
  }
}
