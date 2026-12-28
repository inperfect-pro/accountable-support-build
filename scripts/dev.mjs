// `npm run dev`: fetches what is missing, starts the backend and the frontend
// together and prints the address. Uses only Node, because nothing may be
// installed yet.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const frontendPort = process.env.SUPPORT_FRONTEND_PORT || '5180'
const backendPort = process.env.SUPPORT_BACKEND_PORT || '8780'

function run(command, args) {
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit' })
  if (result.error?.code === 'ENOENT') {
    console.error(`\n"${command}" is not installed. README.md says how to install it.`)
    process.exit(1)
  }
  if (result.status !== 0) process.exit(result.status ?? 1)
}

/** True on a first run, or when the dependencies have changed since the last. */
function packagesAreStale() {
  const installed = join(root, 'node_modules', '.package-lock.json')
  if (!existsSync(installed)) return true
  return statSync(join(root, 'package-lock.json')).mtimeMs > statSync(installed).mtimeMs
}

if (packagesAreStale()) {
  console.log('Installing the frontend packages…')
  // npm_execpath is npm's own script, which runs the same on every system.
  run(process.execPath, [process.env.npm_execpath, 'install', '--no-audit', '--no-fund'])
}
run('uv', ['sync', '--quiet'])

const vite = join(
  dirname(createRequire(join(root, 'frontend', 'package.json')).resolve('vite/package.json')),
  'bin',
  'vite.js',
)

const children = []
let stopping = false

function stop(code) {
  if (stopping) return
  stopping = true
  for (const child of children) child.kill()
  process.exitCode = code
}

function start(command, args, cwd) {
  const child = spawn(command, args, { cwd, stdio: 'inherit' })
  child.on('exit', (code) => stop(code ?? 1))
  children.push(child)
}

process.on('SIGINT', () => stop(0))
process.on('SIGTERM', () => stop(0))

async function answers(url) {
  while (!stopping) {
    try {
      if ((await fetch(url)).ok) return true
    } catch {
      // Not up yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  return false
}

start(
  'uv',
  ['run', 'uvicorn', 'backend.app.main:create_app', '--factory', '--port', backendPort,
    '--reload', '--reload-dir', 'backend', '--log-level', 'warning'],
  root,
)

// The frontend starts once the backend answers, so no page asks too early.
const address = `http://localhost:${frontendPort}`
if (await answers(`http://127.0.0.1:${backendPort}/api/options`)) {
  start(process.execPath, [vite, '--logLevel', 'warn'], join(root, 'frontend'))
  if (await answers(address)) {
    console.log(`\nAccountable Support is running at ${address}\nPress Ctrl+C to stop.\n`)
  }
}
