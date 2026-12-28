import assert from 'node:assert/strict'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { DatabaseSync } from 'node:sqlite'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { test, expect } from 'playwright/test'
import * as v from 'valibot'

import { localDatabasePath, seedLocalDatabase } from '#tooling/practice-local-d1.ts'

const root = process.cwd()
const apiDirectory = resolve(root, 'apps/api')
const migrationDirectory = resolve(root, 'modules/practice/database/migrations')
const stateDirectory = await mkdtemp(resolve(process.env['TMPDIR'] ?? tmpdir(), 'algernon-spa-e2e-'))
const screenshotDirectory = resolve(root, process.env['ALGERNON_SCREENSHOT_DIR'] ?? 'test-results/screenshots')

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

const startServer = async (): Promise<{ baseUrl: string; stop: () => Promise<void> }> => {
  const port = await availablePort()
  const child = spawn(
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
      'development',
    ],
    {
      cwd: apiDirectory,
      env: { ...process.env, ALGERNON_PERSIST_STATE: stateDirectory },
      stdio: 'inherit',
    },
  )
  const baseUrl = `http://127.0.0.1:${port}`
  const deadline = Date.now() + 60_000
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`dev server exited with code ${child.exitCode}`)
    try {
      const response = await fetch(baseUrl)
      if (response.ok) break
    } catch {
      await new Promise((delay) => setTimeout(delay, 200))
    }
  }
  const stop = async () => {
    if (child.exitCode !== null) return
    child.kill('SIGTERM')
    await Promise.race([once(child, 'exit'), new Promise((delay) => setTimeout(delay, 5_000))])
    if (child.exitCode === null) {
      child.kill('SIGKILL')
      await once(child, 'exit')
    }
  }
  return { baseUrl, stop }
}

let server: Awaited<ReturnType<typeof startServer>> | undefined

test.beforeAll(async () => {
  const bootstrap = await startServer()
  await fetch(`${bootstrap.baseUrl}/api/questions/current`)
  await bootstrap.stop()
  await seedLocalDatabase(stateDirectory, migrationDirectory)
  server = await startServer()
  await mkdir(screenshotDirectory, { recursive: true })
})

test.afterAll(async () => {
  await server?.stop()
  await rm(stateDirectory, { recursive: true, force: true })
})

