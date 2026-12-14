import { hash } from '../auth'
import type { Env } from '../types'
import { fallbackReasonSchema, type MenuAiFallbackReason } from '../../src/shared/menu-recognition-schema'
export function configured(env: Env) {
  return env.MENU_AI_FREE_ONLY_CONFIRMED === 'true' && !!env.OPENAI_API_KEY?.trim()
}
export async function circuitId(env: Env) {
  // Key changes can recover immediately without retaining the credential itself in D1.
  return hash(`${env.OPENAI_API_KEY || ''}:${env.OPENAI_MENU_MODEL || 'gpt-6.2-sol'}`)
}
export async function availability(env: Env, actor?: string) {
  if (!configured(env)) return { available: false, reason: 'not_configured' as const }
  const id = await circuitId(env),
    now = Date.now()
  const blocked = await env.DB.prepare('SELECT reason FROM menu_ai_circuit WHERE id=? AND blocked_until>?')
    .bind(id, now)
    .first<{ reason: string }>()
  if (blocked)
    return { available: false, reason: fallbackReasonSchema.catch('unavailable').parse(blocked.reason) }
  if (actor) {
    const own = await env.DB.prepare('SELECT requests FROM menu_ai_usage WHERE id=?')
      .bind(`${id}:${new Date(now).toISOString().slice(0, 10)}:${actor}`)
      .first<{ requests: number }>()
    if (own && own.requests >= Math.min(10, dailyLimit(env)))
      return { available: false, reason: 'daily_limit' as const }
  }
  const daily = await env.DB.prepare('SELECT requests FROM menu_ai_usage WHERE id=?')
    .bind(`${id}:${new Date(now).toISOString().slice(0, 10)}`)
    .first<{ requests: number }>()
  if (daily && daily.requests >= dailyLimit(env)) return { available: false, reason: 'daily_limit' as const }
  return { available: true }
}
function dailyLimit(env: Env) {
  const value = Number(env.MENU_AI_DAILY_LIMIT || 20)
  return Number.isInteger(value) && value > 0 ? Math.min(value, 100) : 20
}
export async function reserveRequest(env: Env, actor: string) {
  const now = Date.now(),
    date = new Date(now).toISOString().slice(0, 10),
    id = await circuitId(env)
  const take = async (key: string, limit: number) =>
    !!(await env.DB.prepare(
      'INSERT INTO menu_ai_usage(id,requests,expires_at) VALUES (?,1,?) ON CONFLICT(id) DO UPDATE SET requests=requests+1 WHERE requests<? RETURNING requests',
    )
      .bind(key, now + 2 * 86400000, limit)
      .first())
  // Atomic counters include failed attempts and are never refunded, bounding concurrent requests.
  if (!(await take(`${id}:${date}`, dailyLimit(env)))) return false
  return take(`${id}:${date}:${actor}`, Math.min(10, dailyLimit(env)))
}
export async function block(env: Env, reason: MenuAiFallbackReason) {
  const duration = reason === 'quota_exhausted' ? 3600000 : reason === 'rate_limited' ? 120000 : 60000
  await env.DB.prepare(
    'INSERT INTO menu_ai_circuit VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET reason=excluded.reason,blocked_until=excluded.blocked_until',
  )
    .bind(await circuitId(env), reason, Date.now() + duration)
    .run()
}
