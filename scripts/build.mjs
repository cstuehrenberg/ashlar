import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { closeSync, openSync } from 'node:fs'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const serverDirectory = join(root, 'server')
const requireServer = createRequire(join(serverDirectory, 'package.json'))
const dotenv = requireServer('dotenv')
const clientDirectory = join(root, 'client')
const serverEntry = join(serverDirectory, 'dist', 'server.js')
const viteEntry = join(root, 'node_modules', 'vite', 'bin', 'vite.js')
const runtimeKey = createHash('sha256').update(root.toLowerCase()).digest('hex').slice(0, 12)
const runtimeDirectory = join(homedir(), '.ashlar', 'runtime', runtimeKey)
const roles = {
  api: { entry: serverEntry, url: 'http://127.0.0.1:3000/api/health' },
  web: { entry: viteEntry, url: 'http://127.0.0.1:5173/' }
}

function fail(message) {
  throw new Error(message)
}

function runNpm(args, cwd, environment = {}) {
  const npmCli = process.env.npm_execpath
  if (!npmCli) {
    fail('Run this target through its npm script so npm can be located.')
  }

  const result = spawnSync(process.execPath, [npmCli, ...args], {
    cwd,
    env: { ...process.env, ...environment },
    stdio: 'inherit'
  })

  if (result.error) {
    throw result.error
  }
  if (result.status !== 0) {
    fail(`Command failed: npm ${args.join(' ')}`)
  }
}

function build() {
  runNpm(['run', 'build'], clientDirectory)
  runNpm(['run', 'build'], serverDirectory)
}

function initializeDatabase(seedSampleData, freshDatabase = false) {
  runNpm(['run', 'init-db'], serverDirectory, {
    SEED_SAMPLE_DATA: seedSampleData ? 'true' : 'false',
    ASHLAR_DATABASE_FRESH: freshDatabase ? 'true' : 'false'
  })
}

async function rebuildDatabase(seedSampleData) {
  let serverEnvironment = {}
  try {
    serverEnvironment = dotenv.parse(await readFile(join(serverDirectory, '.env'), 'utf8'))
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error
    }
  }

  const database = process.env.DB_NAME || serverEnvironment.DB_NAME || 'ashlar_db'
  const confirmation = process.env.CONFIRM_DB_TEARDOWN
  if (confirmation !== database) {
    fail(`Refusing to rebuild "${database}". Set CONFIRM_DB_TEARDOWN to the exact database name to continue.`)
  }

  await stopWeb()
  runNpm(['run', 'teardown-db'], serverDirectory, {
    CONFIRM_DB_TEARDOWN: confirmation
  })
  initializeDatabase(seedSampleData, true)
}

function pidFile(role) {
  return join(runtimeDirectory, `${role}.json`)
}

function sleep(milliseconds) {
  return new Promise((resolvePromise) => setTimeout(resolvePromise, milliseconds))
}

function processExists(pid) {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    if (error.code === 'ESRCH') {
      return false
    }
    if (error.code === 'EPERM') {
      return true
    }
    throw error
  }
}

function getCommandLine(pid) {
  const result = process.platform === 'win32'
    ? spawnSync('powershell.exe', [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      `$process = Get-CimInstance Win32_Process -Filter "ProcessId = ${pid}"; if ($process) { $process.CommandLine }`
    ], { encoding: 'utf8' })
    : spawnSync('ps', ['-p', String(pid), '-o', 'args='], { encoding: 'utf8' })

  if (result.error || result.status !== 0) {
    return ''
  }
  return result.stdout.trim()
}

function normalized(value) {
  return process.platform === 'win32' ? value.toLowerCase() : value
}

