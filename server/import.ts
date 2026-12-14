import { ledgerSchema } from '../src/shared/ledger-schema'
import { hash } from './auth'
import { imageType, photoLimit } from './photos'
import { integrity } from './permissions'
import { bundle, commit, fromBundle, loadLedger, membershipStatements, saveBundle } from './store'
import { bodyJson, insist, json, type Env } from './types'
export async function importLedger(request: Request, env: Env, actor: string) {
  const source = ledgerSchema.parse(await bodyJson(request, 8_000_000))
  insist(source.activities.length > 0 && source.activities.length <= 10, '請一次匯入 1–10 筆本機活動', 400)
  insist(
    source.activities.every((a) => a.hostId === 'local-user'),
    '僅能匯入由此裝置的本機使用者發起的活動',
    400,
  )
  const owned = await env.DB.prepare(
    "SELECT COUNT(*) AS count FROM activities WHERE json_extract(bundle,'$.activities[0].hostId')=?",
  )
    .bind(actor)
    .first<{ count: number }>()
  insist((owned?.count || 0) + source.activities.length <= 50, '已達建立活動數量的安全上限', 429)
  const sourceHash = await hash(JSON.stringify(source))
  insist(
    !(await env.DB.prepare('SELECT 1 FROM import_receipts WHERE member_id=? AND source_hash=?')
      .bind(actor, sourceHash)
      .first()),
    '這份本機帳本已匯入，無需重複匯入',
    409,
  )
  const mapping = new Map<string, string>([['local-user', actor]])
  for (const key of [
    'members',
    'activities',
    'restaurants',
    'menu',
    'orders',
    'expenses',
    'payments',
    'audit',
    'expenseAudit',
  ] as const)
    for (const record of source[key] || [])
      if (!mapping.has(record.id)) mapping.set(record.id, crypto.randomUUID())
  function remap(value: unknown): unknown {
    if (typeof value === 'string') return mapping.get(value) || value
    if (Array.isArray(value)) return value.map(remap)
    if (value && typeof value === 'object')
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, remap(v)]))
    return value
  }
  const next = ledgerSchema.parse(remap(source)),
    guard = crypto.randomUUID(),
    statements = [
      env.DB.prepare(
        "INSERT INTO write_guards VALUES (?,(SELECT COUNT(*) FROM activities WHERE json_extract(bundle,'$.activities[0].hostId')=?) + ? <= 50)",
      ).bind(guard, actor, source.activities.length),
    ],
    objects: string[] = []
  const newMembers = next.members.filter((m) => m.id !== actor)
  for (const m of newMembers)
    statements.push(
      env.DB.prepare('INSERT INTO members (id,name,color,tagline) VALUES (?,?,?,?)').bind(
        m.id,
        m.name,
        m.color,
        m.tagline,
      ),
    )
  const metadata: {
    id: string
    activityId: string
    restaurantId: string
    key: string
    type: string
    name: string
    bytes: ArrayBuffer
  }[] = []
  for (const r of next.restaurants) {
    r.menuUrl = null
    const photos = []
    for (const p of r.menuPhotos || []) {
      const match = p.url.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/)
      insist(match, '舊照片不是本機圖片格式，請先移除後重新上傳', 400)
      const binary = atob(match[2])
      insist(binary.length <= photoLimit, '舊照片超過 500 KB，請先壓縮', 400)
      const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0)),
        type = imageType(bytes)
      insist(type === match[1], '舊照片格式無效', 400)
      const id = crypto.randomUUID(),
        key = `${r.activityId}/${r.id}/${id}`
      metadata.push({
        id,
        activityId: r.activityId,
        restaurantId: r.id,
        key,
        type,
        name: p.name.slice(0, 150),
        bytes: bytes.buffer,
      })
      photos.push({ name: p.name.slice(0, 150), url: `/api/photos/${id}` })
    }
    r.menuPhotos = photos
  }
  for (const a of next.activities) {
    const b = bundle(next, a.id)
    integrity(fromBundle(b, next.members))
    statements.push(saveBundle(env, b, null), ...membershipStatements(env, b))
  }
  for (const c of next.collections)
    if (c.memberId === actor)
      statements.push(
        env.DB.prepare(
          'INSERT INTO collections(member_id,value) VALUES (?,?) ON CONFLICT(member_id) DO NOTHING',
        ).bind(actor, JSON.stringify(c)),
      )
  for (const p of metadata)
    statements.push(
      env.DB.prepare('INSERT INTO photos VALUES (?,?,?,?,?,?,?,?)').bind(
        p.id,
        p.activityId,
        p.restaurantId,
        p.key,
        p.type,
        p.name,
        p.bytes.byteLength,
        Date.now(),
      ),
    )
  statements.push(
    env.DB.prepare('INSERT INTO import_receipts VALUES (?,?,?)').bind(actor, sourceHash, Date.now()),
  )
  try {
    for (const p of metadata) {
      await env.MENU_PHOTOS.put(p.key, p.bytes, { httpMetadata: { contentType: p.type } })
      objects.push(p.key)
    }
    await commit(env, statements, guard)
  } catch (error) {
    await env.MENU_PHOTOS.delete(objects).catch(() => undefined)
    throw error
  }
  return json(await loadLedger(env, actor))
}
