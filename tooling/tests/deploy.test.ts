import { describe, expect, it, vi } from 'vitest'
import { deploy, type DeployRole } from '#tooling/deploy.ts'

type Invocation = { args: readonly string[]; cwd: string; env: NodeJS.ProcessEnv }

const listOutput = JSON.stringify([
  { name: 'algernon-db', uuid: 'production-id' },
  { name: 'algernon-db-preview', uuid: 'preview-id' },
])

const runWith = (role: DeployRole, migrationStatus = 0): ReadonlyArray<Invocation> => {
  const invocations: Invocation[] = []
  deploy(role, (args, cwd, env) => {
    invocations.push({ args, cwd, env })
    if (args[0] === 'd1' && args[1] === 'list') {
      return { status: 0, stdout: listOutput, stderr: '' }
    }
    if (args[0] === 'd1' && args[1] === 'migrations') {
      return { status: migrationStatus, stdout: '', stderr: 'migration failed' }
    }
    return { status: 0, stdout: '', stderr: '' }
  })
  return invocations
}

describe('deploy orchestration', () => {
  it('applies preview migrations before deploying with preview D1 id', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined)
    const invocations = runWith('preview')
    expect(log).toHaveBeenCalledExactlyOnceWith(
      'preview: D1 database algernon-db-preview; migrations run before deploy.',
    )
    log.mockRestore()
    expect(invocations.map(({ args }) => args)).toEqual([
      ['d1', 'list', '--fields', 'uuid,name'],
      ['d1', 'migrations', 'apply', 'preview-id', '--dir', '../../modules/practice/database/migrations'],
      ['previews', 'deploy'],
    ])
    expect(invocations[1]?.cwd).toContain('/apps/api')
    expect(invocations[1]?.env['CI']).toBe('true')
    expect(invocations[2]?.env['D1_DATABASE_ID']).toBe('preview-id')
  })

  it('uses production migration and deploy commands', () => {
    expect(runWith('production').map(({ args }) => args)).toEqual([
      ['d1', 'list', '--fields', 'uuid,name'],
      ['d1', 'migrations', 'apply', 'production-id', '--dir', '../../modules/practice/database/migrations'],
      ['deploy'],
    ])
  })

  it('never deploys when migration fails', () => {
    const invocations: Invocation[] = []
    expect(() =>
      deploy('production', (args, cwd, env) => {
        invocations.push({ args, cwd, env })
        return args[0] === 'd1' && args[1] === 'list'
          ? { status: 0, stdout: listOutput, stderr: '' }
          : { status: 1, stdout: '', stderr: 'migration failed' }
      }),
    ).toThrow('migration failed')
    expect(invocations.map(({ args }) => args)).toEqual([
      ['d1', 'list', '--fields', 'uuid,name'],
      ['d1', 'migrations', 'apply', 'production-id', '--dir', '../../modules/practice/database/migrations'],
    ])
  })

  it('rejects preview resolving to the production D1 id', () => {
    const sharedId = JSON.stringify([
      { name: 'algernon-db', uuid: 'same-id' },
      { name: 'algernon-db-preview', uuid: 'same-id' },
    ])
    const invocations: Invocation[] = []
    expect(() =>
      deploy('preview', (args, cwd, env) => {
        invocations.push({ args, cwd, env })
        return { status: 0, stdout: sharedId, stderr: '' }
      }),
    ).toThrow('Preview D1 database resolves to the production database')
    expect(invocations).toHaveLength(1)
  })
})
