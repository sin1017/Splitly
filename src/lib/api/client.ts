export class CloudError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}
export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch('/api' + path, {
      ...options,
      credentials: 'same-origin',
      headers: {
        ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
        ...options.headers,
      },
    })
  } catch {
    throw new CloudError(0, '無法連上雲端，請確認網路後重試；尚未儲存這次修改')
  }
  const local =
    typeof window !== 'undefined' && ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)
  if (!response.ok && !response.headers.get('Content-Type')?.includes('application/json')) {
    const hint = local
      ? '請確認 pnpm dev 已啟動前後端；分開啟動時，後端需執行 pnpm dev:api（8888 埠）'
      : '請稍後重試，並檢查 Cloudflare Worker 的執行日誌'
    throw new CloudError(response.status, `API 連線失敗（HTTP ${response.status}）。${hint}`)
  }
  if (!response.headers.get('Content-Type')?.includes('application/json'))
    throw new CloudError(503, 'API 回傳了網頁而非資料，請檢查 /api 路由與 Workers 部署設定')
  let result
  try {
    result = await response.json()
  } catch {
    throw new CloudError(response.ok ? 502 : response.status, 'API 回應格式錯誤，請檢查後端執行日誌')
  }
  if (!response.ok) throw new CloudError(response.status, result.error || '操作失敗')
  return result as T
}
