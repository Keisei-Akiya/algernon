import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const root = fileURLToPath(new URL('../..', import.meta.url))
const binary = join(root, 'node_modules/.bin/depcruise')
const config = join(root, '.dependency-cruiser.ts')

type Violation = { rule: { name: string } }
type Report = { summary: { violations: ReadonlyArray<Violation> } }

const isReport = (value: unknown): value is Report => {
  if (typeof value !== 'object' || value === null || !('summary' in value)) return false
  const summary = value.summary
  if (typeof summary !== 'object' || summary === null || !('violations' in summary)) return false
  const violations = summary.violations
  return (
    Array.isArray(violations) &&
    violations.every(
      (violation: unknown) =>
        typeof violation === 'object' &&
        violation !== null &&
        'rule' in violation &&
        typeof violation.rule === 'object' &&
        violation.rule !== null &&
        'name' in violation.rule &&
        typeof violation.rule.name === 'string',
    )
  )
}

const violationsOf = (files: Readonly<Record<string, string>>): ReadonlyArray<string> => {
  const dir = mkdtempSync(join(tmpdir(), 'algernon-boundaries-'))
  writeFileSync(join(dir, 'tsconfig.json'), JSON.stringify({ compilerOptions: { moduleResolution: 'Bundler' } }))
  for (const area of ['apps', 'modules', 'platform', 'tooling']) mkdirSync(join(dir, area), { recursive: true })
  for (const [path, source] of Object.entries(files)) {
    const target = join(dir, path)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, source)
  }
  const run = spawnSync(
    binary,
    ['--config', config, '--output-type', 'json', 'apps', 'modules', 'platform', 'tooling'],
    {
      cwd: dir,
      encoding: 'utf8',
    },
  )
  if (run.status !== 0 && !run.stdout) throw new Error(`dependency-cruiser failed: ${run.stderr}`)
  const parsed: unknown = JSON.parse(run.stdout)
  if (!isReport(parsed)) throw new Error(`dependency-cruiser returned an invalid report: ${run.stderr}`)
  return parsed.summary.violations.map((violation) => violation.rule.name)
}

describe('dependency boundaries', () => {
  it('allows app imports through a module entry', () => {
    expect(
      violationsOf({
        'apps/api/main.ts': "import '../modules/practice/server.js'\nexport {}",
        'modules/practice/server.ts': 'export {}',
      }),
    ).toEqual([])
  }, 15_000)

  it('rejects modules that import applications', () => {
    expect(
      violationsOf({
        'modules/practice/server.ts': "import '../../apps/api/main.js'\nexport {}",
        'apps/api/main.ts': 'export {}',
      }),
    ).toContain('modules-no-apps')
  }, 15_000)

  it('rejects one feature importing another feature', () => {
    expect(
      violationsOf({
        'modules/practice/features/get-question/server/handler.ts':
          "import '../../submit-answer/server/rules.js'\nexport {}",
        'modules/practice/features/submit-answer/server/rules.ts': 'export {}',
      }),
    ).toContain('feature-no-other-feature')
  }, 15_000)
})
