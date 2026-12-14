import type { Env } from './types'
import { insist, json } from './types'
export const securityHeaders: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
  'Permissions-Policy': 'camera=(self), microphone=(), geolocation=(), payment=(), usb=()',
}
export function secure(response: Response) {
  const result = new Response(response.body, response)
  for (const [name, value] of Object.entries(securityHeaders))
    if (!result.headers.has(name)) result.headers.set(name, value)
  return result
}
export async function limitWrites(request: Request, env: Env, actor?: string) {
  if (['GET', 'HEAD'].includes(request.method)) return null
  const limiter = actor ? env.API_WRITE_LIMITER : env.SESSION_LIMITER
  insist(limiter, '尚未設定 API 請求限制綁定', 503)
  const key = actor
    ? `splitly:member:${actor}`
    : `splitly:ip:${request.headers.get('CF-Connecting-IP') || 'local'}`
  if (!(await limiter.limit({ key })).success)
    return json({ error: '操作過於頻繁，請稍候一分鐘再試' }, 429, { 'Retry-After': '60' })
  return null
}
