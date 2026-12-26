import { readdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const moduleRoot = join(root, 'modules')
const modules = readdirSync(moduleRoot, { withFileTypes: true }).filter((entry) => entry.isDirectory())
const containsLeanFile = (directory: string): boolean => {
  try {
    return readdirSync(directory, { withFileTypes: true }).some((entry) =>
      entry.isDirectory()
        ? containsLeanFile(join(directory, entry.name))
        : entry.isFile() && entry.name.endsWith('.lean'),
    )
  } catch {
    return false
  }
}
const proofDirs = modules
  .map((module) => join('modules', module.name, 'proofs'))
  .filter((directory) => containsLeanFile(join(root, directory)))

if (proofDirs.length === 0) {
  console.error('No Lean proof projects found under modules/*/proofs. Nothing was verified.')
  process.exitCode = 1
} else {
  const invalid = proofDirs.flatMap((directory) => {
    const names = readdirSync(join(root, directory)).map((entry) => entry)
    const problems = [
      ...(names.includes('lakefile.lean') || names.includes('lakefile.toml') ? [] : ['lakefile.lean or lakefile.toml']),
      ...(names.includes('lean-toolchain') ? [] : ['lean-toolchain']),
    ]
    return problems.map((problem) => `${directory}: missing ${problem}`)
  })
  if (invalid.length > 0) {
    console.error(invalid.join('\n'))
    process.exitCode = 1
  } else {
    for (const directory of proofDirs) {
      console.log(`lake build (${directory})`)
      const result = spawnSync('lake', ['build'], { cwd: join(root, directory), stdio: 'inherit' })
      if (result.error !== undefined) {
        console.error(`Could not run lake in ${directory}: ${result.error.message}`)
        process.exitCode = 1
        break
      }
      if (result.status !== 0) {
        process.exitCode = result.status ?? 1
        break
      }
    }
  }
}
