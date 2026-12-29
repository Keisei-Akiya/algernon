import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { TestWorkflowEnvironment } from '@temporalio/testing'
import { Worker } from '@temporalio/worker'
import { assert, integer, property, string } from 'fast-check'
import { issueDelivery, getDeliveryState, submitDeliveryEvent } from '#tooling/issue-delivery/workflow.ts'
import type { Event, IssueRef } from '#tooling/issue-delivery/model.ts'
import {
  assertSuccessfulChecks,
  assertPullRequestEvidence,
  isIssueReferencedInPullRequest,
} from '#tooling/issue-delivery/github.ts'
import { applyEvent, initialState } from '#tooling/issue-delivery/model.ts'

const sha1 = '0123456789abcdef0123456789abcdef01234567'
const sha2 = 'abcdef0123456789abcdef0123456789abcdef01'
const sha3 = '2222222222222222222222222222222222222222'
const mergeSha = '1111111111111111111111111111111111111111'
const issue: IssueRef = { repo: 'Keisei-Akiya/algernon', number: 930011 }
const taskQueue = 'issue-delivery'
const run = promisify(execFile)

describe('PR issue references', () => {
  it('accepts exact references in the title or body', () => {
    expect(isIssueReferencedInPullRequest(issue.number, `fix: #${issue.number}`, '')).toBe(true)
    expect(isIssueReferencedInPullRequest(issue.number, '', `Refs #${issue.number} and (#${issue.number})`)).toBe(true)
  })

  it('rejects PRs without the target issue reference', () => {
    expect(isIssueReferencedInPullRequest(issue.number, 'unrelated title', 'No issue reference')).toBe(false)
  })

  it('rejects partial references to a longer issue number', () => {
    assert(
      property(integer({ min: 0, max: 9 }), (suffix) => {
        expect(isIssueReferencedInPullRequest(2, '', `This refers to #2${suffix}`)).toBe(false)
      }),
    )
  })

  it('rejects issue numbers embedded in identifier-like text', () => {
    expect(isIssueReferencedInPullRequest(2, '', 'abc#2 or #2_suffix')).toBe(false)
  })
})

describe('head-changed GitHub evidence', () => {
  const event: Event = { kind: 'head-changed', phase: 'review', round: 1, number: 82, sha: sha2 }
  const pr = {
    number: 82,
    title: 'PR references the issue',
    body: `Refs #${issue.number}`,
    baseRefName: 'main',
    headRefOid: sha2,
    state: 'OPEN',
  }

  it('accepts only the open PR head for the referenced issue', () => {
    expect(() => assertPullRequestEvidence(issue, event, pr)).not.toThrow()
  })

  it.each([
    { ...pr, state: 'CLOSED' },
    { ...pr, headRefOid: sha1 },
    { ...pr, body: 'unrelated' },
    { ...pr, baseRefName: 'release' },
    { ...pr, number: 81 },
  ])('rejects mismatched or non-open PR evidence %#', (candidate) => {
    expect(() => assertPullRequestEvidence(issue, event, candidate)).toThrow()
  })
})

describe('PR status checks', () => {
  it('accepts successful CheckRun and StatusContext results', () => {
    expect(() => assertSuccessfulChecks([{ conclusion: 'SUCCESS' }, { state: 'SUCCESS' }])).not.toThrow()
  })

  it('rejects any CheckRun conclusion other than success', () => {
    assert(
      property(
        string().filter((conclusion) => conclusion !== 'SUCCESS'),
        (conclusion) => {
          expect(() => assertSuccessfulChecks([{ conclusion }])).toThrow()
        },
      ),
    )
  })

  it('rejects an empty rollup', () => {
    expect(() => assertSuccessfulChecks([])).toThrow()
  })

  it.each([
    [{ conclusion: 'FAILURE' }],
    [{ state: 'FAILURE' }],
    [{ conclusion: null, state: 'PENDING' }],
    [{ state: 'PENDING' }],
  ])('rejects failed or incomplete results %#', (checks) => {
    expect(() => assertSuccessfulChecks(checks)).toThrow()
  })
})