async function stopRole(role) {
  const metadataPath = pidFile(role)
  let metadata
  try {
    metadata = JSON.parse(await readFile(metadataPath, 'utf8'))
  } catch (error) {
    if (error.code === 'ENOENT') {
      return
    }
    if (error instanceof SyntaxError) {
      console.warn(`Ignoring invalid process metadata: ${metadataPath}`)
      await rm(metadataPath, { force: true })
      return
    }
    throw error
  }

  if (!Number.isSafeInteger(metadata.pid) || metadata.pid < 1) {
    console.warn(`Ignoring invalid process ID in ${metadataPath}`)
    await rm(metadataPath, { force: true })
    return
  }

  const expectedEntry = normalized(roles[role].entry)
  const commandLine = normalized(getCommandLine(metadata.pid))
  if (!commandLine.includes(expectedEntry)) {
    console.warn(`Not stopping ${role}: its saved PID no longer matches the managed command.`)
    await rm(metadataPath, { force: true })
    return
  }

  try {
    process.kill(metadata.pid, 'SIGTERM')
  } catch (error) {
    if (error.code !== 'ESRCH') {
      throw error
    }
  }
  for (let attempt = 0; attempt < 30 && processExists(metadata.pid); attempt += 1) {
    await sleep(250)
  }
  if (processExists(metadata.pid) && normalized(getCommandLine(metadata.pid)).includes(expectedEntry)) {
    try {
      process.kill(metadata.pid, 'SIGKILL')
    } catch (error) {
      if (error.code !== 'ESRCH') {
        throw error
      }
    }
    for (let attempt = 0; attempt < 20 && processExists(metadata.pid); attempt += 1) {
      await sleep(250)
    }
  }
  if (processExists(metadata.pid) && normalized(getCommandLine(metadata.pid)).includes(expectedEntry)) {
    fail(`Could not stop managed ${role} process ${metadata.pid}.`)
  }
  await rm(metadataPath, { force: true })
  console.log(`Stopped ${role} (PID ${metadata.pid}).`)
}

async function stopWeb() {
  await Promise.all([stopRole('web'), stopRole('api')])
}

function waitForReady(role, pid) {
  const { url } = roles[role]
  return new Promise((resolvePromise, rejectPromise) => {
    const deadline = Date.now() + 20000
    const poll = async () => {
      if (!processExists(pid)) {
        rejectPromise(new Error(`${role} process exited during startup. Check its log in ${runtimeDirectory}.`))
        return
      }
      try {
        const response = await fetch(url)
        if (response.ok) {
          resolvePromise()
          return
        }
      } catch {
        // The service may need a few seconds to bind its port.
      }
      if (Date.now() >= deadline) {
        rejectPromise(new Error(`${role} did not become ready at ${url}. Check its log in ${runtimeDirectory}.`))
        return
      }
      setTimeout(poll, 500)
    }
    void poll()
  })
}

async function startRole(role, args, cwd) {
  const logPath = join(runtimeDirectory, `${role}.log`)
  const descriptor = openSync(logPath, 'a')
  const child = spawn(process.execPath, [roles[role].entry, ...args], {
    cwd,
    detached: true,
    env: process.env,
    stdio: ['ignore', descriptor, descriptor]
  })
  closeSync(descriptor)

  await new Promise((resolvePromise, rejectPromise) => {
    child.once('spawn', resolvePromise)
    child.once('error', rejectPromise)
  })

  await writeFile(pidFile(role), JSON.stringify({
    pid: child.pid,
    entry: roles[role].entry
  }, null, 2))
  child.unref()

  try {
    await waitForReady(role, child.pid)
  } catch (error) {
    await stopRole(role)
    throw error
  }
  console.log(`${role} ready at ${roles[role].url}`)
}

async function deployWeb() {
  await mkdir(runtimeDirectory, { recursive: true })
  await stopWeb()
  try {
    await startRole('api', [], serverDirectory)
    await startRole('web', ['preview', '--host', '127.0.0.1', '--port', '5173', '--strictPort'], clientDirectory)
  } catch (error) {
    await stopWeb()
    throw error
  }
  console.log(`Managed process logs: ${runtimeDirectory}`)
}

async function removeDeployment() {
  await stopWeb()
  runNpm(['run', 'teardown-db'], serverDirectory)
  await Promise.all([
    rm(join(clientDirectory, 'dist'), { recursive: true, force: true }),
    rm(join(serverDirectory, 'dist'), { recursive: true, force: true })
  ])
}

async function runTarget(target) {
  switch (target) {
    case 'build':
      build()
      break
    case 'seed':
      await rebuildDatabase(true)
      break
    case 'stop':
      await stopWeb()
      break
    case 'remove':
      await removeDeployment()
      break
    case 'deploy-full':
      build()
      await rebuildDatabase(false)
      await deployWeb()
      break
    case 'deploy-lite':
      build()
      await rebuildDatabase(false)
      await deployWeb()
      break
    case 'deploy-db':
      await rebuildDatabase(false)
      break
    case 'deploy-web':
      build()
      await deployWeb()
      break
    default:
      fail(`Unknown target "${target}". Use build, seed, stop, remove, deploy-full, deploy-lite, deploy-db, or deploy-web.`)
  }
}

const target = process.argv[2]
if (!target) {
  console.error('Specify a target: build, seed, stop, remove, deploy-full, deploy-lite, deploy-db, or deploy-web.')
  process.exitCode = 1
} else {
  runTarget(target).catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
}
