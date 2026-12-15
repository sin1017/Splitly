import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { cloudflareEnvironment, generateCloudflareConfig } from './cloudflare-config.mjs'
const require = createRequire(import.meta.url),
  cli = resolve(dirname(require.resolve('wrangler/package.json')), 'bin/wrangler.js')
function wrangler(args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [cli, ...args], { stdio: 'inherit', cwd })
    const stop = () => child.kill('SIGTERM')
    process.once('SIGINT', stop)
    process.once('SIGTERM', stop)
    child.on('error', reject)
    child.on('exit', (code, signal) => {
      process.removeListener('SIGINT', stop)
      process.removeListener('SIGTERM', stop)
      if (code === 0) resolve()
      else reject(new Error(signal ? 'Cloudflare 指令已停止' : `Cloudflare 指令失敗（${code}）`))
    })
  })
}
export async function runCloudflareCommand(command, { root = process.cwd(), env = process.env, run } = {}) {
  if (!['dev', 'migrate-local', 'migrate-remote', 'deploy', 'deploy-check', 'bundle-test'].includes(command))
    throw new Error('不支援的 Cloudflare 指令')
  const mode =
    command === 'bundle-test' ? 'test' : ['dev', 'migrate-local'].includes(command) ? 'local' : 'deploy'
  const config = await generateCloudflareConfig(mode, { root, env }),
    withConfig = ['--config', config]
  const execute = run || ((args) => wrangler(args, root))
  if (command === 'dev')
    await execute(['dev', '--port', '8888', '--env-file', resolve(root, '.env'), ...withConfig])
  else if (command.startsWith('migrate-'))
    await execute([
      'd1',
      'migrations',
      'apply',
      'DB',
      command === 'migrate-local' ? '--local' : '--remote',
      ...withConfig,
    ])
  else if (command === 'bundle-test' || command === 'deploy-check')
    await execute([
      'deploy',
      '--dry-run',
      '--outdir',
      command === 'bundle-test' ? '.wrangler/test-worker' : '.wrangler/deploy-check',
      ...withConfig,
    ])
  else {
    const values = await cloudflareEnvironment({ root, env })
    const key = values.OPENAI_API_KEY?.trim()
    let directory
    try {
      const secrets = []
      if (key) {
        directory = await mkdtemp(resolve(tmpdir(), 'splitly-deploy-secrets-'))
        const file = resolve(directory, 'secrets.json')
        await writeFile(file, JSON.stringify({ OPENAI_API_KEY: key }), { mode: 0o600 })
        secrets.push('--secrets-file', file)
      }
      await execute(['d1', 'migrations', 'apply', 'DB', '--remote', ...withConfig])
      await execute(['deploy', ...withConfig, ...secrets])
    } finally {
      if (directory) await rm(directory, { recursive: true, force: true })
    }
  }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    await runCloudflareCommand(process.argv[2])
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
