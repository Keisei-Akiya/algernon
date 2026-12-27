import { Hono } from 'hono'
import { expect, test } from 'vitest'

import type { PracticeBindings } from '#modules/practice/contract.ts'
import { registerGetQuestionRoute } from '#modules/practice/features/get-question/server/route.ts'

const app = new Hono<{ Bindings: PracticeBindings }>()
registerGetQuestionRoute(app)

test('returns a sanitized 503 when D1 is not configured', async () => {
  const response = await app.request('/api/questions/current', undefined, {})
  expect(response.status).toBe(503)
  expect(response.headers.get('content-type')).toContain('application/problem+json')
  expect(await response.json()).toEqual({
    type: 'about:blank',
    title: 'Service Unavailable',
    status: 503,
    detail: 'The question database is not configured.',
  })
})
