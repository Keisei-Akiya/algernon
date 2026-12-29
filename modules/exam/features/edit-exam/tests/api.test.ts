import { Hono } from 'hono'
import { expect, test } from 'vitest'
import { registerExamWriteRoutes } from '#modules/exam/features/edit-exam/server/route.ts'
import type { ExamBindings } from '#modules/exam/features/edit-exam/contract.ts'

const app = new Hono<{ Bindings: ExamBindings }>()
registerExamWriteRoutes(app)
const valid = { providerId: 'azure', name: '架空資格', code: 'ZX-001', fields: ['foundation'], acquired: false }

test('requires application/json on writes', async () => {
  const response = await app.request('/api/exams', { method: 'POST', body: JSON.stringify(valid) }, {})
  expect(response.status).toBe(415)
  expect(response.headers.get('content-type')).toContain('application/problem+json')
})

test('rejects invalid payloads and reports missing database', async () => {
  const invalid = await app.request(
    '/api/exams',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...valid, acquired: 'false' }),
    },
    {},
  )
  expect(invalid.status).toBe(400)
  expect(invalid.headers.get('content-type')).toContain('application/problem+json')
  const unavailable = await app.request(
    '/api/exams',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(valid),
    },
    {},
  )
  expect(unavailable.status).toBe(503)
})

test('requires an application/json payload when editing', async () => {
  const response = await app.request('/api/exams/missing', { method: 'PUT' }, {})
  expect(response.status).toBe(415)
})
