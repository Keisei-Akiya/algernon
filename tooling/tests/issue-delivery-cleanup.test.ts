import { execFile } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { removeMergedBranch, withoutGitEnvironment } from '#tooling/issue-delivery/activities.ts'

const run = promisify(execFile)
const git = async (cwd: string, ...args: ReadonlyArray<string>): Promise<string> =>
  (
    await run('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'core.hooksPath=', ...args], {
      cwd,
      env: withoutGitEnvironment(),
    })
  ).stdout.trim()

describe('merged branch cleanup', () => {
  let root: string
  let main: string
  let worktree: string
  let sha: string
  const branches = async (): Promise<string> => git(main, 'for-each-ref', '--format=%(refname:short)', 'refs/heads')
  const merged = () => ({ state: 'MERGED', headRefName: 'feat/x', headRefOid: sha })

  beforeEach(async () => {
    root = await mkdtemp(join(process.env['TMPDIR'] ?? '/tmp', 'branch-cleanup-'))
    main = join(root, 'main')
    worktree = join(root, 'feature')
    await git(root, 'init', '-q', '-b', 'main', main)
    await git(main, 'commit', '-q', '--allow-empty', '-m', 'init')
    await git(main, 'worktree', 'add', '-q', '-b', 'feat/x', worktree)
    await git(worktree, 'commit', '-q', '--allow-empty', '-m', 'feature')
    sha = await git(worktree, 'rev-parse', 'HEAD')
  })
  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  it('removes the worktree and the branch of a merged PR', async () => {
    expect(await removeMergedBranch(main, merged(), sha)).toBe('removed feat/x')
    expect(await branches()).toBe('main')
    expect(await git(main, 'worktree', 'list')).not.toContain(worktree)
  })

  it('keeps a branch with commits that are not in the merged PR', async () => {
    await git(worktree, 'commit', '-q', '--allow-empty', '-m', 'unpushed')
    expect(await removeMergedBranch(main, merged(), sha)).toContain('kept feat/x: local head')
    expect(await branches()).toContain('feat/x')
  })

  it('keeps a worktree with uncommitted files', async () => {
    await writeFile(join(worktree, 'draft.txt'), 'draft')
    await expect(removeMergedBranch(main, merged(), sha)).rejects.toThrow()
    expect(await branches()).toContain('feat/x')
  })

  it('keeps the branch of an unmerged PR', async () => {
    expect(await removeMergedBranch(main, { ...merged(), state: 'OPEN' }, sha)).toContain('PR is not merged')
    expect(await branches()).toContain('feat/x')
  })
})
