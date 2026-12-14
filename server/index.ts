import { menuRecognition } from './menu-ai'
import { secure, limitWrites } from './security'
import { ZodError, z } from 'zod'
import { cleanup } from './cleanup'
import { cookieName, createSession, hash, sameOrigin, secret, session } from './auth'
import { createInvite, joinInvite, previewInvite, revokeInvites } from './invites'
import { profile, writeLedger } from './ledger'
import { readPhoto, uploadPhotos, deletePhoto } from './photos'
import { loadLedger } from './store'
import { ApiError, bodyJson, insist, json, type Env } from './types'
import { importLedger } from './import'
const handler = {
  async scheduled(_event: unknown, env: Env) {
    await cleanup(env)
  },
  async fetch(request: Request, env: Env): Promise<Response> {
    const path = new URL(request.url).pathname
    if (!path.startsWith('/api/')) return env.ASSETS.fetch(request)
    try {
      sameOrigin(request)
      insist(env.DB && env.MENU_PHOTOS, '尚未設定 Cloudflare D1／R2 綁定', 503)
      if (path === '/api/session' || path === '/api/session/recover') {
        const limited = await limitWrites(request, env)
        if (limited) return limited
      }
      if (path === '/api/session' && request.method === 'POST') {
        const existing = await session(request, env)
        if (existing) return json({ memberId: existing })
        const created = await createSession(request, env)
        return json({ memberId: created.id }, 201, { 'Set-Cookie': created.cookie })
      }
      if (path === '/api/session/recover' && request.method === 'POST') {
        const { token } = z
          .object({ token: z.string().regex(/^[a-f0-9]{64}$/) })
          .parse(await bodyJson(request))
        const row = await env.DB.prepare(
          'SELECT member_id FROM recoveries WHERE token_hash=? AND expires_at>?',
        )
          .bind(await hash(token), Date.now())
          .first<{ member_id: string }>()
        insist(row, '裝置恢復連結無效或已過期', 404)
        const next = secret(),
          age = 180 * 86400
        await env.DB.prepare('INSERT INTO sessions VALUES (?,?,?)')
          .bind(await hash(next), row.member_id, Date.now() + age * 1000)
          .run()
        return json({ memberId: row.member_id }, 200, {
          'Set-Cookie': `${cookieName}=${next}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${new URL(request.url).protocol === 'https:' ? '; Secure' : ''}`,
        })
      }
      const actor = await session(request, env)
      insist(actor, '訪客身分已過期，請重新載入或使用恢復連結', 401)
      const limited = await limitWrites(request, env, actor)
      if (limited) return limited
      if (path === '/api/ledger' && request.method === 'GET') return json(await loadLedger(env, actor))
      if (path === '/api/ledger' && request.method === 'POST') return await writeLedger(request, env, actor)
      if (path === '/api/profile' && request.method === 'PUT') return await profile(request, env, actor)
      if (path === '/api/import' && request.method === 'POST') return await importLedger(request, env, actor)
      if (path === '/api/invites' && request.method === 'POST') return await createInvite(request, env, actor)
      if (path === '/api/invites' && request.method === 'DELETE')
        return await revokeInvites(request, env, actor)
      if (path === '/api/invites/preview' && request.method === 'POST')
        return await previewInvite(request, env)
      if (path === '/api/invites/join' && request.method === 'POST')
        return await joinInvite(request, env, actor)
      if (path === '/api/session/recovery' && request.method === 'POST') {
        const token = secret()
        await env.DB.prepare(
          'INSERT INTO recoveries VALUES (?,?,?) ON CONFLICT(member_id) DO UPDATE SET token_hash=excluded.token_hash, expires_at=excluded.expires_at',
        )
          .bind(await hash(token), actor, Date.now() + 365 * 86400000)
          .run()
        return json({ token })
      }
      const recognition = path.match(/^\/api\/restaurants\/([0-9a-f-]{36})\/menu-recognition$/)
      if (recognition && ['GET', 'POST'].includes(request.method))
        return await menuRecognition(request, env, actor, recognition[1])
      const photo = path.match(/^\/api\/photos\/([0-9a-f-]{36})$/)
      if (photo && request.method === 'GET') return await readPhoto(env, actor, photo[1])
      if (photo && request.method === 'DELETE') return await deletePhoto(env, actor, photo[1])
      const upload = path.match(/^\/api\/restaurants\/([0-9a-f-]{36})\/photos$/)
      if (upload && request.method === 'POST') return await uploadPhotos(request, env, actor, upload[1])
      return json({ error: '找不到 API' }, 404)
    } catch (error) {
      if (error instanceof ApiError) return json({ error: error.message }, error.status)
      if (error instanceof ZodError) return json({ error: '資料格式錯誤：' + error.issues[0]?.message }, 400)
      console.error('Splitly API failure', error instanceof Error ? error.name : 'unknown')
      return json({ error: '雲端儲存暫時無法使用，請稍後再試' }, 500)
    }
  },
}

export default {
  scheduled: handler.scheduled,
  async fetch(request: Request, env: Env) {
    return secure(await handler.fetch(request, env))
  },
}
