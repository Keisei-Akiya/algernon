import { Hono } from 'hono'

import {
  registerGetCatalogRoute,
  registerGetCurriculumRoute,
  registerAssociationInterpretationRoutes,
} from '#modules/concept/server.ts'
import { registerGetQuestionRoute } from '#modules/practice/features/get-question/server/route.ts'
import { registerSubmitAnswerRoute } from '#modules/practice/features/submit-answer/server/route.ts'
import { registerExamWriteRoutes } from '#modules/exam/server.ts'
import type { PracticeBindings } from '#modules/practice/contract.ts'

const apiPath = (path: string): boolean => path === '/api' || path.startsWith('/api/')
const problem = (status: number, title: string, detail: string): Response =>
  new Response(JSON.stringify({ type: 'about:blank', title, status, detail }), {
    status,
    headers: { 'content-type': 'application/problem+json' },
  })
const app = new Hono<{ Bindings: PracticeBindings }>()

app.onError(() => problem(500, 'Internal Server Error', 'An unexpected error occurred.'))
app.notFound((context) =>
  apiPath(context.req.path)
    ? problem(404, 'Not Found', 'The requested API resource was not found.')
    : context.text('404 Not Found', 404),
)
registerGetCatalogRoute(app)
registerGetCurriculumRoute(app)
registerGetQuestionRoute(app)
registerAssociationInterpretationRoutes(app)
registerSubmitAnswerRoute(app)
registerExamWriteRoutes(app)

export default { fetch: app.fetch }
