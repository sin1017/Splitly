import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { generateCloudflareConfig } from './cloudflare-config.mjs'
const example = '11111111-1111-4111-8111-111111111111',
  override = '22222222-2222-4222-8222-222222222222'
async function fixture(run) {
  const root = await mkdtemp(join(tmpdir(), 'splitly-config-'))
  try {
    await writeFile(join(root, 'wrangler.jsonc'), await readFile('wrangler.jsonc'))
    await run(root)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}
test('deploy config reads build environment values without changing the tracked template', () =>
  fixture(async (root) => {
    const path = await generateCloudflareConfig('deploy', { root, env: { SPLITLY_D1_DATABASE_ID: example } })
    assert.equal(JSON.parse(await readFile(path)).d1_databases[0].database_id, example)
    assert.equal((await readFile(join(root, 'wrangler.jsonc'), 'utf8')).includes(example), false)
  }))
test('deployment fails closed when the resource ID is missing', () =>
  fixture(async (root) => {
    await assert.rejects(generateCloudflareConfig('deploy', { root, env: {} }), /SPLITLY_D1_DATABASE_ID/)
  }))
test('root .env values are supported and process environment values take precedence', () =>
  fixture(async (root) => {
    await writeFile(join(root, '.env'), `SPLITLY_D1_DATABASE_ID=${example}\n`)
    const local = JSON.parse(await readFile(await generateCloudflareConfig('local', { root, env: {} })))
    assert.equal(local.d1_databases[0].database_id, example)
    const deployed = JSON.parse(
      await readFile(
        await generateCloudflareConfig('deploy', { root, env: { SPLITLY_D1_DATABASE_ID: override } }),
      ),
    )
    assert.equal(deployed.d1_databases[0].database_id, override)
  }))
test('runtime secrets in .env are never copied into generated Wrangler config', () =>
  fixture(async (root) => {
    const runtimeValue = 'test-only-runtime-value'
    await writeFile(join(root, '.env'), `SPLITLY_D1_DATABASE_ID=${example}\nOPENAI_API_KEY=${runtimeValue}\n`)
    for (const mode of ['local', 'deploy', 'test']) {
      const output = await readFile(await generateCloudflareConfig(mode, { root, env: {} }), 'utf8')
      assert.equal(output.includes(runtimeValue), false)
      assert.equal(JSON.parse(output).vars?.OPENAI_API_KEY, undefined)
    }
  }))
test('test bundling never uses a private or environment database ID', () =>
  fixture(async (root) => {
    await writeFile(join(root, '.env'), `SPLITLY_D1_DATABASE_ID=${example}\n`)
    const config = JSON.parse(
      await readFile(
        await generateCloudflareConfig('test', { root, env: { SPLITLY_D1_DATABASE_ID: override } }),
      ),
    )
    assert.equal(config.d1_databases[0].database_id, '00000000-0000-0000-0000-000000000000')
  }))
