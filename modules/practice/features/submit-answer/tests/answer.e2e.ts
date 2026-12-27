import assert from 'node:assert/strict'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { DatabaseSync } from 'node:sqlite'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { test, expect } from 'playwright/test'

import { localDatabasePath, seedLocalDatabase } from '#tooling/practice-local-d1.ts'

const root = process.cwd()
const apiDirectory = resolve(root, 'apps/api')
const migrationDirectory = resolve(root, 'modules/practice/database/migrations')
const stateDirectory = await mkdtemp(resolve(process.env['TMPDIR'] ?? tmpdir(), 'algernon-practice-e2e-'))

const availablePort = async (): Promise<number> => {
  const server = createServer()
  await new Promise<void>((resolveListen, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolveListen)
  })
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  const port = address.port
  await new Promise<void>((resolveClose, reject) => server.close((error) => (error ? reject(error) : resolveClose())))
  return port
}

const startServer = async (
  mode: string,
  persistDirectory = stateDirectory,
): Promise<{ baseUrl: string; stop: () => Promise<void> }> => {
  const port = await availablePort()
  const server = spawn(
    process.execPath,
    [
      'node_modules/vite/bin/vite.js',
      '--host',
      '127.0.0.1',
      '--port',
      String(port),
      '--strictPort',
      '--bypass-lock',
      '--mode',
      mode,
    ],
    { cwd: apiDirectory, env: { ...process.env, ALGERNON_PERSIST_STATE: persistDirectory }, stdio: 'inherit' },
  )
  const baseUrl = `http://127.0.0.1:${port}`
  const waitForServer = async () => {
    const deadline = Date.now() + 60_000
    while (Date.now() < deadline) {
      if (server.exitCode !== null) throw new Error(`dev server exited with code ${server.exitCode}`)
      try {
        await fetch(baseUrl)
        return
      } catch {
        await new Promise((delay) => setTimeout(delay, 200))
      }
    }
    throw new Error(`Vite server did not become ready: ${baseUrl}`)
  }
  const stop = async () => {
    if (server.exitCode !== null) return
    server.kill('SIGTERM')
    await Promise.race([once(server, 'exit'), new Promise((delay) => setTimeout(delay, 5_000))])
    if (server.exitCode === null) {
      server.kill('SIGKILL')
      await once(server, 'exit')
    }
  }
  await waitForServer()
  return { baseUrl, stop }
}

let server: Awaited<ReturnType<typeof startServer>> | undefined

test.beforeAll(async () => {
  server = await startServer('development')
  await fetch(`${server.baseUrl}/api/questions/current`)
  await server.stop()
  await seedLocalDatabase(stateDirectory, migrationDirectory)
  server = await startServer('development')
})

test.afterAll(async () => {
  await server?.stop()
  await rm(stateDirectory, { recursive: true, force: true })
})

test('AC-1, AC-2, AC-3: show all choices, hide answer until submission, render both outcomes', async ({ page }) => {
  assert.ok(server)
  const questionResponse = await page.request.get(`${server.baseUrl}/api/questions/current`)
  expect(questionResponse.status()).toBe(200)
  const question = await questionResponse.json()
  expect(question).toEqual({
    id: 'q-harbor',
    prompt: '架空の港に停泊する船は？',
    choices: [
      { id: 'c-harbor-correct', label: '青い船' },
      { id: 'c-harbor-wrong', label: '赤い船' },
    ],
  })
  expect(JSON.stringify(question)).not.toContain('青い船です。')
  expect(JSON.stringify(question)).not.toContain('isCorrect')

  await page.goto(server.baseUrl)
  await expect(page.getByText('架空の港に停泊する船は？')).toBeVisible()
  await expect(page.getByLabel('青い船')).toBeVisible()
  await expect(page.getByLabel('赤い船')).toBeVisible()
  await page.getByLabel('青い船').check()
  await page.getByRole('button', { name: '回答する' }).click()
  await expect(page.getByRole('heading', { name: '正解' })).toBeVisible()
  await expect(page.getByText('青い船です。')).toBeVisible()

  await page.goto(server.baseUrl)
  await page.getByLabel('赤い船').check()
  await page.getByRole('button', { name: '回答する' }).click()
  await expect(page.getByRole('heading', { name: '不正解' })).toBeVisible()
  await expect(page.getByText('青い船です。')).toBeVisible()
})

