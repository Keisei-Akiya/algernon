import { posix } from 'node:path'

const testFile = /(?:^|\/)tests(?:\/)|\.(?:test|spec)\.[cm]?[jt]sx?$/u

export const normalizeRepositoryPath = (path: string): string =>
  posix.normalize(path.replaceAll('\\', '/')).replace(/^\.\//u, '')

export const isTestPath = (path: string): boolean => testFile.test(normalizeRepositoryPath(path))

export const isAllowedTestPath = (path: string): boolean => {
  const normalized = normalizeRepositoryPath(path)
  return (
    /^modules\/[^/]+\/features\/[^/]+\/tests\//u.test(normalized) ||
    /^platform\/[^/]+\/tests\//u.test(normalized) ||
    normalized.startsWith('tooling/tests/')
  )
}

export const misplacedTests = (paths: ReadonlyArray<string>): ReadonlyArray<string> =>
  paths.map(normalizeRepositoryPath).filter((path) => isTestPath(path) && !isAllowedTestPath(path))

export const isFeatureE2ePath = (path: string): boolean =>
  /^modules\/[^/]+\/features\/[^/]+\/tests\/[^/]+\.e2e\.ts$/u.test(normalizeRepositoryPath(path))

export const isModuleProofPath = (path: string): boolean =>
  /^modules\/[^/]+\/proofs\/.*\.lean$/u.test(normalizeRepositoryPath(path))