describe('head change events', () => {
  it('is submitted from review and reopens verification for the new SHA', async () => {
    const env = await TestWorkflowEnvironment.createLocal({ server: { startupTimeout: '30s' } })
    const worker = await workerFor(env)
    const running = worker.run()
    try {
      const handle = await env.client.workflow.start(issueDelivery, {
        workflowId: `issue-delivery-head-change-${issue.number}`,
        taskQueue,
        args: [issue],
      })
      await submit(handle, {
        kind: 'prepared',
        phase: 'test-preparation',
        round: 1,
        acceptanceCriteria: 'head changes rerun verification',
      })
      await submit(handle, { kind: 'implemented', phase: 'implementation', round: 1, sha: sha1 })
      await submit(handle, {
        kind: 'verified',
        phase: 'verification',
        round: 1,
        sha: sha1,
        evidence: { command: 'pnpm check', result: 'pass', exitCode: 0 },
      })
      await submit(handle, { kind: 'pr-registered', phase: 'pr-registration', round: 1, number: 82, sha: sha1 })
      await submit(handle, {
        kind: 'reviewed',
        phase: 'review',
        round: 1,
        number: 82,
        sha: sha1,
        decision: { kind: 'waiting', detail: 'pending' },
      })
      await expect(
        submit(handle, { kind: 'head-changed', phase: 'review', round: 1, number: 82, sha: sha1 }),
      ).rejects.toThrow()
      await expect(
        submit(handle, { kind: 'head-changed', phase: 'review', round: 2, number: 82, sha: sha2 }),
      ).rejects.toThrow()
      await expect(
        handle.executeUpdate(submitDeliveryEvent, {
          args: [{ kind: 'head-changed', phase: 'verification', round: 1, number: 82, sha: sha2 }],
        }),
      ).rejects.toThrow()
      await submit(handle, { kind: 'head-changed', phase: 'review', round: 1, number: 82, sha: sha2 })
      expect(await handle.query(getDeliveryState)).toMatchObject({
        phase: 'verification',
        round: 2,
        implementationSha: sha2,
      })
      await submit(handle, {
        kind: 'verified',
        phase: 'verification',
        round: 2,
        sha: sha2,
        evidence: { command: 'pnpm check', result: 'pass', exitCode: 0 },
      })
      await submit(handle, { kind: 'pr-registered', phase: 'pr-registration', round: 2, number: 82, sha: sha2 })
      await submit(handle, {
        kind: 'reviewed',
        phase: 'review',
        round: 2,
        number: 82,
        sha: sha2,
        decision: { kind: 'approved' },
      })
      await expect(
        submit(handle, { kind: 'approved', phase: 'approval', round: 2, number: 82, sha: sha1 }),
      ).rejects.toThrow()
      await submit(handle, { kind: 'approved', phase: 'approval', round: 2, number: 82, sha: sha2 })
      await expect(
        submit(handle, {
          kind: 'merged',
          phase: 'merge-confirmation',
          round: 2,
          number: 82,
          sha: sha1,
          mergeSha,
        }),
      ).rejects.toThrow()
      await submit(handle, {
        kind: 'head-changed',
        phase: 'merge-confirmation',
        round: 2,
        number: 82,
        sha: sha3,
      })
      expect(await handle.query(getDeliveryState)).toMatchObject({
        phase: 'verification',
        round: 3,
        implementationSha: sha3,
      })
    } finally {
      worker.shutdown()
      await running
      await env.teardown()
    }
  }, 60_000)
})

