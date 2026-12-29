import { asc, eq, gt } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import { Hono } from 'hono'
import * as v from 'valibot'

import { choices, questions } from '#modules/practice/database/schema.ts'
import type { PracticeBindings } from '#modules/practice/contract.ts'
import { questionSchema } from '#modules/practice/features/get-question/contract.ts'

const problem = (status: number, title: string, detail: string): Response =>
  new Response(JSON.stringify({ type: 'about:blank', title, status, detail }), {
    status,
    headers: { 'content-type': 'application/problem+json' },
  })

export const registerGetQuestionRoute = (app: Hono<{ Bindings: PracticeBindings }>): void => {
  app.get('/api/questions/current', async (context) => {
    const database = context.env.DB
    if (!database) return problem(503, 'Service Unavailable', 'The question database is not configured.')
    const db = drizzle(database)
    const after = context.req.query('after')
    const next = after
      ? await db
          .select({ id: questions.id, prompt: questions.prompt })
          .from(questions)
          .where(gt(questions.id, after))
          .orderBy(asc(questions.id))
          .limit(1)
          .get()
      : undefined
    const question =
      next ??
      (await db
        .select({ id: questions.id, prompt: questions.prompt })
        .from(questions)
        .orderBy(asc(questions.id))
        .limit(1)
        .get())
    if (!question) return problem(404, 'Not Found', 'No question is available.')
    const options = await db
      .select({ id: choices.id, label: choices.label })
      .from(choices)
      .where(eq(choices.questionId, question.id))
      .orderBy(asc(choices.id))
      .all()
    return context.json(v.parse(questionSchema, { id: question.id, prompt: question.prompt, choices: options }))
  })
}