test('AC-4, AC-5: reject another question choice and malformed request with problem+json', async ({ request }) => {
  assert.ok(server)
  const wrongQuestion = await request.post(`${server.baseUrl}/api/questions/q-harbor/answer`, {
    data: { choiceId: 'c-lighthouse-correct' },
  })
  expect(wrongQuestion.status()).toBe(422)
  expect(wrongQuestion.headers()['content-type']).toContain('application/problem+json')
  expect(await wrongQuestion.json()).toMatchObject({
    type: 'about:blank',
    status: 422,
    title: 'Unprocessable Content',
    detail: 'The choice does not belong to the requested question.',
  })

  const malformed = await request.post(`${server.baseUrl}/api/questions/q-harbor/answer`, {
    data: '{',
    headers: { 'content-type': 'application/json' },
  })
  expect(malformed.status()).toBe(400)
  expect(malformed.headers()['content-type']).toContain('application/problem+json')
  expect(await malformed.json()).toMatchObject({
    type: 'about:blank',
    status: 400,
    title: 'Bad Request',
    detail: 'choiceId must be a non-empty string.',
  })

  const missing = await request.get(`${server.baseUrl}/api/missing`)
  expect(missing.status()).toBe(404)
  expect(missing.headers()['content-type']).toContain('application/problem+json')
  expect(await missing.json()).toMatchObject({
    type: 'about:blank',
    status: 404,
    title: 'Not Found',
    detail: 'The requested API resource was not found.',
  })

  const apiRoot = await request.get(`${server.baseUrl}/api`)
  expect(apiRoot.status()).toBe(404)
  expect(apiRoot.headers()['content-type']).toContain('application/problem+json')

  const apiRootSlash = await request.get(`${server.baseUrl}/api/`)
  expect(apiRootSlash.status()).toBe(404)
  expect(apiRootSlash.headers()['content-type']).toContain('application/problem+json')

  const wrongMethod = await request.put(`${server.baseUrl}/api/questions/current`)
  expect(wrongMethod.status()).toBe(404)
  expect(wrongMethod.headers()['content-type']).toContain('application/problem+json')

  const outsideApi = await request.get(`${server.baseUrl}/apix`)
  expect(outsideApi.status()).toBe(404)
  expect(outsideApi.headers()['content-type']).toContain('text/plain')
  expect(await outsideApi.text()).toBe('404 Not Found')
})

test('AC-1, AC-2, AC-3: production mode shows Japanese errors without exposing database details', async ({
  request,
}) => {
  const productionStateDirectory = await mkdtemp(
    resolve(process.env['TMPDIR'] ?? tmpdir(), 'algernon-practice-production-e2e-'),
  )
  const production = await startServer('production', productionStateDirectory)
  try {
    const page = await request.get(production.baseUrl)
    expect(page.status()).toBe(200)
    const pageBody = await page.text()
    expect(pageBody).toContain('問題を表示できません')
    expect(pageBody).toMatch(/^<!doctype html>/)
    expect(pageBody).not.toContain('application/problem+json')
    expect(pageBody).not.toContain('Database unavailable')
    expect(pageBody).not.toContain('SQLITE_ERROR')
    expect(pageBody).not.toContain('no such table')

    const answerPage = await request.post(`${production.baseUrl}/answer`, {
      form: { questionId: 'q-harbor', choiceId: 'c-harbor-correct' },
    })
    expect(answerPage.status()).toBe(200)
    const answerBody = await answerPage.text()
    expect(answerBody).toContain('回答を確認できません')
    expect(answerBody).toMatch(/^<!doctype html>/)
    expect(answerBody).not.toContain('application/problem+json')
    expect(answerBody).not.toContain('Database unavailable')
    expect(answerBody).not.toContain('SQLITE_ERROR')
    expect(answerBody).not.toContain('no such table')

    const api = await request.get(`${production.baseUrl}/api/questions/current`)
    expect(api.status()).toBe(500)
    expect(api.headers()['content-type']).toContain('application/problem+json')
    expect(await api.json()).toEqual({
      type: 'about:blank',
      status: 500,
      title: 'Internal Server Error',
      detail: 'An unexpected error occurred.',
    })
  } finally {
    await production.stop()
    await rm(productionStateDirectory, { recursive: true, force: true })
  }
})

test('unexpected API errors return a sanitized problem and screen errors stay HTML', async ({ request }) => {
  assert.ok(server)
  const database = new DatabaseSync(await localDatabasePath(stateDirectory))
  try {
    database.exec('PRAGMA foreign_keys = OFF; DROP TABLE choices; DROP TABLE questions')
  } finally {
    database.close()
  }

  const api = await request.get(`${server.baseUrl}/api/questions/current`)
  expect(api.status()).toBe(500)
  expect(api.headers()['content-type']).toContain('application/problem+json')
  expect(await api.json()).toEqual({
    type: 'about:blank',
    status: 500,
    title: 'Internal Server Error',
    detail: 'An unexpected error occurred.',
  })

  const page = await request.get(server.baseUrl)
  expect(page.status()).toBe(200)
  const body = await page.text()
  expect(body).toMatch(/^<!doctype html>/)
  expect(body).toContain('問題を表示できません')
  expect(body).not.toContain('application/problem+json')
  expect(body).not.toContain('SQLITE_ERROR')
  expect(body).not.toContain('no such table')
})
