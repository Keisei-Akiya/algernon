import { Hono } from 'hono'
import { getCatalog } from '#modules/concept/features/get-catalog/server/handler.ts'
import type { CatalogBindings } from '#modules/concept/features/get-catalog/contract.ts'

const problem = (status: number, title: string, detail: string): Response =>
  new Response(JSON.stringify({ type: 'about:blank', title, status, detail }), {
    status,
    headers: { 'content-type': 'application/problem+json' },
  })

export const registerGetCatalogRoute = (app: Hono<{ Bindings: CatalogBindings }>): void => {
  app.get('/api/catalog', async (context) => {
    const database = context.env.DB
    if (!database) return problem(503, 'Service Unavailable', 'The catalog database is not configured.')
    return context.json(await getCatalog(database, context.req.query('field')))
  })
}
