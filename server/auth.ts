import type { Env } from './types'
import { insist } from './types'
export const cookieName = 'splitly_session'
export async function hash(value: string) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))
  return Array.from(bytes, (x) => x.toString(16).padStart(2, '0')).join('')
}
export function secret() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (x) => x.toString(16).padStart(2, '0')).join(
    '',
  )
}
export function sameOrigin(request: Request) {
  if (['GET', 'HEAD'].includes(request.method)) return
  insist(request.headers.get('Origin') === new URL(request.url).origin, '請從 Splitly 網站進行操作')
}
export async function session(request: Request, env: Env) {
  const token = request.headers
    .get('Cookie')
    ?.split(';')
    .map((x) => x.trim())
    .find((x) => x.startsWith(cookieName + '='))
    ?.slice(cookieName.length + 1)
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null
  const row = await env.DB.prepare('SELECT member_id FROM sessions WHERE token_hash = ? AND expires_at > ?')
    .bind(await hash(token), Date.now())
    .first<{ member_id: string }>()
  return row?.member_id || null
}
export async function createSession(request: Request, env: Env) {
  const id = crypto.randomUUID(),
    token = secret(),
    age = 60 * 60 * 24 * 180
  await env.DB.batch([
    env.DB.prepare('INSERT INTO members (id,name,color,tagline,claimed) VALUES (?,?,?,?,1)').bind(
      id,
      '我',
      'sage',
      '訪客',
    ),
    env.DB.prepare('INSERT INTO sessions VALUES (?,?,?)').bind(
      await hash(token),
      id,
      Date.now() + age * 1000,
    ),
  ])
  return {
    id,
    cookie: `${cookieName}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${new URL(request.url).protocol === 'https:' ? '; Secure' : ''}`,
  }
}
