import { execFile, spawn, type ChildProcess } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { createConnection, createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { afterAll, expect, it } from 'vitest'
import { Client, Connection } from '@temporalio/client'
import temporalProtoPackage from '@temporalio/proto'
import { hasFreshPoller } from '#tooling/issue-delivery/readiness.ts'
import { issueDelivery } from '#tooling/issue-delivery/workflow.ts'

const temporalProto = temporalProtoPackage.temporal

const execute = promisify(execFile)
const reservePort = async (): Promise<number> => {
  const server = createServer()
  await new Promise<void>((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve))
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('could not allocate test port')
  await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())))
  return address.port
}
const delay = (duration: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, duration))
const waitForServer = async (address: string, child: ChildProcess): Promise<void> => {
  const [host, port] = address.split(':')
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const connected = await new Promise<boolean>((resolve) => {
      const socket = createConnection({ host, port: Number(port) })
      socket.setTimeout(500)
      socket.once('connect', () => {
        socket.destroy()
        resolve(true)
      })
      socket.once('error', () => resolve(false))
      socket.once('timeout', () => {
        socket.destroy()
        resolve(false)
      })
    })
    if (connected) return
    await delay(250)
  }
  throw processFailure(child, new Error(`Temporal server did not start at ${address}`))
}
const waitForWorker = async (address: string, child: ChildProcess): Promise<void> => {
  try {
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const connection = await Connection.connect({ address })
      const client = new Client({ connection })
      const { pollers } = await client.workflowService.describeTaskQueue({
        namespace: 'default',
        taskQueue: { name: 'issue-delivery' },
        taskQueueType: temporalProto.api.enums.v1.TaskQueueType.TASK_QUEUE_TYPE_WORKFLOW,
      })
      await connection.close()
      if (hasFreshPoller(pollers ?? [], Date.now())) return
      await delay(500)
    }
    throw new Error('Temporal Worker did not start polling')
  } catch (error) {
    throw processFailure(child, error)
  }
}
const stop = async (child: ChildProcess | undefined): Promise<void> => {
  if (!child || child.exitCode !== null || child.signalCode !== null) return
  child.kill('SIGTERM')
  await new Promise<void>((resolve) => child.once('exit', () => resolve()))
}
const stderrByChild = new WeakMap<ChildProcess, string>()
const start = (file: string, env: NodeJS.ProcessEnv): ChildProcess => {
  const child = spawn(process.execPath, ['--experimental-strip-types', file], {
    env,
    stdio: ['ignore', 'ignore', 'pipe'],
  })
  stderrByChild.set(child, '')
  child.stderr?.setEncoding('utf8').on('data', (chunk: string) => {
    const current = stderrByChild.get(child) ?? ''
    stderrByChild.set(child, `${current}${chunk}`.slice(-16_384))
  })
  return child
}
const processFailure = (child: ChildProcess, error: unknown): Error => {
  const message = error instanceof Error ? error.message : String(error)
  const stderr = stderrByChild.get(child)?.trim()
  const state = `pid=${child.pid ?? 'unavailable'} exitCode=${child.exitCode ?? 'running'} signal=${child.signalCode ?? 'none'}`
  return new Error(`${message}\nChild process ${state}${stderr ? `\nstderr:\n${stderr}` : '\nstderr: <empty>'}`)
}
const cli = async (env: NodeJS.ProcessEnv, ...args: ReadonlyArray<string>): Promise<string> =>
  (await execute(process.execPath, ['--experimental-strip-types', 'tooling/issue-delivery/cli.ts', ...args], { env }))
    .stdout

let temporary = ''
let server: ChildProcess | undefined
let worker: ChildProcess | undefined
afterAll(async () => {
  await stop(worker)
  await stop(server)
  if (temporary) await rm(temporary, { recursive: true, force: true })
})

it('checks server and worker processes and retains workflow state across server restart', async () => {
  temporary = await mkdtemp(join(process.env['TMPDIR'] ?? tmpdir(), 'issue-delivery-server-'))
  const port = await reservePort()
  const env = {
    ...process.env,
    TEMPORAL_NAMESPACE: 'default',
    TEMPORAL_PORT: String(port),
    TEMPORAL_ADDRESS: `127.0.0.1:${port}`,
    TEMPORAL_DB_FILENAME: join(temporary, 'temporal.db'),
  }
  await expect(cli(env, 'status', '930012')).rejects.toThrow('pnpm issue:delivery:server')

  server = start('tooling/issue-delivery/server.ts', env)
  await waitForServer(env['TEMPORAL_ADDRESS'], server)
  await expect(cli(env, 'status', '930012')).rejects.toThrow('pnpm issue:delivery:worker')

  worker = start('tooling/issue-delivery/worker.ts', env)
  await waitForWorker(env['TEMPORAL_ADDRESS'], worker)
  const connection = await Connection.connect({ address: env['TEMPORAL_ADDRESS'] })
  const client = new Client({ connection })
  await client.workflow.start(issueDelivery, {
    workflowId: 'issue-delivery-930012',
    workflowIdReusePolicy: 'REJECT_DUPLICATE',
    taskQueue: 'issue-delivery',
    args: [{ repo: 'Keisei-Akiya/algernon', number: 930012 }],
  })
  expect(await cli(env, 'status', '930012')).toContain('"phase": "test-preparation"')
  await connection.close()
  await stop(worker)
  worker = undefined
  await stop(server)
  server = undefined

  server = start('tooling/issue-delivery/server.ts', env)
  await waitForServer(env['TEMPORAL_ADDRESS'], server)
  worker = start('tooling/issue-delivery/worker.ts', env)
  await waitForWorker(env['TEMPORAL_ADDRESS'], worker)
  expect(await cli(env, 'status', '930012')).toContain('"phase": "test-preparation"')
}, 120_000)

it('treats pollers up to 90 seconds old as live', () => {
  const now = 10_000_000
  expect(hasFreshPoller([{ lastAccessTime: { seconds: now / 1000 } }], now)).toBe(true)
  expect(hasFreshPoller([{ lastAccessTime: { seconds: (now - 48_000) / 1000 } }], now)).toBe(true)
  expect(hasFreshPoller([{ lastAccessTime: { seconds: (now - 70_000) / 1000 } }], now)).toBe(true)
  expect(hasFreshPoller([{ lastAccessTime: { seconds: (now - 90_001) / 1000 } }], now)).toBe(false)
  expect(hasFreshPoller([{}], now)).toBe(false)
})
