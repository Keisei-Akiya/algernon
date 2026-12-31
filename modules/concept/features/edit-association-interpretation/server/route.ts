import { Hono } from 'hono'
import type { Context } from 'hono'
import * as v from 'valibot'
import {
  associationInterpretationSchema,
  type AssociationInterpretationBindings,
} from '#modules/concept/features/edit-association-interpretation/contract.ts'
import { saveAssociationInterpretation } from '#modules/concept/features/edit-association-interpretation/server/handler.ts'

const problem = (status: number, title: string, detail: string): Response =>
  new Response(JSON.stringify({ type: 'about:blank', title, status, detail }), {
    status,
    headers: { 'content-type': 'application/problem+json' },
  })

const write = async (context: Context<{ Bindings: AssociationInterpretationBindings }>) => {
  if (!/^application\/json(?:\s*;|$)/i.test(context.req.header('content-type') ?? ''))
    return problem(415, 'Unsupported Media Type', 'Writes require application/json.')
  const payload: unknown = await context.req.json().catch(() => null)
  const parsed = v.safeParse(associationInterpretationSchema, payload)
  if (!parsed.success) return problem(400, 'Bad Request', 'The interpretation is invalid.')
  const database = context.env.DB
  if (!database) return problem(503, 'Service Unavailable', 'The curriculum database is not configured.')
  const result = await saveAssociationInterpretation(
    database,
    context.req.param('examId') ?? '',
    context.req.param('associationId') ?? '',
    parsed.output.interpretation,
  )
  if (result === 'not-found') return problem(404, 'Not Found', 'The association was not found for this exam.')
  if (result === 'not-editable') return problem(400, 'Bad Request', 'Hierarchy associations cannot be edited.')
  return context.json({ interpretation: parsed.output.interpretation })
}

export const registerAssociationInterpretationRoutes = (
  app: Hono<{ Bindings: AssociationInterpretationBindings }>,
): void => {
  app.put('/api/exams/:examId/curriculum/associations/:associationId', write)
}
