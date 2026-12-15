import { readFile, writeFile, chmod } from 'node:fs/promises'
import { resolve } from 'node:path'
import { parseEnv } from 'node:util'
import ts from 'typescript'
const placeholder = '00000000-0000-0000-0000-000000000000'
export async function cloudflareEnvironment({ root = process.cwd(), env = process.env } = {}) {
  let local = {}
  try {
    local = parseEnv(await readFile(resolve(root, '.env'), 'utf8'))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  return { ...local, ...env }
}
export async function generateCloudflareConfig(mode, { root = process.cwd(), env = process.env } = {}) {
  if (!['local', 'test', 'deploy'].includes(mode)) throw new Error('不支援的 Cloudflare 設定模式')
  const source = await readFile(resolve(root, 'wrangler.jsonc'), 'utf8')
  const parsed = ts.parseConfigFileTextToJson('wrangler.jsonc', source)
  if (parsed.error) throw new Error('wrangler.jsonc 格式錯誤')
  const config = parsed.config
  const values = mode === 'test' ? {} : await cloudflareEnvironment({ root, env })
  for (const name of ['OPENAI_MENU_MODEL', 'MENU_AI_FREE_ONLY_CONFIRMED', 'MENU_AI_DAILY_LIMIT']) {
    if (values[name] !== undefined) config.vars[name] = values[name].trim()
  }
  if (!['true', 'false'].includes(config.vars.MENU_AI_FREE_ONLY_CONFIRMED))
    throw new Error('MENU_AI_FREE_ONLY_CONFIRMED 必須是 true 或 false（請勿寫成 ture）')
  if (
    !/^\d+$/.test(config.vars.MENU_AI_DAILY_LIMIT) ||
    Number(config.vars.MENU_AI_DAILY_LIMIT) < 1 ||
    Number(config.vars.MENU_AI_DAILY_LIMIT) > 100
  )
    throw new Error('MENU_AI_DAILY_LIMIT 必須是 1–100 的整數')
  const id = values.SPLITLY_D1_DATABASE_ID?.trim()
  if (mode === 'deploy' && (!id || id === placeholder))
    throw new Error(
      '請在 Cloudflare Builds 部署環境變數或本機 .env 設定 SPLITLY_D1_DATABASE_ID；請勿放入 VITE_ 變數',
    )
  if (id && !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id))
    throw new Error('SPLITLY_D1_DATABASE_ID 格式錯誤')
  if (values.CLOUDFLARE_ACCOUNT_ID?.trim()) config.account_id = values.CLOUDFLARE_ACCOUNT_ID.trim()
  config.d1_databases[0].database_id = id || placeholder
  config.d1_databases[0].database_name =
    values.SPLITLY_D1_DATABASE_NAME?.trim() || config.d1_databases[0].database_name
  config.r2_buckets[0].bucket_name = values.SPLITLY_R2_BUCKET_NAME?.trim() || config.r2_buckets[0].bucket_name
  const filename = resolve(root, `wrangler.${mode}.json`)
  await writeFile(filename, JSON.stringify(config, null, 2) + '\n', { mode: 0o600 })
  await chmod(filename, 0o600)
  return filename
}
