import { Hono } from 'hono'
import { expect, test } from 'vitest'
import type { CurriculumBindings } from '#modules/concept/features/get-curriculum/contract.ts'
import { registerGetCurriculumRoute } from '#modules/concept/features/get-curriculum/server/route.ts'

const app = new Hono<{ Bindings: CurriculumBindings }>()
registerGetCurriculumRoute(app)

test('returns a problem response when the curriculum database is unavailable', async () => {
  const response = await app.request('/api/exams/e-test/curriculum', undefined, {})
  expect(response.status).toBe(503)
  expect(response.headers.get('content-type')).toContain('application/problem+json')
  expect(await response.json()).toEqual({
    type: 'about:blank',
    title: 'Service Unavailable',
    status: 503,
    detail: 'The curriculum database is not configured.',
  })
})
