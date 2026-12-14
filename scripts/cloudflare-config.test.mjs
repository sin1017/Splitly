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

test('tracked template omits the database ID and deploy config injects the actual .env value', () =>
  fixture(async (root) => {
    const template = JSON.parse(
      (await readFile(join(root, 'wrangler.jsonc'), 'utf8')).replace(/,\s*([}\]])/g, '$1'),
    )
    assert.equal(Object.hasOwn(template.d1_databases[0], 'database_id'), false)
    await writeFile(join(root, '.env'), `SPLITLY_D1_DATABASE_ID=${example}\n`)
    const config = JSON.parse(
      await readFile(await generateCloudflareConfig('deploy', { root, env: {} }), 'utf8'),
    )
    assert.equal(config.d1_databases[0].database_id, example)
  }))

test('deployment uses the generated .env config for both migration and publication', () =>
  fixture(async (root) => {
    const { runCloudflareCommand } = await import('./cloudflare-command.mjs')
    await writeFile(join(root, '.env'), `SPLITLY_D1_DATABASE_ID=${example}\n`)
    const calls = []
    await runCloudflareCommand('deploy', {
      root,
      env: {},
      run: async (args) => {
        calls.push(args)
      },
    })
    assert.equal(calls.length, 2)
    assert.deepEqual(calls[0].slice(0, 5), ['d1', 'migrations', 'apply', 'DB', '--remote'])
    assert.equal(calls[1][0], 'deploy')
    for (const args of calls)
      assert.equal(args[args.indexOf('--config') + 1], join(root, 'wrangler.deploy.json'))
  }))

test('deployment preflight uses the real .env ID without remote migration or publication', () =>
  fixture(async (root) => {
    const { runCloudflareCommand } = await import('./cloudflare-command.mjs')
    await writeFile(join(root, '.env'), `SPLITLY_D1_DATABASE_ID=${example}\n`)
    const calls = []
    await runCloudflareCommand('deploy-check', {
      root,
      env: {},
      run: async (args) => {
        calls.push(args)
      },
    })
    assert.equal(calls.length, 1)
    assert.equal(calls[0][0], 'deploy')
    assert.equal(calls[0].includes('--dry-run'), true)
    assert.equal(calls[0].includes('--remote'), false)
    assert.equal(calls[0][calls[0].indexOf('--config') + 1], join(root, 'wrangler.deploy.json'))
  }))

test('deployment never runs Wrangler when .env has no real database ID', () =>
  fixture(async (root) => {
    const { runCloudflareCommand } = await import('./cloudflare-command.mjs')
    for (const contents of ['', 'SPLITLY_D1_DATABASE_ID=00000000-0000-0000-0000-000000000000\n']) {
      await writeFile(join(root, '.env'), contents)
      const calls = []
      await assert.rejects(
        runCloudflareCommand('deploy', {
          root,
          env: {},
          run: async (args) => {
            calls.push(args)
          },
        }),
        /SPLITLY_D1_DATABASE_ID/,
      )
      assert.equal(calls.length, 0)
    }
  }))
