import type { Env } from './types'
export async function cleanup(env: Env) {
  const keys = (
    await env.DB.prepare('SELECT object_key FROM object_deletions ORDER BY created_at LIMIT 100').all<{
      object_key: string
    }>()
  ).results.map((x) => x.object_key)
  if (keys.length) {
    await env.MENU_PHOTOS.delete(keys)
    await env.DB.batch(
      keys.map((key) => env.DB.prepare('DELETE FROM object_deletions WHERE object_key=?').bind(key)),
    )
  }
  const now = Date.now()
  await env.DB.batch([
    env.DB.prepare('DELETE FROM menu_ai_usage WHERE expires_at < ?').bind(now),
    env.DB.prepare('DELETE FROM menu_ai_circuit WHERE blocked_until < ?').bind(now),
    env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now),
    env.DB.prepare('DELETE FROM invites WHERE expires_at < ?').bind(now),
    env.DB.prepare('DELETE FROM recoveries WHERE expires_at < ?').bind(now),
  ])
}
