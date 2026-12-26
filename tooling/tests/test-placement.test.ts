import { readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const root = fileURLToPath(new URL('../..', import.meta.url))
const filesUnder = (dir: string): ReadonlyArray<string> =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    return entry.isDirectory() ? filesUnder(path) : [path]
  })

const allowedTestPath = (path: string): boolean =>
  /^modules\/[^/]+\/features\/[^/]+\/tests\//u.test(path) ||
  /^platform\/[^/]+\/tests\//u.test(path) ||
  path.startsWith('tooling/tests/')

const testPath = /(?:^|[/\\])tests(?:[/\\])|\.(?:test|spec)\.[cm]?[jt]sx?$/u

describe('test placement', () => {
  it('allows supported locations and rejects application tests', () => {
    expect(allowedTestPath('modules/practice/features/get-question/tests/query.test.ts')).toBe(true)
    expect(allowedTestPath('platform/database/tests/schema.test.ts')).toBe(true)
    expect(allowedTestPath('tooling/tests/test-placement.test.ts')).toBe(true)
    expect(allowedTestPath('apps/web/src/tests/app.test.ts')).toBe(false)
  })

  it('keeps every test in a feature, platform, or tooling tests directory', () => {
    const tests = ['apps', 'modules', 'platform', 'tooling']
      .flatMap((dir) => filesUnder(join(root, dir)))
      .map((path) => relative(root, path))
      .filter((path) => testPath.test(path) && !allowedTestPath(path))
    expect(tests).toEqual([])
  })
})
