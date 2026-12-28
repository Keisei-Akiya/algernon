import { Hono } from 'hono'
import type { Context } from 'hono'
import * as v from 'valibot'
import { examWriteSchema } from '#modules/exam/features/edit-exam/contract.ts'
import { createExam, updateExam } from '#modules/exam/features/edit-exam/server/handler.ts'
import type { ExamBindings } from '#modules/exam/features/edit-exam/contract.ts'

const problem = (status: number, title: string, detail: string): Response =>
  new Response(JSON.stringify({ type: 'about:blank', title, status, detail }), {
    status,
    headers: { 'content-type': 'application/problem+json' },
  })

const write = async (context: Context<{ Bindings: ExamBindings }>, id?: string) => {
  if (!/^application\/json(?:\s*;|$)/i.test(context.req.header('content-type') ?? ''))
    return problem(415, 'Unsupported Media Type', 'Writes require application/json.')
  const payload: unknown = await context.req.json().catch(() => null)
  const parsed = v.safeParse(examWriteSchema, payload)
  if (!parsed.success) return problem(400, 'Bad Request', 'The exam payload is invalid.')
  const database = context.env.DB
  if (!database) return problem(503, 'Service Unavailable', 'The catalog database is not configured.')
  const result = id ? await updateExam(database, id, parsed.output) : await createExam(database, parsed.output)
  if (result.kind === 'not-found') return problem(404, 'Not Found', 'The exam was not found.')
  if (result.kind === 'invalid-provider') return problem(422, 'Unprocessable Content', 'The provider does not exist.')
  if (result.kind === 'invalid-fields') return problem(422, 'Unprocessable Content', 'One or more fields do not exist.')
  return context.json({ id: result.id }, id ? 200 : 201)
}

export const registerExamWriteRoutes = (app: Hono<{ Bindings: ExamBindings }>): void => {
  app.post('/api/exams', (context) => write(context))
  app.put('/api/exams/:examId', (context) => write(context, context.req.param('examId')))
}
