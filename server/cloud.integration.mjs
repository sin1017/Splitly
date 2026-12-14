import { unstable_splitSqlQuery } from 'wrangler'
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { Miniflare, convertV4MiniflareOptions } from 'miniflare'
let mf, db
let aiCalls = 0,
  aiMode = 'valid'
const origin = 'https://splitly.test'
before(async () => {
  mf = new Miniflare(
    convertV4MiniflareOptions({
      modules: true,
      scriptPath: '.wrangler/test-worker/index.js',
      compatibilityDate: '2026-12-08',
      d1Databases: ['DB'],
      bindings: {
        OPENAI_API_KEY: 'integration-only-key',
        MENU_AI_FREE_ONLY_CONFIRMED: 'true',
        MENU_AI_DAILY_LIMIT: '2',
      },
      outboundService: async (request) => {
        assert.equal(new URL(request.url).origin, 'https://api.openai.com')
        aiCalls++
        if (aiMode === 'quota')
          return Response.json({ error: { code: 'credit_balance_exhausted' } }, { status: 429 })
        return Response.json({
          status: 'completed',
          output: [
            {
              type: 'message',
              content: [
                {
                  type: 'output_text',
                  text: JSON.stringify({
                    items: [
                      {
                        name: '牛肉麵',
                        price: 180,
                        category: '主食',
                        description: '含小麥',
                        uncertain: false,
                        warning: '',
                      },
                    ],
                  }),
                },
              ],
            },
          ],
        })
      },
      r2Buckets: ['MENU_PHOTOS'],
      ratelimits: {
        SESSION_LIMITER: { namespace_id: '781901', simple: { limit: 1000, period: 60 } },
        API_WRITE_LIMITER: { namespace_id: '781902', simple: { limit: 1000, period: 60 } },
      },
      serviceBindings: { ASSETS: async () => new Response('static') },
    }),
  )
  db = await mf.getD1Database('DB')
  for (const file of (await readdir('migrations')).filter((file) => file.endsWith('.sql')).sort())
    await db.batch(
      unstable_splitSqlQuery(await readFile('migrations/' + file, 'utf8')).map((sql) => db.prepare(sql)),
    )
})
after(async () => {
  await mf?.dispose()
})
async function request(cookie, path, method = 'GET', body, headers = {}) {
  const multipart = body instanceof FormData,
    raw = body instanceof Uint8Array
  if (multipart) {
    const encoded = new Request(origin, { method: 'POST', body })
    headers = { 'Content-Type': encoded.headers.get('Content-Type'), ...headers }
    body = await encoded.arrayBuffer()
  }
  const response = await mf.dispatchFetch(origin + '/api' + path, {
    method,
    headers: {
      Origin: origin,
      ...(cookie ? { Cookie: cookie } : {}),
      ...(!multipart && body ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : multipart || raw ? body : JSON.stringify(body),
  })
  const contentType = response.headers.get('Content-Type') || ''
  const value = contentType.includes('json') ? await response.json() : await response.arrayBuffer()
  return { status: response.status, value, cookie: response.headers.get('Set-Cookie')?.split(';')[0] }
}
async function guest() {
  const r = await request(null, '/session', 'POST')
  assert.equal(r.status, 201)
  assert.match(r.cookie, /splitly_session=/)
  return r.cookie
}
async function load(cookie) {
  const r = await request(cookie, '/ledger')
  assert.equal(r.status, 200)
  return r.value
}
async function save(cookie, ledger, id, data) {
  return request(cookie, '/ledger', 'POST', { activityId: id, revision: ledger.revisions[id] ?? null, data })
}
const uid = () => crypto.randomUUID()
function activity(id, host, ids = [host]) {
  return {
    id,
    name: '測試旅行',
    location: '台灣',
    purpose: '旅行',
    start: '2026-12-11',
    end: '2026-12-13',
    hostId: host,
    memberIds: ids,
    closed: false,
  }
}
function log(id, actor, action = '修改點餐') {
  return {
    id: uid(),
    restaurantId: id,
    actorId: actor,
    time: new Date().toISOString(),
    action,
    before: 'before',
    after: 'after',
    reason: '整合測試',
  }
}

test('guest sessions, private ledgers, invites, conflict protection, R2 and payment permissions', async (t) => {
  const host = await guest(),
    friend = await guest(),
    outsider = await guest()
  let h = await load(host),
    f = await load(friend)
  const actor = h.memberId,
    peer = f.memberId,
    id = uid(),
    placeholder = uid()
  const initial = {
    ...h.data,
    members: [...h.data.members, { id: placeholder, name: '朋友', color: 'sage', tagline: '活動成員' }],
    activities: [activity(id, actor, [actor, placeholder])],
  }
  const created = await save(host, h, id, initial)
  assert.equal(created.status, 200)
  h = created.value
  await t.test('outsiders cannot read or overwrite activities and CSRF is rejected', async () => {
    assert.equal((await load(outsider)).data.activities.length, 0)
    assert.equal((await save(outsider, h, id, h.data)).status, 403)
    assert.equal(
      (
        await request(
          host,
          '/ledger',
          'POST',
          { activityId: id, revision: h.revisions[id], data: h.data },
          { Origin: 'https://evil.test' },
        )
      ).status,
      403,
    )
    assert.equal((await request(null, '/ledger')).status, 401)
  })
  await t.test('single-use claim invite preserves the existing participant identity in records', async () => {
    const invitation = await request(host, '/invites', 'POST', { activityId: id, memberId: placeholder })
    assert.equal(invitation.status, 200)
    assert.equal(
      (await request(friend, '/invites/preview', 'POST', { token: invitation.value.token })).value.memberName,
      '朋友',
    )
    const joined = await request(friend, '/invites/join', 'POST', {
      token: invitation.value.token,
      name: '阿明',
    })
    assert.equal(joined.status, 200)
    assert.deepEqual(joined.value.data.activities[0].memberIds, [actor, peer])
    assert.equal(
      (await request(outsider, '/invites/join', 'POST', { token: invitation.value.token, name: '冒名' }))
        .status,
      410,
    )
    h = await load(host)
    f = await load(friend)
  })
  await t.test('a stale concurrent write rolls back without silently overwriting', async () => {
    const results = await Promise.all(
      ['旅程 A', '旅程 B'].map((name) =>
        save(host, h, id, { ...h.data, activities: [{ ...h.data.activities[0], name }] }),
      ),
    )
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409])
    assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM write_guards').first()).n, 0)
    h = await load(host)
  })
  const rid = uid(),
    itemId = uid()
  await t.test('menu descriptions persist and non-managers cannot change menu prices', async () => {
    const next = {
      ...h.data,
      restaurants: [
        {
          id: rid,
          activityId: id,
          name: '測試餐廳',
          title: '午餐',
          date: '2026-12-11',
          creatorId: actor,
          memberIds: [actor, peer],
          serviceRate: 10,
          round: 1,
          locked: false,
          payerId: null,
          menuUrl: null,
        },
      ],
      menu: [
        {
          id: itemId,
          restaurantId: rid,
          name: '牛肉麵',
          category: '主食',
          description: '含牛肉、微辣、含小麥',
          price: 10000,
          drink: false,
          available: true,
        },
      ],
    }
    const saved = await save(host, h, id, next)
    assert.equal(saved.status, 200)
    h = saved.value
    f = await load(friend)
    assert.equal(f.data.menu[0].description, '含牛肉、微辣、含小麥')
    assert.equal(
      (await save(friend, f, id, { ...f.data, menu: [{ ...f.data.menu[0], price: 1 }] })).status,
      403,
    )
  })
  await t.test('only restaurant managers can invoke AI recognition', async () => {
    const endpoint = `/restaurants/${rid}/menu-recognition`,
      before = aiCalls
    assert.equal((await request(null, endpoint)).status, 401)
    assert.equal((await request(outsider, endpoint)).status, 404)
    assert.equal((await request(friend, endpoint)).status, 403)
    assert.equal(aiCalls, before)
  })
  await t.test('a confirmed OCR batch becomes shared menu choices with descriptions', async () => {
    const additions = [
      {
        id: uid(),
        restaurantId: rid,
        name: '芝麻布丁',
        category: '甜點',
        recognizedCategory: true,
        description: '含芝麻、奶製品',
        price: 6550,
        drink: false,
        available: true,
      },
      {
        id: uid(),
        restaurantId: rid,
        name: '紅茶',
        category: '飲料',
        description: '',
        price: 3000,
        drink: true,
        available: true,
      },
    ]
    const imported = await save(host, h, id, {
      ...h.data,
      menu: [...h.data.menu, ...additions],
      audit: [log(rid, actor, '匯入辨識菜單'), ...h.data.audit],
    })
    assert.equal(imported.status, 200)
    h = imported.value
    const peerData = await load(friend)
    assert.equal(peerData.data.menu.find((m) => m.name === '芝麻布丁').description, '含芝麻、奶製品')
    assert.equal(peerData.data.menu.find((m) => m.name === '芝麻布丁').price, 6550)
    assert.equal(peerData.data.menu.find((m) => m.name === '芝麻布丁').recognizedCategory, true)
    assert.equal(peerData.data.menu.find((m) => m.name === '紅茶').available, true)
  })
  let photoUrl
  await t.test('R2 photos require activity membership and validate uploaded content', async () => {
    const invalid = new FormData()
    invalid.append('photos', new File(['not a picture'], 'fake.png', { type: 'image/png' }))
    assert.equal((await request(host, `/restaurants/${rid}/photos`, 'POST', invalid)).status, 400)
    const form = new FormData()
    form.append(
      'photos',
      new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], 'menu.png', { type: 'image/png' }),
    )
    const uploaded = await request(host, `/restaurants/${rid}/photos`, 'POST', form)
    assert.equal(uploaded.status, 200)
    h = uploaded.value
    photoUrl = h.data.restaurants[0].menuPhotos[0].url
    assert.equal((await request(friend, photoUrl.slice(4))).status, 200)
    assert.equal((await request(outsider, photoUrl.slice(4))).status, 404)
    assert.equal((await request(friend, `/restaurants/${rid}/photos`, 'POST', form)).status, 403)
  })
  const orderId = uid()
  await t.test('participants may edit their own order until locking and cannot unfreeze it', async () => {
    f = await load(friend)
    const order = {
      id: orderId,
      restaurantId: rid,
      itemId,
      ownerId: peer,
      name: '牛肉麵',
      price: 10000,
      quantity: 1,
      participantIds: [peer],
      note: '少辣',
      sugar: '',
      ice: '',
      submitted: false,
      frozen: false,
      cancelled: false,
      round: 1,
    }
    assert.equal((await save(friend, f, id, { ...f.data, orders: [order] })).status, 200)
    f = await load(friend)
    assert.equal(
      (
        await save(friend, f, id, {
          ...f.data,
          orders: [{ ...order, submitted: true }],
          audit: [log(rid, peer, '送出點餐'), ...f.data.audit],
        })
      ).status,
      200,
    )
    h = await load(host)
    const locked = await save(host, h, id, {
      ...h.data,
      restaurants: h.data.restaurants.map((r) => ({ ...r, locked: true })),
      orders: h.data.orders.map((o) => ({ ...o, frozen: true })),
      audit: [log(rid, actor, '鎖定點餐'), ...h.data.audit],
    })
    assert.equal(locked.status, 200)
    h = locked.value
    f = await load(friend)
    assert.equal(
      (await save(friend, f, id, { ...f.data, orders: f.data.orders.map((o) => ({ ...o, frozen: false })) }))
        .status,
      403,
    )
  })
  const expenseId = uid()
  await t.test('payment methods belong to their owner and are not visible to outsiders', async () => {
    const collection = {
      memberId: actor,
      bank: false,
      cash: true,
      linepay: false,
      bankCode: '',
      account: '',
      linepayNote: '',
    }
    assert.equal((await request(friend, '/profile', 'PUT', { name: '冒名', collection })).status, 403)
    assert.equal((await request(host, '/profile', 'PUT', { name: '主揪', collection })).status, 200)
    assert.equal((await load(outsider)).data.collections.length, 0)
    assert.equal((await load(friend)).data.collections[0].cash, true)
  })
  await t.test('expenses, optional transfer suffixes and receipt confirmation reconcile once', async () => {
    const e = {
      id: expenseId,
      activityId: id,
      restaurantId: rid,
      name: '測試餐廳・午餐',
      category: '餐飲',
      date: '2026-12-11',
      base: 11000,
      service: 0,
      total: 11000,
      creatorId: actor,
      payers: [{ memberId: actor, amount: 11000 }],
      shares: [{ memberId: peer, amount: 11000 }],
      note: '',
    }
    const billed = await save(host, h, id, { ...h.data, expenses: [e] })
    assert.equal(billed.status, 200)
    h = billed.value
    f = await load(friend)
    assert.equal((await save(friend, f, id, { ...f.data, expenses: [] })).status, 403)
    const p = {
      id: uid(),
      activityId: id,
      fromId: peer,
      toId: actor,
      amount: 11000,
      status: 'reported',
      method: 'cash',
      last5: '',
      note: '',
    }
    const reported = await save(friend, f, id, { ...f.data, payments: [p] })
    assert.equal(reported.status, 200)
    f = reported.value
    assert.equal(
      (await save(friend, f, id, { ...f.data, payments: [{ ...p, status: 'confirmed' }] })).status,
      403,
    )
    h = await load(host)
    const confirmed = await save(host, h, id, { ...h.data, payments: [{ ...p, status: 'confirmed' }] })
    assert.equal(confirmed.status, 200)
    const repeat = await save(host, confirmed.value, id, confirmed.value.data)
    assert.equal(repeat.status, 200)
    assert.equal(repeat.value.data.payments.length, 1)
    h = repeat.value
  })
  await t.test('recovery links restore the same guest and previous links are revoked', async () => {
    const recovery = await request(host, '/session/recovery', 'POST')
    assert.equal(recovery.status, 200)
    const restored = await request(null, '/session/recover', 'POST', { token: recovery.value.token })
    assert.equal(restored.status, 200)
    assert.equal((await load(restored.cookie)).memberId, actor)
    await request(host, '/session/recovery', 'POST')
    assert.equal(
      (await request(null, '/session/recover', 'POST', { token: recovery.value.token })).status,
      404,
    )
  })
  await t.test(
    'photo deletion enforces manager permissions, removes R2 bytes and preserves financial records',
    async () => {
      const pId = photoUrl.split('/').at(-1)
      const meta = await db.prepare('SELECT object_key FROM photos WHERE id=?').bind(pId).first()
      assert.equal((await request(friend, photoUrl.slice(4), 'DELETE')).status, 403)
      assert.equal((await request(outsider, photoUrl.slice(4), 'DELETE')).status, 404)
      const before = await load(host)
      const deleted = await request(host, photoUrl.slice(4), 'DELETE')
      assert.equal(deleted.status, 200)
      h = deleted.value
      assert.equal(h.data.restaurants[0].menuPhotos.length, 0)
      assert.deepEqual(h.data.menu, before.data.menu)
      assert.deepEqual(h.data.expenses, before.data.expenses)
      assert.equal(h.data.audit[0].action, '刪除菜單照片')
      assert.equal((await request(friend, photoUrl.slice(4))).status, 404)
      assert.equal(await (await mf.getR2Bucket('MENU_PHOTOS')).get(meta.object_key), null)
      assert.equal((await request(host, photoUrl.slice(4), 'DELETE')).status, 404)
      const form = new FormData()
      form.append(
        'photos',
        new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], 'replacement.png', {
          type: 'image/png',
        }),
      )
      const replaced = await request(host, `/restaurants/${rid}/photos`, 'POST', form)
      assert.equal(replaced.status, 200)
      h = replaced.value
      photoUrl = h.data.restaurants[0].menuPhotos[0].url
    },
  )
  await t.test('only hosts can delete an activity and its private photo metadata', async () => {
    f = await load(friend)
    assert.equal((await save(friend, f, id, { ...f.data, activities: [] })).status, 403)
    h = await load(host)
    const deleted = await save(host, h, id, { ...h.data, activities: [] })
    assert.equal(deleted.status, 200)
    assert.equal((await request(host, photoUrl.slice(4))).status, 404)
    assert.equal((await load(friend)).data.activities.length, 0)
  })
})

