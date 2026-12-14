import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { generateCloudflareConfig } from './cloudflare-config.mjs'
const require = createRequire(import.meta.url),
  cli = resolve(dirname(require.resolve('wrangler/package.json')), 'bin/wrangler.js')
function wrangler(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [cli, ...args], { stdio: 'inherit' })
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
try {
  const command = process.argv[2]
  if (!['dev', 'migrate-local', 'migrate-remote', 'deploy', 'bundle-test'].includes(command))
    throw new Error('不支援的 Cloudflare 指令')
  const mode =
    command === 'bundle-test' ? 'test' : ['dev', 'migrate-local'].includes(command) ? 'local' : 'deploy'
  const config = await generateCloudflareConfig(mode),
    withConfig = ['--config', config]
  if (command === 'dev')
    await wrangler(['dev', '--port', '8787', '--env-file', resolve('.env'), ...withConfig])
  else if (command.startsWith('migrate-'))
    await wrangler([
      'd1',
      'migrations',
      'apply',
      'DB',
      command === 'migrate-local' ? '--local' : '--remote',
      ...withConfig,
    ])
  else if (command === 'bundle-test')
    await wrangler(['deploy', '--dry-run', '--outdir', '.wrangler/test-worker', ...withConfig])
  else {
    await wrangler(['d1', 'migrations', 'apply', 'DB', '--remote', ...withConfig])
    await wrangler(['deploy', ...withConfig])
  }
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
