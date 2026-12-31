import assert from 'node:assert/strict'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { DatabaseSync } from 'node:sqlite'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { test, expect, type Page } from 'playwright/test'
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

const captureDiagnostics = (page: Page, diagnostics: string[]) => {
  page.on('pageerror', (error) => diagnostics.push(`pageerror: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'warning' || message.type() === 'error') {
      const { url, lineNumber, columnNumber } = message.location()
      diagnostics.push(`${message.type()}: ${message.text()} (${url}:${lineNumber}:${columnNumber})`)
    }
  })
}

let server: Awaited<ReturnType<typeof startServer>> | undefined

test.beforeAll(async () => {
  test.setTimeout(120_000)
  const bootstrap = await startServer()
  await fetch(`${bootstrap.baseUrl}/api/questions/current`)
  await bootstrap.stop()
  await seedLocalDatabase(stateDirectory, migrationDirectory)
  const database = new DatabaseSync(await localDatabasePath(stateDirectory))
  try {
    const cleared = database
      .prepare(
        "SELECT COUNT(*) AS count FROM curriculum_associations WHERE association_type <> 'isChildOf' AND notes = '' AND interpretation = ''",
      )
      .get()
    const syllabusTerms = database
      .prepare("SELECT COUNT(*) AS count FROM curriculum_associations WHERE notes LIKE 'シラバスの語:%'")
      .get()
    assert.equal(cleared?.['count'], 28)
    assert.equal(syllabusTerms?.['count'], 14)
  } finally {
    database.close()
  }
  server = await startServer()
  await mkdir(screenshotDirectory, { recursive: true })
})

test.afterAll(async () => {
  await server?.stop()
  await rm(stateDirectory, { recursive: true, force: true })
})

test('field tree → exam actions → quiz → results → resume', async ({ page, request }) => {
  assert.ok(server)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ colorScheme: 'light' })
  await page.addInitScript(() => {
    if (sessionStorage.getItem('theme-test-init') !== 'done') {
      localStorage.removeItem('algernon-theme')
      sessionStorage.setItem('theme-test-init', 'done')
    }
  })
  const diagnostics: string[] = []
  captureDiagnostics(page, diagnostics)
  await page.goto(server.baseUrl)
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'dark')
  await expect(page.getByRole('heading', { name: '学習分野' })).toBeVisible()
  await expect(page.getByRole('treeitem', { name: '基礎' })).toBeVisible()
  await expect(page.getByRole('heading', { name: '基礎の資格' })).toBeVisible()
  await expect(page.getByText('AZ-900', { exact: true })).toBeVisible()
  await page.screenshot({ path: `${screenshotDirectory}/home.png`, fullPage: true })
  const mapDeepLink = await page.context().newPage()
  captureDiagnostics(mapDeepLink, diagnostics)
  await mapDeepLink.goto(`${server.baseUrl}/map`)
  await expect(mapDeepLink).toHaveURL(/\/$/)
  await expect(mapDeepLink.getByRole('heading', { name: '学習分野' })).toBeVisible()
  await mapDeepLink.close()
  const menu = page.getByRole('button', { name: 'メニューを開く' })
  await menu.click()
  await expect(page.getByRole('navigation', { name: 'メインメニュー' })).toBeVisible()
  const drawer = page.getByRole('navigation', { name: 'メインメニュー' })
  await expect.poll(async () => (await drawer.boundingBox())?.x ?? -1).toBeGreaterThanOrEqual(0)
  await expect(page.getByRole('link', { name: '分野' })).toHaveAttribute('aria-current', 'page')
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
  await page.getByRole('link', { name: '分野' }).click()
  await expect(page.getByRole('heading', { name: '学習分野' })).toBeVisible()

  await expect(page.getByRole('heading', { name: '学習分野', level: 1 })).toBeVisible()
  await expect(page.getByRole('treeitem', { name: '基礎' })).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('treeitem', { name: '基礎' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('treeitem', { name: '基礎' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('heading', { name: '基礎の資格' })).toBeVisible()
  await expect(page.getByText('AZ-900', { exact: true })).toBeVisible()
  await expect(page.getByText('Cloud Practitioner', { exact: true })).toBeVisible()
  await expect(page.getByText('基本情報技術者', { exact: true })).toBeVisible()
  await expect(page.getByText('AZ-104', { exact: true })).toHaveCount(0)
  await page.setViewportSize({ width: 390, height: 844 })
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await expect(page.locator('.field-root-label')).toHaveText('分野')
  await expect(page.locator('.field-tree > .field-tree-root > ul > li > .field-item')).toHaveText([
    '情報技術',
    'ビジネス',
  ])
  await page.setViewportSize({ width: 390, height: 844 })
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await expect
    .poll(() => page.locator('.field-tree-wrap').evaluate((element) => element.scrollWidth > element.clientWidth))
    .toBe(true)
  const treeGeometry = await page.locator('.field-tree li:has(> ul)').evaluateAll((parents) =>
    parents.map((parent) => {
      const parentBox = parent
        .querySelector(':scope > .field-item, :scope > .field-root-label')!
        .getBoundingClientRect()
      const group = parent.querySelector(':scope > ul')!
      const children = [...group.children]
      const boxes = children.map((child) => child.querySelector(':scope > .field-item')!.getBoundingClientRect())
      const center = (boxes[0]!.left + boxes.at(-1)!.right) / 2
      const groupRect = group.getBoundingClientRect()
      const groupStyle = getComputedStyle(group, '::before')
      const stemX = groupRect.left + Number.parseFloat(groupStyle.left)
      const stemTop = groupRect.top + Number.parseFloat(groupStyle.top)
      const stemBottom = stemTop + Number.parseFloat(groupStyle.height)
      const barY = children[0]!.getBoundingClientRect().top
      return {
        centered: Math.abs((parentBox.left + parentBox.right) / 2 - center) <= 1,
        sameSiblingY: new Set(boxes.map(({ y }) => y)).size === 1,
        stemTouchesParent:
          Math.abs(stemX - (parentBox.left + parentBox.right) / 2) <= 1 && Math.abs(stemTop - parentBox.bottom) <= 1,
        stemTouchesBar: Math.abs(stemBottom - barY) <= 1,
      }
    }),
  )
  expect(treeGeometry.length).toBeGreaterThan(0)
  expect(
    treeGeometry.every(
      ({ centered, sameSiblingY, stemTouchesParent, stemTouchesBar }) =>
        centered && sameSiblingY && stemTouchesParent && stemTouchesBar,
    ),
    JSON.stringify(treeGeometry),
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
  await page.getByRole('treeitem', { name: 'アクセス管理' }).click()
  await expect(page.getByRole('treeitem', { name: 'アクセス管理' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('heading', { name: 'アクセス管理の資格' })).toBeVisible()
  await expect(page.getByRole('list').filter({ has: page.getByText('AZ-104', { exact: true }) })).toHaveCount(1)
  await page.locator('html').evaluate((element) => element.setAttribute('data-theme', 'dark'))
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.screenshot({ path: `${screenshotDirectory}/tree-dark.png`, fullPage: true })
  await page.locator('html').evaluate((element) => element.removeAttribute('data-theme'))
  await page.getByRole('treeitem', { name: '基礎' }).click()
  await page.getByRole('button', { name: 'Cloud Practitioner' }).click()
  await expect(page).toHaveURL(/\/exams\/[^/]+$/)
  await expect(page.getByRole('heading', { name: 'Cloud Practitioner' })).toBeVisible()
  await expect(page.getByRole('img', { name: 'カリキュラム未登録' })).toBeVisible()
  await expect(page.getByRole('button', { name: '問題を解く' })).toBeVisible()
  const catalogResponse = await request.get(`${server.baseUrl}/api/catalog`)
  const catalog = await catalogResponse.json()
  expect(catalog.exams.find((exam: { name: string }) => exam.name === 'Cloud Practitioner')).toMatchObject({
    isSample: false,
  })
  await page.getByRole('button', { name: '問題を解く' }).click()
  await expect(page.getByRole('heading', { name: '架空の港に停泊する船は？' })).toBeVisible()
  await page.getByRole('button', { name: 'メニューを開く' }).click()
  await page.getByRole('link', { name: '分野' }).click()
  await page.getByRole('treeitem', { name: '基礎' }).click()
  await page.getByRole('button', { name: 'AZ-900' }).click()
  await expect(page).toHaveURL(/\/exams\/[^/]+$/)
  await expect(page.getByRole('heading', { name: 'Azure Fundamentals' })).toBeVisible()
  await expect(page.getByRole('button', { name: '編集する' })).toBeVisible()
  await page.screenshot({ path: `${screenshotDirectory}/exam-expanded.png`, fullPage: true })
  await page.getByRole('button', { name: '問題を解く' }).click()
  await expect(page.getByRole('heading', { name: '架空の港に停泊する船は？' })).toBeVisible()
  await expect(page.getByText('問題 1', { exact: true })).toHaveCount(0)
  await expect(page.getByPlaceholder('考えたことを書いてみましょう')).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('heading', { name: '架空の港に停泊する船は？' })).toBeVisible()
  const resultDeepLink = await page.context().newPage()
  captureDiagnostics(resultDeepLink, diagnostics)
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
  await expect(page.getByText('あなたの理由', { exact: true })).toBeVisible()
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
  await page.getByRole('link', { name: '分野' }).click()
  await expect(page.getByRole('button', { name: '前回の続きから' })).toBeVisible()
  await page.screenshot({ path: `${screenshotDirectory}/07-tree-resume-light.png`, fullPage: true })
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
  expect(diagnostics).toEqual([])
})

test('E資格のカリキュラムツリーを操作し、未登録試験を表示する', async ({ page, request }) => {
  assert.ok(server)
  await page.setViewportSize({ width: 390, height: 844 })
  const response = await request.get(`${server.baseUrl}/api/exams/e-test/curriculum`)
  expect(response.status()).toBe(200)
  const body = await response.json()
  expect(body.items).toHaveLength(74)
  expect(body.associations).toHaveLength(111)
  await page.goto(`${server.baseUrl}/exams/e-test`, { timeout: 60_000 })
  await expect(page.getByRole('heading', { name: 'E資格' })).toBeVisible()
  const rootBox = page.locator('.curriculum-root-box')
  await expect(rootBox).toBeVisible()
  const bounds = await rootBox.boundingBox()
  assert.ok(bounds)
  expect(bounds.y).toBeGreaterThanOrEqual(0)
  expect(bounds.y + bounds.height).toBeLessThan(844)
  for (const label of ['数学的基礎', '機械学習', '深層学習の基礎', '深層学習の応用', '開発・運用環境']) {
    await expect(page.getByText(label, { exact: true })).toBeVisible()
  }
  const scroll = page.locator('.curriculum-scroll').last()
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.screenshot({ path: `${screenshotDirectory}/curriculum-initial.png`, fullPage: false })
  await scroll.locator('button[aria-expanded="false"]').first().click()
  await expect(scroll.locator('button[aria-expanded="true"]')).toHaveCount(1)
  await expect.poll(() => scroll.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true)
  const connectorGeometry = await page
    .locator('.curriculum-tree-list:not(.curriculum-tree-root)')
    .evaluateAll((lists) =>
      lists.map((list) => {
        const children = [...list.children]
        const boxes = children.map((child) =>
          child.querySelector(':scope > .curriculum-branch > .curriculum-box')!.getBoundingClientRect(),
        )
        const parent = list.parentElement!.querySelector(':scope > .curriculum-box')!.getBoundingClientRect()
        const stem = getComputedStyle(list, '::before')
        return {
          siblingsShareTop: boxes.every((box) => Math.abs(box.top - boxes[0]!.top) <= 1),
          childrenBelowParent: boxes[0]!.top > parent.bottom,
          parentCentered: Math.abs((parent.left + parent.right - boxes[0]!.left - boxes.at(-1)!.right) / 2) <= 1,
          verticalStem: stem.content !== 'none' && stem.height === '24px',
          horizontalTrunk: children.length === 1 || getComputedStyle(children[0]!, '::before').content !== 'none',
          childStubs: children.every((child) => getComputedStyle(child, '::after').height === '24px'),
        }
      }),
    )
  expect(connectorGeometry.length).toBeGreaterThan(0)
  expect(
    connectorGeometry.every(
      ({ siblingsShareTop, childrenBelowParent, parentCentered, verticalStem, horizontalTrunk, childStubs }) =>
        siblingsShareTop && childrenBelowParent && parentCentered && verticalStem && horizontalTrunk && childStubs,
    ),
    JSON.stringify(connectorGeometry),
  ).toBe(true)
  await page.screenshot({ path: `${screenshotDirectory}/curriculum-field-open.png`, fullPage: false })
  await scroll.locator('button[aria-expanded="false"]').first().click()
  await expect(scroll.locator('button[aria-expanded="true"]')).toHaveCount(2)
  await page.screenshot({ path: `${screenshotDirectory}/curriculum-item-open.png`, fullPage: false })
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  const associatedNode = scroll.locator('button.curriculum-associated').first()
  const associatedLabel = await associatedNode.locator('span').first().textContent()
  await associatedNode.click()
  await expect(page.getByRole('region', { name: '選択項目の関連メモ' })).toContainText(associatedLabel ?? '')
  if ((await associatedNode.getAttribute('aria-expanded')) === 'true') {
    await associatedNode.click()
    await expect(associatedNode).toHaveAttribute('aria-expanded', 'false')
    await expect(page.getByRole('region', { name: '選択項目の関連メモ' })).toContainText(associatedLabel ?? '')
  }
  await scroll.evaluate((element) => {
    element.scrollLeft = element.scrollWidth
  })
  await expect.poll(() => scroll.evaluate((element) => element.scrollLeft > 0)).toBe(true)
  await page.screenshot({ path: `${screenshotDirectory}/curriculum-scrolled-right.png`, fullPage: false })
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.goto(`${server.baseUrl}/exams/az-900`, { timeout: 60_000 })
  await expect(page.getByRole('img', { name: 'カリキュラム未登録' })).toBeVisible()
  await expect(page.getByText('まだありません')).toHaveCount(0)
  await page.screenshot({ path: `${screenshotDirectory}/curriculum-skeleton.png`, fullPage: false })
  await page.getByRole('button', { name: '問題を解く' }).click()
  await expect(page).toHaveURL(/\/quiz/)
  await page.goto(`${server.baseUrl}/exams/az-900`, { timeout: 60_000 })
  await page.getByRole('button', { name: '編集する' }).click()
  await expect(page.getByRole('heading', { name: '資格を編集' })).toBeVisible()
})

test('adds and edits exams, persists acquisition, and validates atomic catalog writes', async ({ page, request }) => {
  assert.ok(server)
  const diagnostics: string[] = []
  captureDiagnostics(page, diagnostics)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto(server.baseUrl, { timeout: 60_000 })
  await expect(page.getByRole('heading', { name: '学習分野' })).toBeVisible()
  await page.screenshot({ path: `${screenshotDirectory}/home.png`, fullPage: true })
  await page.getByRole('button', { name: '資格を追加' }).click()
  await expect(page.getByRole('heading', { name: '資格を追加' })).toBeVisible()
  await expect(page.getByLabel('資格名')).toBeVisible()
  await expect(page.getByLabel('基礎')).toBeChecked()
  await page.getByLabel('資格名').fill('架空クラウド運用資格')
  await page.getByLabel('提供元').selectOption('azure')
  await page.getByLabel('コード（任意）').fill('FICT-007')
  await page.screenshot({ path: `${screenshotDirectory}/exam-edit.png`, fullPage: true })
  await page.getByRole('button', { name: '保存', exact: true }).click()
  await expect(page.getByRole('button', { name: 'FICT-007' })).toBeVisible()
  await page.getByRole('button', { name: 'FICT-007' }).click()
  await expect(page.getByRole('img', { name: '取得済み' })).toHaveCount(0)
  await page.getByRole('button', { name: '編集する' }).click()
  await expect(page.getByRole('heading', { name: '資格を編集' })).toBeVisible()
  await page.getByLabel('資格名').fill('架空クラウド運用資格 更新版')
  await page.getByLabel('取得済み').check()
  await page.getByRole('button', { name: '保存', exact: true }).click()
  await expect(page.getByRole('heading', { name: '架空クラウド運用資格 更新版' })).toBeVisible()
  await page.screenshot({ path: `${screenshotDirectory}/acquired.png`, fullPage: true })
  await page.reload()
  await expect(page.getByRole('heading', { name: '架空クラウド運用資格 更新版' })).toBeVisible()
  const acquiredCatalog = await request.get(`${server.baseUrl}/api/catalog`)
  const acquiredBody = await acquiredCatalog.json()
  expect(acquiredBody.exams.find((exam: { code: string | null }) => exam.code === 'FICT-007')).toMatchObject({
    acquired: true,
  })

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
  expect(diagnostics).toEqual([])
})

test('E資格の静的カリキュラム木と未登録スケルトンを表示する', async ({ page, request }) => {
  assert.ok(server)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto(`${server.baseUrl}/exams/e-test`, { timeout: 60_000 })
  await expect(page.getByRole('heading', { name: 'E資格', level: 1 })).toBeAttached()
  await expect(page.locator('h1')).toHaveCSS('position', 'absolute')
  const tree = page.locator('.curriculum-scroll')
  await expect(tree.getByText('数学的基礎', { exact: true })).toBeVisible()
  await expect(tree.getByText('機械学習', { exact: true })).toBeVisible()
  await expect(tree.getByText('深層学習の基礎', { exact: true })).toBeVisible()
  await expect(tree.getByText('深層学習の応用', { exact: true })).toBeVisible()
  await expect(tree.getByText('開発・運用環境', { exact: true })).toBeVisible()
  const curriculum = await (await page.request.get(`${server.baseUrl}/api/exams/e-test/curriculum`)).json()
  const leaf = curriculum.items.find((item: { itemType: string }) => item.itemType === '小項目')
  assert.ok(leaf)
  await expect(tree.getByText(leaf.fullStatement, { exact: true })).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.screenshot({ path: `${screenshotDirectory}/curriculum-initial.png`, fullPage: false })
  const field = tree.locator('button[aria-expanded="false"]').first()
  await field.click()
  await expect(tree.locator('button[aria-expanded="true"]')).toHaveCount(1)
  await page.screenshot({ path: `${screenshotDirectory}/curriculum-field-open.png`, fullPage: false })
  const secondField = tree
    .locator('.curriculum-tree-root > li > .curriculum-branch > .curriculum-tree-list > .curriculum-tree-node')
    .nth(1)
    .locator('button[aria-expanded="false"]')
  await secondField.click()
  await expect(tree.locator('button[aria-expanded="true"]')).toHaveCount(2)
  await tree.locator('button[aria-expanded="false"]').first().click()
  await expect(tree.locator('button[aria-expanded="true"]')).toHaveCount(3)
  await expect(tree.getByText(leaf.fullStatement, { exact: true })).toBeVisible()
  await expect.poll(() => tree.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true)
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.screenshot({ path: `${screenshotDirectory}/curriculum-item-open.png`, fullPage: false })
  await tree.locator('button.curriculum-associated').first().click()
  const card = page.getByRole('region', { name: '選択項目の関連メモ' })
  await expect(card).toContainText('origin')
  await expect(card).toContainText('type')
  await expect(card).toContainText('destination')
  const interpretation = card.getByRole('textbox', { name: '解釈' }).first()
  await interpretation.fill('自分の確認メモ')
  await card.getByRole('button', { name: '保存' }).first().click()
  await expect(card.getByRole('status')).toHaveText('保存しました')
  await card.getByRole('status').scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${screenshotDirectory}/curriculum-interpretation-saved.png`, fullPage: false })
  await page.reload()
  await tree.locator('button[aria-expanded="false"]').first().click()
  await tree.locator('button[aria-expanded="false"]').first().click()
  await tree.locator('button[aria-expanded="false"]').first().click()
  await expect(tree.locator('button.curriculum-associated').first()).toBeVisible()
  await tree.locator('button.curriculum-associated').first().click()
  await expect(
    page.getByRole('region', { name: '選択項目の関連メモ' }).getByRole('textbox', { name: '解釈' }).first(),
  ).toHaveValue('自分の確認メモ')
  const curriculumData = await (await request.get(`${server.baseUrl}/api/exams/e-test/curriculum`)).json()
  const editable = curriculumData.associations.find(
    (association: { interpretation: string }) => association.interpretation === '自分の確認メモ',
  )
  const hierarchy = curriculumData.associations.find(
    (association: { associationType: string }) => association.associationType === 'isChildOf',
  )
  assert.ok(editable)
  assert.ok(hierarchy)
  const apiPath = `${server.baseUrl}/api/exams/e-test/curriculum/associations/${encodeURIComponent(editable.identifier)}`
  expect((await request.put(apiPath, { data: { interpretation: '' } })).status()).toBe(200)
  expect((await request.put(apiPath, { data: { interpretation: 'a'.repeat(501) } })).status()).toBe(400)
  expect(
    (
      await request.put(
        `${server.baseUrl}/api/exams/az-900/curriculum/associations/${encodeURIComponent(editable.identifier)}`,
        { data: { interpretation: 'wrong' } },
      )
    ).status(),
  ).toBe(404)
  expect(
    (
      await request.put(
        `${server.baseUrl}/api/exams/e-test/curriculum/associations/${encodeURIComponent(hierarchy.identifier)}`,
        { data: { interpretation: 'blocked' } },
      )
    ).status(),
  ).toBe(400)
  await page.goto(`${server.baseUrl}/exams/az-900`)
  await expect(page.getByRole('img', { name: 'カリキュラム未登録' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Azure Fundamentals', level: 1 })).toBeAttached()
  await expect(page.getByRole('button', { name: '問題を解く' })).toBeVisible()
  await expect(page.getByRole('button', { name: '編集する' })).toBeVisible()
  await page.screenshot({ path: `${screenshotDirectory}/curriculum-skeleton.png`, fullPage: false })
})