test('local import keeps old records, moves photos to R2, prevents duplicate imports and rolls back invalid data', async () => {
  const cookie = await guest(),
    ledger = await load(cookie),
    host = ledger.memberId,
    id = uid(),
    rid = uid(),
    itemId = uid(),
    expenseId = uid()
  const source = {
    version: 1,
    members: [{ id: 'local-user', name: '我', color: 'sage', tagline: '本機使用者' }],
    activities: [activity(id, 'local-user')],
    restaurants: [
      {
        id: rid,
        activityId: id,
        name: '舊餐廳',
        title: '午餐',
        date: '2026-12-11',
        creatorId: 'local-user',
        memberIds: ['local-user'],
        serviceRate: 0,
        round: 1,
        locked: false,
        payerId: null,
        menuUrl: null,
        menuPhotos: [{ name: 'old.png', url: 'data:image/png;base64,iVBORw0KGgo=' }],
      },
    ],
    menu: [
      {
        id: itemId,
        restaurantId: rid,
        name: '舊菜單',
        category: '主食',
        description: '原本的食材介紹',
        price: 10000,
        drink: false,
        available: true,
      },
    ],
    orders: [],
    expenses: [
      {
        id: expenseId,
        activityId: id,
        name: '舊交通費',
        category: '交通',
        date: '2026-12-11',
        base: 10000,
        service: 0,
        total: 10000,
        creatorId: 'local-user',
        payers: [{ memberId: 'local-user', amount: 10000 }],
        shares: [{ memberId: 'local-user', amount: 10000 }],
        note: '',
      },
    ],
    payments: [],
    collections: [],
    audit: [],
  }
  const imported = await request(cookie, '/import', 'POST', source)
  assert.equal(imported.status, 200, JSON.stringify(imported.value))
  const restored = imported.value.data
  assert.equal(restored.activities[0].hostId, host)
  assert.notEqual(restored.activities[0].id, id)
  assert.equal(restored.expenses[0].total, 10000)
  assert.equal(restored.menu[0].description, '原本的食材介紹')
  assert.equal((await request(cookie, restored.restaurants[0].menuPhotos[0].url.slice(4))).status, 200)
  assert.equal((await request(cookie, '/import', 'POST', source)).status, 409)
  const invalid = structuredClone(source)
  invalid.activities[0].start = '2026-12-13'
  invalid.activities[0].end = '2026-12-11'
  assert.equal((await request(cookie, '/import', 'POST', invalid)).status, 400)
  assert.equal((await load(cookie)).data.activities.length, 1)
})

