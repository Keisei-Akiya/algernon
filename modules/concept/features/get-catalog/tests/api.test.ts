import { Hono } from 'hono'
import { expect, test } from 'vitest'
import type { CatalogBindings } from '#modules/concept/features/get-catalog/contract.ts'
import { registerGetCatalogRoute } from '#modules/concept/features/get-catalog/server/route.ts'

const app = new Hono<{ Bindings: CatalogBindings }>()
registerGetCatalogRoute(app)

test('returns a problem response when the catalog database is unavailable', async () => {
  const response = await app.request('/api/catalog', undefined, {})
  expect(response.status).toBe(503)
  expect(response.headers.get('content-type')).toContain('application/problem+json')
  expect(await response.json()).toEqual({
    type: 'about:blank',
    title: 'Service Unavailable',
    status: 503,
    detail: 'The catalog database is not configured.',
  })
})
