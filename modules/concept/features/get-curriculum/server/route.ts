import { Hono } from 'hono'
import { getCurriculum } from '#modules/concept/features/get-curriculum/server/handler.ts'
import type { CurriculumBindings } from '#modules/concept/features/get-curriculum/contract.ts'

const problem = (status: number, title: string, detail: string): Response =>
  new Response(JSON.stringify({ type: 'about:blank', title, status, detail }), {
    status,
    headers: { 'content-type': 'application/problem+json' },
  })

export const registerGetCurriculumRoute = (app: Hono<{ Bindings: CurriculumBindings }>): void => {
  app.get('/api/exams/:examId/curriculum', async (context) => {
    const database = context.env.DB
    if (!database) return problem(503, 'Service Unavailable', 'The curriculum database is not configured.')
    const result = await getCurriculum(database, context.req.param('examId'))
    if (!result) return problem(404, 'Not Found', 'The requested exam does not exist.')
    return context.json(result)
  })
}