describe('head change properties', () => {
  it('always clears prior evidence and binds the next approval to the latest head', () => {
    assert(
      property(integer({ min: 1, max: 8 }), (changes) => {
        let state = initialState(issue)
        state = applyEvent(state, {
          kind: 'prepared',
          phase: 'test-preparation',
          round: 1,
          acceptanceCriteria: 'verify every changed head',
        })
        state = applyEvent(state, { kind: 'implemented', phase: 'implementation', round: 1, sha: sha1 })
        state = applyEvent(state, {
          kind: 'verified',
          phase: 'verification',
          round: 1,
          sha: sha1,
          evidence: { command: 'pnpm check', result: 'pass', exitCode: 0 },
        })
        state = applyEvent(state, { kind: 'pr-registered', phase: 'pr-registration', round: 1, number: 83, sha: sha1 })
        state = applyEvent(state, {
          kind: 'reviewed',
          phase: 'review',
          round: 1,
          number: 83,
          sha: sha1,
          decision: { kind: 'approved' },
        })
        let latestSha = sha1
        for (let index = 0; index < changes; index += 1) {
          latestSha = latestSha === sha2 ? sha3 : sha2
          state = applyEvent(state, {
            kind: 'head-changed',
            phase: 'approval',
            round: state.round,
            number: 83,
            sha: latestSha,
          })
          expect(state).toMatchObject({ phase: 'verification', implementationSha: latestSha })
          expect(state.verification).toBeUndefined()
          expect(state.review).toBeUndefined()
          expect(state.pr).toBeUndefined()
          state = applyEvent(state, {
            kind: 'verified',
            phase: 'verification',
            round: state.round,
            sha: latestSha,
            evidence: { command: 'pnpm check', result: 'pass', exitCode: 0 },
          })
          state = applyEvent(state, {
            kind: 'pr-registered',
            phase: 'pr-registration',
            round: state.round,
            number: 83,
            sha: latestSha,
          })
          state = applyEvent(state, {
            kind: 'reviewed',
            phase: 'review',
            round: state.round,
            number: 83,
            sha: latestSha,
            decision: { kind: 'approved' },
          })
        }
        expect(() =>
          applyEvent(state, {
            kind: 'approved',
            phase: 'approval',
            round: state.round,
            number: 83,
            sha: latestSha === sha2 ? sha3 : sha2,
          }),
        ).toThrow()
        state = applyEvent(state, {
          kind: 'approved',
          phase: 'approval',
          round: state.round,
          number: 83,
          sha: latestSha,
        })
        const afterMergePhaseChange = applyEvent(state, {
          kind: 'head-changed',
          phase: 'merge-confirmation',
          round: state.round,
          number: 83,
          sha: latestSha === sha2 ? sha3 : sha2,
        })
        expect(afterMergePhaseChange).toMatchObject({
          phase: 'verification',
          round: state.round + 1,
          implementationSha: latestSha === sha2 ? sha3 : sha2,
        })
      }),
    )
  })
})

const workerFor = (env: TestWorkflowEnvironment) =>
  Worker.create({
    connection: env.nativeConnection,
    namespace: env.namespace ?? 'default',
    taskQueue,
    workflowsPath: new URL('../issue-delivery/workflow.ts', import.meta.url).pathname,
    maxConcurrentWorkflowTaskExecutions: 2,
    activities: { cleanupLocalBranch: async (number: number, sha: string) => `removed for #${number} at ${sha}` },
  })
const envHandle = (env: TestWorkflowEnvironment, id: string) => env.client.workflow.getHandle(id)
const submit = async (handle: ReturnType<typeof envHandle>, event: Event): Promise<void> => {
  await handle.executeUpdate(submitDeliveryEvent, { args: [event] })
}

