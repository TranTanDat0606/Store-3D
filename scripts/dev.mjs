#!/usr/bin/env node
/**
 * Starts the API and the Vite dev server together, without extra dependencies.
 *
 * Usage: npm run dev   (from the repository root)
 */
import { spawn } from 'node:child_process'

const isWindows = process.platform === 'win32'
const targets = [
  { name: 'server', cwd: 'server' },
  { name: 'client', cwd: 'client' },
]

const children = []
let shuttingDown = false

function killTree(child) {
  if (child.exitCode !== null || child.signalCode !== null) return
  if (isWindows) {
    // npm.cmd spawns node as a grandchild; taskkill /T is required to stop it.
    spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
    return
  }
  child.kill('SIGTERM')
}

function shutdown(code) {
  if (shuttingDown) return
  shuttingDown = true
  for (const child of children) killTree(child)
  process.exitCode = code
  setTimeout(() => process.exit(code), 750).unref()
}

for (const target of targets) {
  const child = spawn('npm', ['run', 'dev'], {
    cwd: target.cwd,
    stdio: 'inherit',
    shell: true,
    env: process.env,
  })
  children.push(child)

  child.on('error', (error) => {
    console.error(`[dev] Không thể khởi chạy ${target.name}:`, error.message)
    shutdown(1)
  })

  child.on('exit', (code, signal) => {
    if (shuttingDown) return
    console.error(`[dev] ${target.name} đã dừng (${signal ?? code}). Đang dừng tiến trình còn lại...`)
    shutdown(code ?? 1)
  })
}

process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))
