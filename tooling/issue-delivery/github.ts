import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import type { Event, IssueRef } from '#tooling/issue-delivery/model.ts'

const run = promisify(execFile)
const gh = async (args: ReadonlyArray<string>): Promise<string> => {
  const { stdout } = await run('gh', [...args], { maxBuffer: 1_000_000 })
  return stdout.trim()
}
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const parseRecord = (value: string): Record<string, unknown> => {
  const parsed: unknown = JSON.parse(value)
  if (!isRecord(parsed)) throw new Error('GitHub returned invalid JSON')
  return parsed
}

export const assertOpenIssue = async (issue: IssueRef): Promise<void> => {
  const result = parseRecord(await gh(['issue', 'view', String(issue.number), '--repo', issue.repo, '--json', 'state']))
  if (result['state'] !== 'OPEN') throw new Error(`issue #${issue.number} is not open`)
}

export const assertEventEvidence = async (issue: IssueRef, event: Event): Promise<void> => {
  if (
    event.kind !== 'pr-registered' &&
    event.kind !== 'approved' &&
    event.kind !== 'merged' &&
    event.kind !== 'reviewed' &&
    event.kind !== 'final-checked'
  )
    return
  const number = event.number
  const pr = parseRecord(
    await gh([
      'pr',
      'view',
      String(number),
      '--repo',
      issue.repo,
      '--json',
      'number,baseRefName,headRefOid,state,mergedAt,mergeCommit',
    ]),
  )
  const mergeCommit = isRecord(pr['mergeCommit']) ? pr['mergeCommit'] : undefined
  if (pr['number'] !== number || pr['baseRefName'] !== 'main' || pr['headRefOid'] !== event.sha)
    throw new Error('PR repo/base/head SHA does not match submitted evidence')
  if (event.kind !== 'merged' && event.kind !== 'final-checked' && pr['state'] !== 'OPEN')
    throw new Error('PR must still be open at this delivery boundary')
  if (
    (event.kind === 'merged' || event.kind === 'final-checked') &&
    (typeof pr['mergedAt'] !== 'string' || mergeCommit?.['oid'] !== event.mergeSha)
  )
    throw new Error('GitHub merge state/commit does not match submitted evidence')
  if (event.kind === 'approved' && pr['state'] === 'MERGED') throw new Error('approval must be submitted before merge')
}
