import { z } from 'zod'
import { canManage, type Data } from '../src/lib/domain'
import { hash, secret } from './auth'
import { integrity } from './permissions'
import {
  activityRow,
  bundle,
  commit,
  fromBundle,
  guarded,
  loadLedger,
  membershipStatements,
  saveBundle,
} from './store'
import { bodyJson, insist, json, type Env } from './types'
interface Invite {
  token_hash: string
  activity_id: string
  restaurant_id: string | null
  claim_member_id: string | null
  expires_at: number
  used_by: string | null
}
const tokenInput = z.object({ token: z.string().regex(/^[a-f0-9]{64}$/) })
export async function createInvite(request: Request, env: Env, actor: string) {
  const input = z
    .object({
      activityId: z.string(),
      restaurantId: z.string().nullable().optional(),
      memberId: z.string().nullable().optional(),
    })
    .parse(await bodyJson(request))
  const row = await activityRow(env, input.activityId)
  insist(row, '活動不存在', 404)
  const data = fromBundle(JSON.parse(row.bundle)),
    a = data.activities[0],
    r = data.restaurants.find((r) => r.id === input.restaurantId)
  insist(
    input.restaurantId ? r && canManage(data, r, actor) : a.hostId === actor,
    '只有主揪或該餐廳建立者可建立邀請',
  )
  if (input.memberId) {
    insist(
      !input.restaurantId && a.hostId === actor && a.memberIds.includes(input.memberId),
      '只有主揪可邀請認領既有成員',
    )
    const member = await env.DB.prepare('SELECT claimed FROM members WHERE id=?')
      .bind(input.memberId)
      .first<{ claimed: number }>()
    insist(member && !member.claimed, '這位成員已綁定裝置，請使用新增成員邀請', 400)
  }
  const count = await env.DB.prepare(
    'SELECT COUNT(*) AS count FROM invites WHERE activity_id=? AND expires_at>? AND used_by IS NULL',
  )
    .bind(a.id, Date.now())
    .first<{ count: number }>()
  insist((count?.count || 0) < 30, '有效邀請已達 30 筆，請先撤銷舊邀請', 429)
  const token = secret(),
    expires = Date.now() + 7 * 86400000
  await env.DB.prepare('INSERT INTO invites VALUES (?,?,?,?,?,NULL)')
    .bind(await hash(token), a.id, input.restaurantId || null, input.memberId || null, expires)
    .run()
  return json({ token, expiresAt: expires })
}
async function validInvite(env: Env, token: string) {
  const invite = await env.DB.prepare('SELECT * FROM invites WHERE token_hash=?')
    .bind(await hash(token))
    .first<Invite>()
  insist(invite && invite.expires_at > Date.now(), '邀請不存在或已過期', 404)
  const row = await activityRow(env, invite.activity_id)
  insist(row, '活動已被刪除', 404)
  const data = fromBundle(JSON.parse(row.bundle))
  insist(
    !invite.restaurant_id || data.restaurants.some((r) => r.id === invite.restaurant_id),
    '邀請的餐廳已不存在',
    404,
  )
  return { invite, row, data }
}
export async function previewInvite(request: Request, env: Env) {
  const { token } = tokenInput.parse(await bodyJson(request)),
    { invite, data } = await validInvite(env, token)
  insist(!invite.used_by, '邀請已使用，請向主揪索取新連結', 410)
  const name = invite.claim_member_id
    ? await env.DB.prepare('SELECT name FROM members WHERE id=?')
        .bind(invite.claim_member_id)
        .first<{ name: string }>()
    : null
  return json({
    activityName: data.activities[0].name,
    restaurantName: data.restaurants.find((r) => r.id === invite.restaurant_id)?.name,
    memberName: name?.name,
  })
}
function replaceId<T>(value: T, oldId: string, newId: string): T {
  if (typeof value === 'string') return (value === oldId ? newId : value) as T
  if (Array.isArray(value)) return value.map((x) => replaceId(x, oldId, newId)) as T
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, replaceId(v, oldId, newId)])) as T
  return value
}
export async function joinInvite(request: Request, env: Env, actor: string) {
  const { token, name } = tokenInput
    .extend({ name: z.string().trim().min(1).max(80) })
    .parse(await bodyJson(request))
  const { invite, row, data } = await validInvite(env, token),
    a = data.activities[0]
  if (invite.used_by === actor) return json(await loadLedger(env, actor))
  insist(!invite.used_by, '邀請已使用，請索取新的邀請', 410)
  if (a.memberIds.includes(actor)) {
    insist(
      !invite.claim_member_id || invite.claim_member_id === actor,
      '你已在此活動中，無法再認領另一位成員',
      400,
    )
    return json(await loadLedger(env, actor))
  }
  let next: Data
  if (invite.claim_member_id) {
    const m = await env.DB.prepare('SELECT claimed FROM members WHERE id=?')
      .bind(invite.claim_member_id)
      .first<{ claimed: number }>()
    insist(m && !m.claimed && a.memberIds.includes(invite.claim_member_id), '此成員已被認領', 409)
    next = replaceId(data, invite.claim_member_id, actor)
  } else {
    next = {
      ...data,
      activities: [{ ...a, memberIds: [...a.memberIds, actor] }],
      restaurants: data.restaurants.map((r) =>
        r.id === invite.restaurant_id ? { ...r, memberIds: [...r.memberIds, actor] } : r,
      ),
    }
  }
  // Joining never changes existing expense shares or automatically adds the guest to other restaurants.
  integrity(next)
  const b = bundle(next, a.id),
    { statements, guard } = guarded(env, a.id, row.revision)
  statements.push(
    saveBundle(env, b, row.revision),
    ...membershipStatements(env, b),
    env.DB.prepare('UPDATE members SET name=? WHERE id=?').bind(name, actor),
    env.DB.prepare('UPDATE invites SET used_by=? WHERE token_hash=? AND used_by IS NULL').bind(
      actor,
      invite.token_hash,
    ),
  )
  await commit(env, statements, guard)
  return json(await loadLedger(env, actor))
}
export async function revokeInvites(request: Request, env: Env, actor: string) {
  const { activityId } = z.object({ activityId: z.string() }).parse(await bodyJson(request)),
    row = await activityRow(env, activityId)
  insist(row && fromBundle(JSON.parse(row.bundle)).activities[0].hostId === actor, '只有主揪可撤銷邀請')
  await env.DB.prepare('DELETE FROM invites WHERE activity_id=? AND used_by IS NULL').bind(activityId).run()
  return json({ ok: true })
}
