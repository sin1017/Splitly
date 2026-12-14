import { cleanup } from './cleanup'
import { requireRestaurant } from './ledger'
import { bundle, commit, guarded, saveBundle, loadLedger } from './store'
import { insist, json, type Env } from './types'
export const photoLimit = 500 * 1024
export function imageType(bytes: Uint8Array) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'
  if (bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v))
    return 'image/png'
  if (
    new TextDecoder().decode(bytes.slice(0, 4)) === 'RIFF' &&
    new TextDecoder().decode(bytes.slice(8, 12)) === 'WEBP'
  )
    return 'image/webp'
  return null
}
export async function uploadPhotos(request: Request, env: Env, actor: string, id: string) {
  const { row, data, r } = await requireRestaurant(env, id, actor)
  insist(request.headers.get('Content-Type')?.startsWith('multipart/form-data;'), '請使用圖片上傳表單', 400)
  insist(Number(request.headers.get('Content-Length') || 0) <= photoLimit * 4 + 65536, '照片資料過大', 413)
  // Bound the actual body too; Content-Length alone is not trusted.
  insist(request.body, '請提供照片檔案', 400)
  const reader = request.body.getReader(),
    chunks: Uint8Array[] = []
  let length = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    length += value.length
    if (length > photoLimit * 4 + 65536) {
      await reader.cancel()
      insist(false, '照片資料過大', 413)
    }
    chunks.push(value)
  }
  const bytes = new Uint8Array(length)
  let pos = 0
  for (const c of chunks) {
    bytes.set(c, pos)
    pos += c.length
  }
  const form = await new Response(bytes, {
    headers: { 'Content-Type': request.headers.get('Content-Type') || '' },
  }).formData()
  const files = form.getAll('photos')
  insist(files.length > 0 && files.length + (r.menuPhotos?.length || 0) <= 4, '每間餐廳最多 4 張照片', 400)
  const photos: { id: string; key: string; name: string; type: string; bytes: ArrayBuffer }[] = []
  for (const file of files) {
    insist(typeof file !== 'string' && file.size > 0 && file.size <= photoLimit, '每張照片上限 500 KB', 400)
    const bytes = await file.arrayBuffer(),
      type = imageType(new Uint8Array(bytes))
    insist(type && type === file.type, '只接受有效的 JPG、PNG 或 WebP 照片', 400)
    const photoId = crypto.randomUUID()
    photos.push({
      id: photoId,
      key: `${row.id}/${id}/${photoId}`,
      name: file.name.slice(0, 150),
      type,
      bytes,
    })
  }
  try {
    for (const p of photos)
      await env.MENU_PHOTOS.put(p.key, p.bytes, { httpMetadata: { contentType: p.type } })
    const next = {
      ...data,
      restaurants: data.restaurants.map((x) =>
        x.id === id
          ? {
              ...x,
              menuPhotos: [
                ...(x.menuPhotos || []),
                ...photos.map((p) => ({ name: p.name, url: `/api/photos/${p.id}` })),
              ],
            }
          : x,
      ),
      audit: [
        {
          id: crypto.randomUUID(),
          restaurantId: id,
          actorId: actor,
          time: new Date().toISOString(),
          action: '上傳菜單照片',
          before: `${r.menuPhotos?.length || 0} 張`,
          after: `${(r.menuPhotos?.length || 0) + photos.length} 張`,
          reason: '保留餐廳原始菜單',
        },
        ...data.audit,
      ],
    }
    const { statements, guard } = guarded(env, row.id, row.revision)
    statements.push(
      saveBundle(env, bundle(next, row.id), row.revision),
      ...photos.map((p) =>
        env.DB.prepare('INSERT INTO photos VALUES (?,?,?,?,?,?,?,?)').bind(
          p.id,
          row.id,
          id,
          p.key,
          p.type,
          p.name,
          p.bytes.byteLength,
          Date.now(),
        ),
      ),
    )
    await commit(env, statements, guard)
  } catch (error) {
    await env.MENU_PHOTOS.delete(photos.map((p) => p.key)).catch(() => undefined)
    throw error
  }
  return json(await loadLedger(env, actor))
}
export async function readPhoto(env: Env, actor: string, id: string) {
  const p = await env.DB.prepare(
    `SELECT p.object_key FROM photos p JOIN activity_members m ON m.activity_id=p.activity_id WHERE p.id=? AND m.member_id=?`,
  )
    .bind(id, actor)
    .first<{ object_key: string }>()
  insist(p, '照片不存在或無權存取', 404)
  const object = await env.MENU_PHOTOS.get(p.object_key)
  insist(object, '照片不存在', 404)
  const headers = new Headers({
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; sandbox",
  })
  object.writeHttpMetadata(headers)
  headers.set('ETag', object.httpEtag)
  return new Response(object.body, { headers })
}

export async function deletePhoto(env: Env, actor: string, id: string) {
  const photo = await env.DB.prepare('SELECT * FROM photos WHERE id=?')
    .bind(id)
    .first<{ id: string; restaurant_id: string; activity_id: string; object_key: string; name: string }>()
  insist(photo, '照片不存在或已被刪除', 404)
  const { row, data, r } = await requireRestaurant(env, photo.restaurant_id, actor)
  insist(
    photo.activity_id === row.id && (r.menuPhotos || []).some((p) => p.url === `/api/photos/${id}`),
    '照片不存在',
    404,
  )
  const next = {
    ...data,
    restaurants: data.restaurants.map((x) =>
      x.id === r.id
        ? { ...x, menuPhotos: (x.menuPhotos || []).filter((p) => p.url !== `/api/photos/${id}`) }
        : x,
    ),
    audit: [
      {
        id: crypto.randomUUID(),
        restaurantId: r.id,
        actorId: actor,
        time: new Date().toISOString(),
        action: '刪除菜單照片',
        before: photo.name,
        after: '已刪除',
        reason: '刪除不再使用的菜單照片',
      },
      ...data.audit,
    ],
  }
  const { statements, guard } = guarded(env, row.id, row.revision)
  statements.push(
    saveBundle(env, bundle(next, row.id), row.revision),
    env.DB.prepare('DELETE FROM photos WHERE id=?').bind(id),
    env.DB.prepare('INSERT OR IGNORE INTO object_deletions VALUES (?,?)').bind(photo.object_key, Date.now()),
  )
  await commit(env, statements, guard)
  // The metadata is gone immediately; failed R2 deletions remain queued for retry.
  await cleanup(env).catch(() => undefined)
  return json(await loadLedger(env, actor))
}
