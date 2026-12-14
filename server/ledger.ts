import { z } from 'zod'
import { cleanup } from './cleanup'
import { ledgerSchema } from '../src/shared/ledger-schema'
import { canManage, type Member } from '../src/lib/domain'
import { authorize, same, stampAudits } from './permissions'
import {
  activityRow,
  bundle,
  commit,
  empty,
  fromBundle,
  guarded,
  loadLedger,
  membershipStatements,
  saveBundle,
} from './store'
import { ApiError, bodyJson, insist, json, type Env } from './types'
export const commitSchema = z.object({
  activityId: z.string().min(1),
  revision: z.number().int().positive().nullable(),
  data: ledgerSchema,
})
export async function writeLedger(request: Request, env: Env, actor: string) {
  const input = commitSchema.parse(await bodyJson(request)),
    row = await activityRow(env, input.activityId)
  insist(
    row ? row.revision === input.revision : input.revision === null,
    '資料已被其他人更新，請重新載入後再操作',
    409,
  )
  const old = row ? fromBundle(JSON.parse(row.bundle)) : empty(),
    next = fromBundle(bundle(input.data, input.activityId), input.data.members)
  if (!next.activities.length) {
    insist(old.activities[0]?.hostId === actor, '只有主揪可刪除活動')
    const { statements, guard } = guarded(env, input.activityId, row!.revision)
    const photos = (
      await env.DB.prepare('SELECT object_key FROM photos WHERE activity_id=?')
        .bind(input.activityId)
        .all<{ object_key: string }>()
    ).results
    statements.push(
      ...photos.map((p) =>
        env.DB.prepare('INSERT OR IGNORE INTO object_deletions VALUES (?,?)').bind(p.object_key, Date.now()),
      ),
      env.DB.prepare('DELETE FROM activities WHERE id=?').bind(input.activityId),
    )
    await commit(env, statements, guard)
    await cleanup(env).catch(() => undefined)
    return json(await loadLedger(env, actor))
  }
  try {
    authorize(old, next, actor)
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError(400, error instanceof Error ? error.message : '資料內容錯誤')
  }
  if (row && same(bundle(old, input.activityId), bundle(next, input.activityId)))
    return json(await loadLedger(env, actor))
  if (!row) {
    const owned = await env.DB.prepare(
      "SELECT COUNT(*) AS count FROM activities WHERE json_extract(bundle,'$.activities[0].hostId')=?",
    )
      .bind(actor)
      .first<{ count: number }>()
    insist((owned?.count || 0) < 50, '已達建立活動數量的安全上限', 429)
  }
  const a = next.activities[0],
    visible = await loadLedger(env, actor),
    known = new Set(visible.data.members.map((m) => m.id)),
    newMembers: Member[] = []
  const storedMembers = (
    await env.DB.prepare('SELECT id,claimed FROM members WHERE id IN (SELECT value FROM json_each(?))')
      .bind(JSON.stringify(a.memberIds))
      .all<{ id: string; claimed: number }>()
  ).results
  for (const id of a.memberIds) {
    const stored = storedMembers.find((m) => m.id === id)
    if (stored) {
      insist(known.has(id) || old.activities[0]?.memberIds.includes(id), '新參與者請使用邀請連結加入')
    } else {
      insist(a.hostId === actor, '只有主揪可建立預先邀請的成員')
      const m = next.members.find((m) => m.id === id)
      insist(m && /^[0-9a-f-]{36}$/.test(id) && m.name.trim() && m.name.length <= 80, '新成員資料錯誤', 400)
      newMembers.push(m)
    }
  }
  const storedPhotos = (
    await env.DB.prepare('SELECT id,restaurant_id FROM photos WHERE activity_id=?')
      .bind(a.id)
      .all<{ id: string; restaurant_id: string }>()
  ).results
  for (const r of next.restaurants) {
    for (const p of r.menuPhotos || []) {
      const id = p.url.match(/^\/api\/photos\/([0-9a-f-]{36})$/)?.[1]
      insist(
        id && storedPhotos.some((photo) => photo.id === id && photo.restaurant_id === r.id),
        '照片不存在或不屬於這間餐廳',
        400,
      )
    }
    // Upload handler is the only operation that may modify attachment lists.
    const previous = old.restaurants.find((x) => x.id === r.id)
    insist(same(previous?.menuPhotos || [], r.menuPhotos || []), '請使用照片上傳功能修改菜單照片', 400)
  }
  for (const payment of next.payments.filter(
    (p) => !old.payments.some((x) => x.id === p.id) && p.status === 'reported',
  )) {
    insist(
      visible.data.collections.find((c) => c.memberId === payment.toId)?.[payment.method],
      '收款人尚未開啟此收款方式',
      400,
    )
  }
  const stamped = stampAudits(old, next),
    b = bundle(stamped, a.id),
    { statements, guard } = guarded(env, a.id, row?.revision ?? null, actor)
  for (const m of newMembers)
    statements.push(
      env.DB.prepare('INSERT INTO members (id,name,color,tagline) VALUES (?,?,?,?)').bind(
        m.id,
        m.name.trim(),
        m.color,
        m.tagline,
      ),
    )
  statements.push(saveBundle(env, b, row?.revision ?? null), ...membershipStatements(env, b))
  await commit(env, statements, guard)
  return json(await loadLedger(env, actor))
}
export async function profile(request: Request, env: Env, actor: string) {
  // Reuse the shared collection contract without accepting somebody else's profile.
  const raw = z
    .object({ name: z.string().trim().min(1).max(80), collection: z.unknown().optional() })
    .parse(await bodyJson(request))
  const value =
    raw.collection === undefined
      ? undefined
      : ledgerSchema.parse({ ...empty(), collections: [raw.collection] }).collections[0]
  insist(!value || value.memberId === actor, '只能設定自己的收款方式')
  const statements = [env.DB.prepare('UPDATE members SET name=? WHERE id=?').bind(raw.name, actor)]
  if (value)
    statements.push(
      env.DB.prepare(
        'INSERT INTO collections(member_id,value) VALUES (?,?) ON CONFLICT(member_id) DO UPDATE SET value=excluded.value,revision=collections.revision+1',
      ).bind(actor, JSON.stringify(value)),
    )
  await env.DB.batch(statements)
  return json(await loadLedger(env, actor))
}
export async function requireRestaurant(env: Env, id: string, actor: string) {
  const row = await env.DB.prepare(
    `SELECT a.* FROM activities a JOIN activity_members m ON m.activity_id=a.id WHERE m.member_id=? AND EXISTS(SELECT 1 FROM json_each(a.bundle,'$.restaurants') r WHERE json_extract(r.value,'$.id')=?)`,
  )
    .bind(actor, id)
    .first<{ id: string; revision: number; bundle: string }>()
  insist(row, '找不到餐廳或無權存取', 404)
  const data = fromBundle(JSON.parse(row.bundle)),
    r = data.restaurants.find((r) => r.id === id)!
  insist(canManage(data, r, actor), '只有餐廳建立者與主揪可管理菜單')
  return { row, data, r }
}
