import { execFile } from 'node:child_process'
import { realpath } from 'node:fs/promises'
import { promisify } from 'node:util'
import { repository } from '#tooling/issue-delivery/model.ts'

const run = promisify(execFile)

export const withoutGitEnvironment = (): NodeJS.ProcessEnv =>
  Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')))

export type PullRequestHead = { state: string; headRefName: string; headRefOid: string }

const isPullRequestHead = (value: unknown): value is PullRequestHead =>
  typeof value === 'object' &&
  value !== null &&
  'state' in value &&
  typeof value.state === 'string' &&
  'headRefName' in value &&
  typeof value.headRefName === 'string' &&
  'headRefOid' in value &&
  typeof value.headRefOid === 'string'

const worktreeOf = (porcelain: string, branch: string): string | undefined =>
  porcelain
    .split('\n\n')
    .map((block) => block.split('\n'))
    .find((lines) => lines.includes(`branch refs/heads/${branch}`))?.[0]
    ?.slice('worktree '.length)

export const removeMergedBranch = async (directory: string, pr: PullRequestHead, sha: string): Promise<string> => {
  const git = async (...args: ReadonlyArray<string>): Promise<string> =>
    (await run('git', [...args], { cwd: directory, env: withoutGitEnvironment() })).stdout.trim()
  const branch = pr.headRefName
  if (pr.state !== 'MERGED' || pr.headRefOid !== sha) return `kept ${branch}: PR is not merged at ${sha}`
  if (branch === 'main') return 'kept main: protected branch'
  const tip = await git('for-each-ref', '--format=%(objectname)', `refs/heads/${branch}`)
  if (!tip) return `nothing to remove: no local branch ${branch}`
  if (tip !== sha) return `kept ${branch}: local head ${tip} differs from merged head ${sha}`
  const worktree = worktreeOf(await git('worktree', 'list', '--porcelain'), branch)
  if (worktree) {
    if ((await realpath(worktree)) === (await realpath(await git('rev-parse', '--show-toplevel'))))
      return `kept ${branch}: it is checked out where the worker runs`
    await git('worktree', 'remove', worktree)
  }
  await git('branch', '-D', branch)
  return `removed ${branch}`
}

export const cleanupLocalBranch = async (number: number, sha: string): Promise<string> => {
  const { stdout } = await run('gh', [
    'pr',
    'view',
    String(number),
    '--repo',
    repository,
    '--json',
    'state,headRefName,headRefOid',
  ])
  const pr: unknown = JSON.parse(stdout)
  if (!isPullRequestHead(pr)) throw new Error('GitHub returned invalid PR data')
  return removeMergedBranch(process.cwd(), pr, sha)
}
