import { spawn } from 'node:child_process'

const windows = process.platform === 'win32'
const children = []
let stopping = false
function stop(code = 0) {
  if (stopping) return
  stopping = true
  for (const child of children) {
    if (child.exitCode !== null) continue
    try {
      if (windows) child.kill('SIGTERM')
      else process.kill(-child.pid, 'SIGTERM')
    } catch {
      /* The child may already have exited. */
    }
  }
  process.exitCode = code
}
for (const script of ['dev:api', 'dev:web']) {
  const child = spawn(windows ? 'pnpm.cmd' : 'pnpm', ['run', script], {
    stdio: 'inherit',
    detached: !windows,
    shell: windows,
  })
  children.push(child)
  child.on('error', (error) => {
    console.error(`無法啟動 ${script}: ${error.message}`)
    stop(1)
  })
  child.on('exit', (code) => {
    if (!stopping) stop(code || 0)
  })
}
process.on('SIGINT', () => stop())
process.on('SIGTERM', () => stop())
