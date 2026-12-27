import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'

const root = fileURLToPath(new URL('../..', import.meta.url))
const javascriptExtension = /\.(?:js|jsx|mjs|cjs)$/iu

it('keeps repository source free of JavaScript files', () => {
  const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
    cwd: root,
    encoding: 'utf8',
  })
  const javascript = files.split('\0').filter((file) => javascriptExtension.test(file))
  expect(javascript, 'Use TypeScript instead of JavaScript for repository code').toEqual([])
})