test('AI quota circuit persists in D1 and concurrent requests cannot exceed the configured daily cap', async () => {
  const host = await guest(),
    outsider = await guest(),
    h = await load(host),
    id = uid(),
    rid = uid()
  const initial = {
    ...h.data,
    activities: [activity(id, h.memberId)],
    restaurants: [
      {
        id: rid,
        activityId: id,
        name: '辨識測試',
        title: '午餐',
        date: '2026-12-11',
        creatorId: h.memberId,
        memberIds: [h.memberId],
        serviceRate: 0,
        round: 1,
        locked: false,
        payerId: null,
        menuUrl: null,
      },
    ],
  }
  assert.equal((await save(host, h, id, initial)).status, 200)
  const endpoint = `/restaurants/${rid}/menu-recognition`,
    image = new Uint8Array([255, 216, 255, 0]),
    headers = { 'Content-Type': 'image/jpeg' }
  assert.equal((await request(outsider, endpoint, 'POST', image, headers)).status, 404)
  assert.equal((await request(host, endpoint, 'POST', new Uint8Array([1, 2, 3]), headers)).status, 400)
  assert.equal((await request(host, endpoint)).value.available, true)
  const before = aiCalls
  const recognized = await request(host, endpoint, 'POST', image, headers)
  assert.equal(recognized.status, 200)
  assert.equal(recognized.value.mode, 'ai')
  assert.equal(recognized.value.items[0].name, '牛肉麵')
  aiMode = 'quota'
  assert.deepEqual((await request(host, endpoint, 'POST', image, headers)).value, {
    mode: 'local',
    reason: 'quota_exhausted',
  })
  assert.deepEqual((await request(host, endpoint)).value, { available: false, reason: 'quota_exhausted' })
  assert.deepEqual((await request(host, endpoint, 'POST', image, headers)).value, {
    mode: 'local',
    reason: 'quota_exhausted',
  })
  assert.equal(aiCalls, before + 2)
  const circuit = await db.prepare('SELECT id FROM menu_ai_circuit').first()
  assert.match(circuit.id, /^[a-f0-9]{64}$/)
  await db.batch([db.prepare('DELETE FROM menu_ai_circuit'), db.prepare('DELETE FROM menu_ai_usage')])
  aiMode = 'valid'
  const beforeConcurrent = aiCalls
  const results = await Promise.all(
    Array.from({ length: 5 }, () => request(host, endpoint, 'POST', image, headers)),
  )
  assert.equal(results.filter((r) => r.value.mode === 'ai').length, 2)
  assert.equal(results.filter((r) => r.value.reason === 'daily_limit').length, 3)
  assert.equal(aiCalls, beforeConcurrent + 2)
  assert.deepEqual((await request(host, endpoint)).value, { available: false, reason: 'daily_limit' })
})