test('list → concept map → real quiz → correct and incorrect results → next question', async ({ page, request }) => {
  assert.ok(server)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ colorScheme: 'light' })
  await page.addInitScript(() => {
    if (sessionStorage.getItem('theme-test-init') !== 'done') {
      localStorage.removeItem('algernon-theme')
      sessionStorage.setItem('theme-test-init', 'done')
    }
  })
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(server.baseUrl)
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'dark')
  await expect(page.getByRole('heading', { name: '学習対象' })).toBeVisible()
  await expect(page.getByText('AZ-900 Azure Fundamentals')).toBeVisible()
  await expect(page.getByText('準備中').first()).toBeVisible()
  await expect(page.getByText('分野を見る', { exact: true })).toBeVisible()
  await expect(page.getByRole('article')).toHaveCount(22)
  const filters = page.locator('.provider-filter')
  await expect(filters).toHaveCount(9)
  const filterBoxes = await filters.evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().y))
  expect(new Set(filterBoxes).size).toBe(3)
  await page.screenshot({ path: `${screenshotDirectory}/list-light.png`, fullPage: true })
  const menu = page.getByRole('button', { name: 'メニューを開く' })
  await menu.click()
  await expect(page.getByRole('navigation', { name: 'メインメニュー' })).toBeVisible()
  const drawer = page.getByRole('navigation', { name: 'メインメニュー' })
  await expect.poll(async () => (await drawer.boundingBox())?.x ?? -1).toBeGreaterThanOrEqual(0)
  await expect(page.getByRole('link', { name: '学習対象' })).toHaveAttribute('aria-current', 'page')
  await page.screenshot({ path: `${screenshotDirectory}/drawer.png` })
  await page.keyboard.press('Escape')
  await expect(menu).toBeFocused()
  await menu.click()
  await page.getByRole('link', { name: '設定' }).click()
  await expect(page).toHaveURL(/\/settings$/)
  await expect(page.getByRole('heading', { name: '設定' })).toBeVisible()
  const lightTheme = page.getByRole('radio', { name: 'Solarized Light' })
  const darkTheme = page.getByRole('radio', { name: 'Solarized Dark' })
  await expect(lightTheme).toBeChecked()
  await page.screenshot({ path: `${screenshotDirectory}/settings-light.png`, fullPage: true })
  await darkTheme.check()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.screenshot({ path: `${screenshotDirectory}/settings-dark.png`, fullPage: true })
  await page.reload()
  await expect(page.getByRole('radio', { name: 'Solarized Dark' })).toBeChecked()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.getByRole('radio', { name: 'Solarized Light' }).check()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.getByRole('button', { name: 'メニューを開く' }).click()
  await page.getByRole('link', { name: '学習対象' }).click()
  await page.getByRole('button', { name: 'Azure', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Azure', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('article')).toHaveCount(6)
  await expect(page.locator('.exam-row').getByText('GitHub', { exact: true })).toHaveCount(0)
  await page.screenshot({ path: `${screenshotDirectory}/list-filtered.png`, fullPage: true })
  await page.getByLabel('資格名・コードで検索').fill('AZ-900')
  await expect(page.getByRole('article')).toHaveCount(1)
  await expect(page.getByText('AZ-900 Azure Fundamentals')).toBeVisible()
  await page.getByLabel('資格名・コードで検索').fill('not-a-real-exam')
  await expect(page.getByText('一致する資格がありません。条件を変えてください。')).toBeVisible()
  await page.getByLabel('資格名・コードで検索').fill('')
  await page.getByRole('button', { name: 'すべて', exact: true }).click()

  await page.getByRole('button', { name: '分野から探す' }).click()
  await expect(page.getByRole('heading', { name: '学習分野', level: 1 })).toBeVisible()
  await expect(page.getByRole('treeitem', { name: '基礎' })).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('treeitem', { name: '基礎' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('treeitem', { name: '基礎' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('heading', { name: '基礎の資格' })).toBeVisible()
  await expect(page.getByText('AZ-900', { exact: true })).toBeVisible()
  await expect(page.getByText('Cloud Practitioner', { exact: true })).toBeVisible()
  await expect(page.getByText('基本情報技術者', { exact: true })).toBeVisible()
  await expect(page.getByText('AZ-104', { exact: true })).toHaveCount(0)
  await expect(page.getByText('問題は架空の内容で、資格や分野では絞り込まれません。')).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  const rootButtons = page.locator('.root-field-selector button')
  await expect(rootButtons).toHaveText(['情報技術', 'ビジネス'])
  const fieldPositions = await page
    .locator('.field-tree > li > ul > li')
    .evaluateAll((items) =>
      items.map((item) => ({ x: item.getBoundingClientRect().x, y: item.getBoundingClientRect().y })),
    )
  expect(fieldPositions).toHaveLength(5)
  expect(fieldPositions[0]?.y).toBe(fieldPositions[1]?.y)
  expect(fieldPositions[2]?.y).toBe(fieldPositions[3]?.y)
  expect(new Set(fieldPositions.map(({ x }) => x)).size).toBe(2)
  const branchGeometry = await page.locator('.field-tree > li > ul > li').evaluateAll((items) =>
    items.map((item) => {
      const list = item.parentElement!
      const listRect = list.getBoundingClientRect()
      const itemRect = item.getBoundingClientRect()
      const boxRect = item.querySelector(':scope > .field-item')!.getBoundingClientRect()
      const branch = getComputedStyle(item, '::before')
      const branchTop = itemRect.y + Number.parseFloat(branch.top)
      const branchWidth = Number.parseFloat(branch.width)
      const branchStart = item.matches(':nth-child(odd)')
        ? itemRect.right - Number.parseFloat(branch.right) - branchWidth
        : itemRect.left + Number.parseFloat(branch.left)
      const branchEnd = branchStart + branchWidth
      const trunkX = listRect.x + listRect.width / 2
      const touchesTrunk = item.matches(':nth-child(odd)')
        ? Math.abs(branchEnd - trunkX) <= 1
        : Math.abs(branchStart - trunkX) <= 1
      const touchesBox = item.matches(':nth-child(odd)')
        ? Math.abs(branchStart - boxRect.right) <= 1
        : Math.abs(branchEnd - boxRect.left) <= 1
      const centeredOnBox = Math.abs(branchTop - (boxRect.y + boxRect.height / 2)) <= 1
      return { touchesTrunk, touchesBox, centeredOnBox }
    }),
  )
  expect(branchGeometry).toHaveLength(5)
  expect(
    branchGeometry.every(({ touchesTrunk, touchesBox, centeredOnBox }) => touchesTrunk && touchesBox && centeredOnBox),
    JSON.stringify(branchGeometry),
  ).toBe(true)
  await expect
    .poll(() =>
      page.locator('.field-item').evaluateAll((items) =>
        items.every((item) => {
          const range = document.createRange()
          range.selectNodeContents(item)
          return range.getClientRects().length === 1
        }),
      ),
    )
    .toBe(true)
  await expect.poll(() => page.locator('.field-item[aria-pressed="true"]').evaluate((item) => item.tabIndex)).toBe(0)
  await page.screenshot({ path: `${screenshotDirectory}/tree.png`, fullPage: true })
  await rootButtons.nth(1).click()
  await expect(page.getByRole('treeitem', { name: 'マネジメント' })).toBeVisible()
  await expect(page.locator('.field-tree > li > ul > li > .field-item')).toHaveText(['マネジメント', '会計', '金融'])
  const businessPositions = await page
    .locator('.field-tree > li > ul > li')
    .evaluateAll((items) =>
      items.map((item) => ({ x: item.getBoundingClientRect().x, y: item.getBoundingClientRect().y })),
    )
  expect(businessPositions).toHaveLength(3)
  expect(new Set(businessPositions.map(({ y }) => y)).size).toBe(2)
  expect(new Set(businessPositions.map(({ x }) => x)).size).toBe(2)
  const businessGeometry = await page.locator('.field-tree > li > ul > li').evaluateAll((items) =>
    items.map((item) => {
      const list = item.parentElement!
      const listRect = list.getBoundingClientRect()
      const itemRect = item.getBoundingClientRect()
      const boxRect = item.querySelector(':scope > .field-item')!.getBoundingClientRect()
      const branch = getComputedStyle(item, '::before')
      const branchTop = itemRect.y + Number.parseFloat(branch.top)
      const branchWidth = Number.parseFloat(branch.width)
      const branchStart = item.matches(':nth-child(odd)')
        ? itemRect.right - Number.parseFloat(branch.right) - branchWidth
        : itemRect.left + Number.parseFloat(branch.left)
      const branchEnd = branchStart + branchWidth
      const trunkX = listRect.x + listRect.width / 2
      const touchesTrunk = item.matches(':nth-child(odd)')
        ? Math.abs(branchEnd - trunkX) <= 1
        : Math.abs(branchStart - trunkX) <= 1
      const touchesBox = item.matches(':nth-child(odd)')
        ? Math.abs(branchStart - boxRect.right) <= 1
        : Math.abs(branchEnd - boxRect.left) <= 1
      const centeredOnBox = Math.abs(branchTop - (boxRect.y + boxRect.height / 2)) <= 1
      return { touchesTrunk, touchesBox, centeredOnBox }
    }),
  )
  expect(businessGeometry).toHaveLength(3)
  expect(
    businessGeometry.every(
      ({ touchesTrunk, touchesBox, centeredOnBox }) => touchesTrunk && touchesBox && centeredOnBox,
    ),
    JSON.stringify(businessGeometry),
  ).toBe(true)
  await page.screenshot({ path: `${screenshotDirectory}/tree-business.png`, fullPage: true })
  await page.locator('html').evaluate((element) => element.setAttribute('data-theme', 'dark'))
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.screenshot({ path: `${screenshotDirectory}/tree-dark.png`, fullPage: true })
  await page.locator('html').evaluate((element) => element.removeAttribute('data-theme'))
  await rootButtons.nth(0).click()
  await expect(page.getByRole('treeitem', { name: 'アクセス管理' })).toBeVisible()
  await page.getByRole('treeitem', { name: 'アクセス管理' }).click()
  await expect(page.getByRole('treeitem', { name: 'アクセス管理' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('heading', { name: 'アクセス管理の資格' })).toBeVisible()
  await expect(page.getByRole('list').filter({ has: page.getByText('AZ-104', { exact: true }) })).toHaveCount(1)
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.getByRole('button', { name: '全体から解く' }).click()
  await expect(page.getByRole('heading', { name: '架空の港に停泊する船は？' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: '架空の港に停泊する船は？' })).toBeVisible()
  const resultDeepLink = await page.context().newPage()
  await resultDeepLink.goto(`${server.baseUrl}/result`)
  await expect(resultDeepLink).toHaveURL(/\/quiz$/)
  await expect(resultDeepLink.getByRole('heading', { name: '架空の港に停泊する船は？' })).toBeVisible()
  await resultDeepLink.close()
  const submit = page.getByRole('button', { name: '回答する' })
  await expect(submit).toBeDisabled()
  await page.getByRole('radio', { name: '青い船' }).check()
  await page.getByLabel('そう選んだ理由（必須）').fill('   ')
  await expect(submit).toBeDisabled()
  await page.getByLabel('そう選んだ理由（必須）').fill('港の案内に青い船と書いてありました。')
  await expect(submit).toBeEnabled()
  await page.screenshot({ path: `${screenshotDirectory}/03-quiz-light.png`, fullPage: true })
  await submit.click()
  await expect(page.getByRole('heading', { name: '正解' })).toBeVisible()
  await expect(page.getByText('AI採点は準備中（#36）')).toBeVisible()
  await expect(page.getByText('港の案内に青い船と書いてありました。')).toBeVisible()
  await page.screenshot({ path: `${screenshotDirectory}/04-result-correct-light.png`, fullPage: true })

  await page.getByRole('button', { name: '次の問題へ' }).click()
  await expect(page.getByRole('heading', { name: '架空の灯台が点滅する回数は？' })).toBeVisible()
  await page.getByRole('radio', { name: '5回' }).check()
  await page.getByLabel('そう選んだ理由（必須）').fill('点滅は五回だと思います。')
  await page.getByRole('button', { name: '回答する' }).click()
  await expect(page.getByRole('heading', { name: '不正解' })).toBeVisible()
  await expect(page.getByText('3回', { exact: true })).toBeVisible()
  await page.screenshot({ path: `${screenshotDirectory}/05-result-incorrect-light.png`, fullPage: true })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.screenshot({ path: `${screenshotDirectory}/06-result-incorrect-dark.png`, fullPage: true })
  await page.emulateMedia({ colorScheme: 'light' })
  await page.getByRole('button', { name: 'メニューを開く' }).click()
  await page.getByRole('link', { name: '学習対象' }).click()
  await expect(page.getByRole('button', { name: '前回の続きから' })).toBeVisible()
  await page.screenshot({ path: `${screenshotDirectory}/07-list-resume-light.png`, fullPage: true })
  await page.getByRole('button', { name: '前回の続きから' }).click()
  await expect(page.getByRole('heading', { name: '架空の港に停泊する船は？' })).toBeVisible()

  const questionResponse = await request.get(`${server.baseUrl}/api/questions/current`)
  expect(questionResponse.status()).toBe(200)
  const questionBody = await questionResponse.json()
  expect(questionBody).not.toHaveProperty('correctChoiceId')
  expect(JSON.stringify(questionBody)).not.toContain('isCorrect')
  const afterQuestion = await request.get(`${server.baseUrl}/api/questions/current?after=q-harbor`)
  expect(await afterQuestion.json()).toMatchObject({ id: 'q-lighthouse' })
  const wrongQuestionChoice = await request.post(`${server.baseUrl}/api/questions/q-harbor/answer`, {
    data: { choiceId: 'c-lighthouse-correct' },
  })
  expect(wrongQuestionChoice.status()).toBe(422)
  expect(wrongQuestionChoice.headers()['content-type']).toContain('application/problem+json')
  const answerResponse = await request.post(`${server.baseUrl}/api/questions/q-harbor/answer`, {
    data: { choiceId: 'c-harbor-wrong' },
  })
  expect(answerResponse.status()).toBe(200)
  expect(answerResponse.headers()['content-type']).toContain('application/json')
  expect(await answerResponse.json()).toEqual({
    correct: false,
    explanation: '青い船です。',
    correctChoiceId: 'c-harbor-correct',
  })
  const malformed = await request.post(`${server.baseUrl}/api/questions/q-harbor/answer`, {
    data: '{',
    headers: { 'content-type': 'application/json' },
  })
  expect(malformed.status()).toBe(400)
  expect(malformed.headers()['content-type']).toContain('application/problem+json')
  const missing = await request.get(`${server.baseUrl}/api/missing`)
  expect(missing.status()).toBe(404)
  expect(missing.headers()['content-type']).toContain('application/problem+json')
  const database = new DatabaseSync(await localDatabasePath(stateDirectory))
  try {
    database.exec('PRAGMA foreign_keys = OFF; DROP TABLE choices; DROP TABLE questions')
  } finally {
    database.close()
  }
  const unexpected = await request.get(`${server.baseUrl}/api/questions/current`)
  expect(unexpected.status()).toBe(500)
  expect(await unexpected.json()).toEqual({
    type: 'about:blank',
    title: 'Internal Server Error',
    status: 500,
    detail: 'An unexpected error occurred.',
  })
  expect(errors).toEqual([])
})

test('adds and edits exams, persists acquisition, and validates atomic catalog writes', async ({ page, request }) => {
  assert.ok(server)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto(server.baseUrl, { timeout: 60_000 })
  await expect(page.getByRole('heading', { name: '学習対象' })).toBeVisible()
  await page.screenshot({ path: `${screenshotDirectory}/exam-list.png`, fullPage: true })
  await page.getByRole('button', { name: '資格を追加' }).click()
  await expect(page.getByRole('heading', { name: '資格を追加' })).toBeVisible()
  await expect(page.getByLabel('資格名')).toBeVisible()
  await page.getByLabel('資格名').fill('架空クラウド運用資格')
  await page.getByLabel('提供元').selectOption('azure')
  await page.getByLabel('コード（任意）').fill('FICT-007')
  await page.getByLabel('基礎').check()
  await page.screenshot({ path: `${screenshotDirectory}/exam-edit.png`, fullPage: true })
  await page.getByRole('button', { name: '保存', exact: true }).click()
  await expect(page.getByRole('button', { name: '架空クラウド運用資格を編集' })).toBeVisible()
  await page.getByRole('button', { name: '架空クラウド運用資格を編集' }).click()
  await expect(page.getByRole('heading', { name: '資格を編集' })).toBeVisible()
  await page.getByLabel('資格名').fill('架空クラウド運用資格 更新版')
  await page.getByLabel('取得済み').check()
  await page.getByRole('button', { name: '保存', exact: true }).click()
  await expect(page.getByText('取得済み', { exact: true })).toBeVisible()
  await expect(page.locator('.exam-list')).toBeVisible()
  await page.screenshot({ path: `${screenshotDirectory}/exam-acquired.png`, fullPage: true })
  await page.reload()
  await expect(page.getByRole('button', { name: '架空クラウド運用資格 更新版を編集' })).toBeVisible()
  await expect(page.getByText('取得済み', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '分野から探す' }).click()
  await expect(page.getByText('FICT-007')).toBeVisible()

  const payload = {
    providerId: 'azure',
    name: '架空原子性確認資格',
    code: 'FICT-008',
    fields: ['基礎'],
    acquired: false,
  }
  const jsonHeaders = { 'content-type': 'application/json' }
  const unsupported = await request.post(`${server.baseUrl}/api/exams`, {
    data: payload,
    headers: { 'content-type': 'text/plain' },
  })
  expect(unsupported.status()).toBe(415)
  expect(unsupported.headers()['content-type']).toContain('application/problem+json')
  const malformed = await request.post(`${server.baseUrl}/api/exams`, { data: '{', headers: jsonHeaders })
  expect(malformed.status()).toBe(400)
  const invalidProvider = await request.post(`${server.baseUrl}/api/exams`, {
    data: { ...payload, providerId: 'missing' },
    headers: jsonHeaders,
  })
  expect(invalidProvider.status()).toBe(422)
  const invalidField = await request.post(`${server.baseUrl}/api/exams`, {
    data: { ...payload, fields: ['missing'] },
    headers: jsonHeaders,
  })
  expect(invalidField.status()).toBe(422)
  const missingExam = await request.put(`${server.baseUrl}/api/exams/missing`, { data: payload, headers: jsonHeaders })
  expect(missingExam.status()).toBe(404)
  const catalogSchema = v.object({
    fields: v.array(v.object({ id: v.string() })),
    exams: v.array(
      v.object({
        id: v.string(),
        providerId: v.string(),
        code: v.nullable(v.string()),
        name: v.string(),
        isSample: v.boolean(),
        acquired: v.boolean(),
        fields: v.array(v.string()),
      }),
    ),
  })
  const catalogResponse = await request.get(`${server.baseUrl}/api/catalog`)
  const catalog = v.parse(catalogSchema, await catalogResponse.json())
  const firstField = catalog.fields[0]
  assert.ok(firstField)
  const failedCreate = await request.post(`${server.baseUrl}/api/exams`, {
    data: { ...payload, fields: [firstField.id, firstField.id] },
    headers: jsonHeaders,
  })
  expect(failedCreate.status()).toBe(500)
  const afterFailedCreate = v.parse(catalogSchema, await (await request.get(`${server.baseUrl}/api/catalog`)).json())
  expect(afterFailedCreate.exams.some(({ name }) => name === payload.name)).toBe(false)
  const validCreate = await request.post(`${server.baseUrl}/api/exams`, {
    data: { ...payload, fields: [firstField.id] },
    headers: jsonHeaders,
  })
  expect(validCreate.status()).toBe(201)
  const { id } = v.parse(v.object({ id: v.string() }), await validCreate.json())
  const failedUpdate = await request.put(`${server.baseUrl}/api/exams/${id}`, {
    data: { ...payload, fields: [firstField.id, firstField.id], name: '更新失敗時に残る名前' },
    headers: jsonHeaders,
  })
  expect(failedUpdate.status()).toBe(500)
  const afterFailedUpdate = v.parse(catalogSchema, await (await request.get(`${server.baseUrl}/api/catalog`)).json())
  expect(afterFailedUpdate.exams.find(({ id: examId }) => examId === id)).toEqual({
    id,
    providerId: 'azure',
    code: 'FICT-008',
    name: '架空原子性確認資格',
    isSample: false,
    acquired: false,
    fields: [firstField.id],
  })
})
