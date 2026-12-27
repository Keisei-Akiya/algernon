import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { D1_DATABASE_NAMES, parseD1DatabaseList, resolveD1DatabaseId } from '#tooling/d1-databases.ts'

export type DeployRole = 'production' | 'preview'
type CommandResult = { status: number | null; stdout: string; stderr: string; error?: Error }
type CommandRunner = (args: readonly string[], cwd: string, env: NodeJS.ProcessEnv) => CommandResult

const apiDirectory = fileURLToPath(new URL('../apps/api', import.meta.url))
const migrationDirectory = '../../modules/practice/database/migrations'

const runCf: CommandRunner = (args, cwd, env) => {
  const captureOutput = args[0] === 'd1' && args[1] === 'list'
  const result = spawnSync('pnpm', ['--dir', apiDirectory, 'exec', 'cf', ...args], {
    cwd,
    env,
    encoding: 'utf8',
    stdio: captureOutput ? ['ignore', 'pipe', 'pipe'] : ['ignore', 'inherit', 'inherit'],
  })
  return {
    status: result.status,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    ...(result.error ? { error: result.error } : {}),
  }
}

const checked = (runner: CommandRunner, args: readonly string[], cwd: string, env: NodeJS.ProcessEnv): string => {
  const result = runner(args, cwd, env)
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(result.stderr || result.stdout || `cf exited ${result.status}`)
  return result.stdout
}

export function deploy(role: DeployRole, runner: CommandRunner = runCf): void {
  const databaseName = D1_DATABASE_NAMES[role]
  const databases = parseD1DatabaseList(
    checked(runner, ['d1', 'list', '--fields', 'uuid,name'], apiDirectory, process.env),
  )
  const databaseId = resolveD1DatabaseId(databases, databaseName)
  if (role === 'preview' && databaseId === resolveD1DatabaseId(databases, D1_DATABASE_NAMES.production)) {
    throw new Error('Preview D1 database resolves to the production database')
  }
  console.log(`${role}: D1 database ${databaseName}; migrations run before deploy.`)
  checked(runner, ['d1', 'migrations', 'apply', databaseId, '--dir', migrationDirectory], apiDirectory, {
    ...process.env,
    CI: 'true',
  })
  checked(runner, role === 'production' ? ['deploy'] : ['previews', 'deploy'], apiDirectory, {
    ...process.env,
    D1_DATABASE_ID: databaseId,
  })
}

if (import.meta.main) {
  const role = process.argv[2]
  if (role !== 'production' && role !== 'preview') throw new Error('Pass production or preview')
  deploy(role)
}
