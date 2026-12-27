import { readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { array, assert as assertProperty, constantFrom, property } from 'fast-check'
import { describe, expect, it } from 'vitest'
import {
  isAllowedTestPath,
  isFeatureE2ePath,
  isModuleProofPath,
  isTestPath,
  misplacedTests,
  normalizeRepositoryPath,
} from '@tooling/test-placement.ts'

const root = fileURLToPath(new URL('../..', import.meta.url))
const filesUnder = (dir: string): ReadonlyArray<string> =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory() && entry.name === '.lake') return []
    const path = join(dir, entry.name)
    return entry.isDirectory() ? filesUnder(path) : [path]
  })

const sourceFiles = ['apps', 'modules', 'platform', 'tooling']
  .flatMap((dir) => filesUnder(join(root, dir)))
  .map((path) => relative(root, path))

const leanFiles = filesUnder(join(root, 'modules'))
  .map((path) => relative(root, path))
  .filter(isModuleProofPath)
const proofDirs = [...new Set(leanFiles.map((path) => path.slice(0, path.indexOf('/proofs/') + '/proofs'.length)))]

const hasLakefile = (directory: string): boolean =>
  ['lakefile.lean', 'lakefile.toml'].some((name) => {
    try {
      return readdirSync(join(root, directory)).includes(name)
    } catch {
      return false
    }
  })

const hasLeanToolchain = (directory: string): boolean => {
  try {
    return readdirSync(join(root, directory)).includes('lean-toolchain')
  } catch {
    return false
  }
}

describe('test placement', () => {
  it('normalizes generated path separators without changing placement', () => {
    assertProperty(
      property(
        array(constantFrom('a', 'z', '0', '9', '_', '-'), { minLength: 1 }).map((parts) => parts.join('')),
        (name) => {
          const path = `modules\\practice\\features\\${name}\\tests\\example.test.ts`
          expect(normalizeRepositoryPath(path).replaceAll('\\', '/')).toBe(normalizeRepositoryPath(path))
          expect(isAllowedTestPath(path)).toBe(true)
          expect(isTestPath(path)).toBe(true)
        },
      ),
    )
  })

  it('accepts supported test locations and rejects application tests', () => {
    expect(isAllowedTestPath('modules/practice/features/get-question/tests/query.test.ts')).toBe(true)
    expect(isAllowedTestPath('platform/database/tests/schema.test.ts')).toBe(true)
    expect(isAllowedTestPath('tooling/tests/test-placement.test.ts')).toBe(true)
    expect(isAllowedTestPath('apps/web/src/tests/app.test.ts')).toBe(false)
    expect(misplacedTests(['apps/web/src/tests/app.test.ts'])).toEqual(['apps/web/src/tests/app.test.ts'])
  })

  it('keeps repository test files inside approved test directories', () => {
    expect(misplacedTests(sourceFiles)).toEqual([])
    expect(sourceFiles.filter((path) => path.endsWith('.e2e.ts')).every(isFeatureE2ePath)).toBe(true)
    expect(sourceFiles.filter((path) => path.endsWith('.lean')).every(isModuleProofPath)).toBe(true)
  })

  it('classifies only feature-local e2e files and module Lean proofs', () => {
    expect(isFeatureE2ePath('modules/practice/features/answer/tests/answer.e2e.ts')).toBe(true)
    expect(isFeatureE2ePath('modules/practice/tests/answer.e2e.ts')).toBe(false)
    expect(isModuleProofPath('modules/practice/proofs/Answer.lean')).toBe(true)
    expect(isModuleProofPath('platform/practice/proofs/Answer.lean')).toBe(false)
  })

  it('requires every Lean proof directory to be a pinned Lake project', () => {
    const invalid = proofDirs.filter((directory) => !hasLakefile(directory) || !hasLeanToolchain(directory))
    expect(invalid).toEqual([])
  })
})