describe('Temporal issue delivery workflow', () => {
  let env: TestWorkflowEnvironment
  beforeAll(async () => {
    env = await TestWorkflowEnvironment.createLocal({ server: { startupTimeout: '30s' } })
  }, 120_000)
  afterAll(async () => {
    await env?.teardown()
  }, 30_000)

  it('rejects stale evidence and duplicate starts, resumes after worker restart, revises, merges and completes', async () => {
    const id = `issue-delivery-${issue.number}`
    const firstWorker = await workerFor(env)
    const firstRun = firstWorker.run()
    const handle = await env.client.workflow.start(issueDelivery, {
      workflowId: id,
      workflowIdReusePolicy: 'REJECT_DUPLICATE',
      taskQueue,
      args: [issue],
    })
    await expect(
      env.client.workflow.start(issueDelivery, {
        workflowId: id,
        workflowIdReusePolicy: 'REJECT_DUPLICATE',
        taskQueue,
        args: [issue],
      }),
    ).rejects.toThrow()
    expect((await handle.query(getDeliveryState)).phase).toBe('test-preparation')
    const cli = async (...args: ReadonlyArray<string>): Promise<string> =>
      (
        await run(process.execPath, ['--experimental-strip-types', 'tooling/issue-delivery/cli.ts', ...args], {
          encoding: 'utf8',
          env: { ...process.env, TEMPORAL_ADDRESS: env.address },
        })
      ).stdout
    expect(await cli('status', String(issue.number))).toContain('"phase": "test-preparation"')
    const temporary = await mkdtemp(join(process.env['TMPDIR'] ?? '/tmp', 'issue-delivery-'))
    try {
      const eventPath = join(temporary, 'prepared.json')
      await writeFile(
        eventPath,
        JSON.stringify({
          kind: 'prepared',
          phase: 'test-preparation',
          round: 1,
          acceptanceCriteria: 'Given/When/Then cases documented',
        }),
      )
      expect(await cli('submit', String(issue.number), eventPath)).toContain('"phase": "implementation"')
    } finally {
      await rm(temporary, { recursive: true, force: true })
    }
    firstWorker.shutdown()
    await firstRun

    const resumedWorker = await workerFor(env)
    const resumedRun = resumedWorker.run()
    expect((await handle.query(getDeliveryState)).phase).toBe('implementation')
    await expect(
      handle.executeUpdate(submitDeliveryEvent, { args: [{ kind: 'implemented', phase: 'implementation', round: 1 }] }),
    ).rejects.toThrow()
    await submit(handle, { kind: 'implemented', phase: 'implementation', round: 1, sha: sha1 })
    await expect(
      submit(handle, {
        kind: 'verified',
        phase: 'verification',
        round: 1,
        sha: sha2,
        evidence: { command: 'pnpm test', result: 'pass', exitCode: 0 },
      }),
    ).rejects.toThrow()
    await expect(
      submit(handle, {
        kind: 'verified',
        phase: 'verification',
        round: 1,
        sha: sha1,
        evidence: { command: 'pnpm test', result: 'failed', exitCode: 1 },
      }),
    ).rejects.toThrow()
    await submit(handle, {
      kind: 'verified',
      phase: 'verification',
      round: 1,
      sha: sha1,
      evidence: { command: 'pnpm test', result: 'pass', exitCode: 0 },
    })
    await submit(handle, { kind: 'pr-registered', phase: 'pr-registration', round: 1, number: 81, sha: sha1 })
    await submit(handle, {
      kind: 'reviewed',
      phase: 'review',
      round: 1,
      number: 81,
      sha: sha1,
      decision: { kind: 'waiting', detail: 'CI pending' },
    })
    expect((await handle.query(getDeliveryState)).phase).toBe('review')
    await submit(handle, {
      kind: 'reviewed',
      phase: 'review',
      round: 1,
      number: 81,
      sha: sha1,
      decision: { kind: 'changes-requested', detail: 'Fix review feedback' },
    })
    expect((await handle.query(getDeliveryState)).phase).toBe('implementation')
    await expect(
      submit(handle, { kind: 'implemented', phase: 'implementation', round: 1, sha: sha1 }),
    ).rejects.toThrow()
    await submit(handle, { kind: 'implemented', phase: 'implementation', round: 2, sha: sha2 })
    await submit(handle, {
      kind: 'verified',
      phase: 'verification',
      round: 2,
      sha: sha2,
      evidence: { command: 'pnpm check', result: 'pass', exitCode: 0 },
    })
    await submit(handle, { kind: 'pr-registered', phase: 'pr-registration', round: 2, number: 81, sha: sha2 })
    await submit(handle, {
      kind: 'reviewed',
      phase: 'review',
      round: 2,
      number: 81,
      sha: sha2,
      decision: { kind: 'approved' },
    })
    await expect(
      submit(handle, { kind: 'approved', phase: 'approval', round: 2, number: 81, sha: sha1 }),
    ).rejects.toThrow()
    await submit(handle, { kind: 'approved', phase: 'approval', round: 2, number: 81, sha: sha2 })
    await submit(handle, { kind: 'merged', phase: 'merge-confirmation', round: 2, number: 81, sha: sha2, mergeSha })
    await expect(
      submit(handle, {
        kind: 'final-checked',
        phase: 'final-check',
        round: 2,
        number: 81,
        sha: sha2,
        mergeSha,
        evidence: { command: 'gh pr view 81', result: 'failed verification', exitCode: 1 },
      }),
    ).rejects.toThrow()
    await submit(handle, {
      kind: 'final-checked',
      phase: 'final-check',
      round: 2,
      number: 81,
      sha: sha2,
      mergeSha,
      evidence: { command: 'gh pr view 81', result: 'merged commit verified', exitCode: 0 },
    })
    expect((await handle.query(getDeliveryState)).phase).toBe('complete')
    expect(await cli('status', String(issue.number))).toContain('"phase": "complete"')
    await expect(
      env.client.workflow.start(issueDelivery, {
        workflowId: id,
        workflowIdReusePolicy: 'REJECT_DUPLICATE',
        taskQueue,
        args: [issue],
      }),
    ).rejects.toThrow()
    expect((await handle.result()).cleanup).toBe(`removed for #81 at ${sha2}`)
    resumedWorker.shutdown()
    await resumedRun
  }, 60_000)
})
