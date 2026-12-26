import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseSync } from 'oxc-parser'
import { describe, expect, it } from 'vitest'

const root = fileURLToPath(new URL('../..', import.meta.url))
const skipped = new Set(['node_modules', '.cloudflare', '.git', 'dist'])

const sourceFiles = (dir: string): ReadonlyArray<string> =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return skipped.has(entry.name) ? [] : sourceFiles(path)
    return /\.(ts|tsx)$/.test(entry.name) ? [path] : []
  })

const commentsIn = (filename: string, source: string): ReadonlyArray<string> =>
  parseSync(filename, source).comments.map((comment) => comment.value.trim())

describe('source code has no comments', () => {
  it('detects comments but ignores comment-like strings', () => {
    expect(commentsIn('a.ts', '// x\nconst a = 1')).toEqual(['x'])
    expect(commentsIn('a.ts', '/* y */ const a = 1')).toEqual(['y'])
    expect(commentsIn('a.ts', "const a = '// not a comment'")).toEqual([])
  })

  it.each(sourceFiles(root).map((path) => relative(root, path)))('%s', (file) => {
    expect(commentsIn(file, readFileSync(join(root, file), 'utf8'))).toEqual([])
  })
})
