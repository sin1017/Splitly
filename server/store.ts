import type { Activity, Data, Member } from '../src/lib/domain'
import { ledgerSchema } from '../src/shared/ledger-schema'
import { ApiError, insist, type Env, type Statement } from './types'
export type Bundle = Omit<Data, 'members' | 'collections' | 'activities'> & { activities: Activity[] }
export interface ActivityRow {
  id: string
  revision: number
  bundle: string
}
export const empty = (): Data => ({
  version: 1,
  members: [],
  activities: [],
  restaurants: [],
  menu: [],
  orders: [],
  expenses: [],
  payments: [],
  collections: [],
  audit: [],
  expenseAudit: [],
})
export function bundle(data: Data, id: string): Bundle {
  const restaurantIds = new Set(data.restaurants.filter((r) => r.activityId === id).map((r) => r.id))
  return {
    version: 1,
    activities: data.activities.filter((a) => a.id === id),
    restaurants: data.restaurants.filter((r) => r.activityId === id),
    menu: data.menu.filter((m) => restaurantIds.has(m.restaurantId)),
    orders: data.orders.filter((o) => restaurantIds.has(o.restaurantId)),
    expenses: data.expenses.filter((e) => e.activityId === id),
    payments: data.payments.filter((p) => p.activityId === id),
    audit: data.audit.filter((a) => restaurantIds.has(a.restaurantId)),
    expenseAudit: (data.expenseAudit || []).filter((a) => a.activityId === id),
  }
}
export async function activityRow(env: Env, id: string) {
  return env.DB.prepare('SELECT * FROM activities WHERE id = ?').bind(id).first<ActivityRow>()
}
export function fromBundle(value: Bundle, members: Member[] = []): Data {
  return ledgerSchema.parse({ ...value, members, collections: [] })
}
export async function loadLedger(env: Env, actor: string) {
  // One SQL read keeps revisions and documents from the same database snapshot.
  const rows = (
    await env.DB.prepare(
      `SELECT a.id, a.revision, a.bundle FROM activities a JOIN activity_members m ON m.activity_id=a.id WHERE m.member_id=? ORDER BY a.rowid DESC`,
    )
      .bind(actor)
      .all<ActivityRow>()
  ).results
  const data = empty(),
    revisions: Record<string, number> = {}
  for (const row of rows) {
    const b = fromBundle(JSON.parse(row.bundle))
    for (const key of [
      'activities',
      'restaurants',
      'menu',
      'orders',
      'expenses',
      'payments',
      'audit',
      'expenseAudit',
    ] as const)
      (data[key] as unknown[]).push(...(b[key] || []))
    revisions[row.id] = row.revision
  }
  // Profiles and payment methods are visible only to people sharing an activity.
  const members = (
    await env.DB.prepare(
      `SELECT DISTINCT id,name,color,tagline,claimed FROM members WHERE id=? OR id IN (SELECT peers.member_id FROM activity_members peers JOIN activity_members mine ON mine.activity_id=peers.activity_id WHERE mine.member_id=?)`,
    )
      .bind(actor, actor)
      .all<Member & { claimed: number }>()
  ).results
  data.members = members.map(({ id, name, color, tagline }) => ({ id, name, color, tagline }))
  const collections = (
    await env.DB.prepare(
      `SELECT c.value FROM collections c WHERE c.member_id=? OR c.member_id IN (SELECT peers.member_id FROM activity_members peers JOIN activity_members mine ON mine.activity_id=peers.activity_id WHERE mine.member_id=?)`,
    )
      .bind(actor, actor)
      .all<{ value: string }>()
  ).results
  data.collections = collections.map((r) => JSON.parse(r.value))
  return {
    data: ledgerSchema.parse(data),
    memberId: actor,
    revisions,
    unclaimedMemberIds: members.filter((m) => !m.claimed).map((m) => m.id),
  }
}
export function guarded(
  env: Env,
  id: string,
  revision: number | null,
  actor?: string,
): { statements: Statement[]; guard: string } {
  const guard = crypto.randomUUID()
  const valid =
    revision === null
      ? actor
        ? "NOT EXISTS(SELECT 1 FROM activities WHERE id=?) AND (SELECT COUNT(*) FROM activities WHERE json_extract(bundle,'$.activities[0].hostId')=?) < 50"
        : 'NOT EXISTS(SELECT 1 FROM activities WHERE id=?)'
      : 'EXISTS(SELECT 1 FROM activities WHERE id=? AND revision=?)'
  const params = revision === null ? (actor ? [guard, id, actor] : [guard, id]) : [guard, id, revision]
  return {
    guard,
    statements: [env.DB.prepare(`INSERT INTO write_guards VALUES (?, ${valid})`).bind(...params)],
  }
}
export async function commit(env: Env, statements: Statement[], guard: string) {
  try {
    await env.DB.batch([...statements, env.DB.prepare('DELETE FROM write_guards WHERE id=?').bind(guard)])
  } catch (error) {
    if (String(error).includes('CHECK constraint failed') || String(error).includes('UNIQUE constraint'))
      throw new ApiError(409, '資料已被其他人更新，請重新載入後再操作')
    throw error
  }
}
export function saveBundle(env: Env, b: Bundle, revision: number | null) {
  const value = JSON.stringify(b)
  insist(
    new TextEncoder().encode(value).length <= 1_000_000,
    '此活動資料已達上限，請先匯出備份或建立新活動',
    413,
  )
  return revision === null
    ? env.DB.prepare('INSERT INTO activities(id,bundle) VALUES (?,?)').bind(b.activities[0].id, value)
    : env.DB.prepare('UPDATE activities SET bundle=?, revision=revision+1 WHERE id=?').bind(
        value,
        b.activities[0].id,
      )
}
export function membershipStatements(env: Env, b: Bundle) {
  const a = b.activities[0]
  return [
    env.DB.prepare('DELETE FROM activity_members WHERE activity_id=?').bind(a.id),
    ...a.memberIds.map((id) => env.DB.prepare('INSERT INTO activity_members VALUES (?,?)').bind(a.id, id)),
  ]
}
