import type { Data } from './domain'

// 本機使用者是空白帳本的擁有者，並非預設活動／消費紀錄。
export function createEmptyData(): Data {
  return {
    version: 1,
    members: [{ id: 'local-user', name: '我', color: '#476b58', tagline: '本機使用者' }],
    activities: [],
    restaurants: [],
    menu: [],
    orders: [],
    expenses: [],
    payments: [],
    collections: [],
    audit: [],
  }
}
