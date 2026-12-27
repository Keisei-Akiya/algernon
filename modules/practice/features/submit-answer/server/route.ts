import { and, eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import { Hono } from 'hono'

import { choices, questions } from '#modules/practice/database/schema.ts'
import type { PracticeBindings } from '#modules/practice/contract.ts'
import { answerRequestSchema, answerResponseSchema } from '#modules/practice/features/submit-answer/contract.ts'
import { scoreChoice } from '#modules/practice/features/submit-answer/server/rules.ts'
import * as v from 'valibot'

const problem = (status: number, title: string, detail: string): Response =>
  new Response(JSON.stringify({ type: 'about:blank', title, status, detail }), {
    status,
    headers: { 'content-type': 'application/problem+json' },
  })

export const registerSubmitAnswerRoute = (app: Hono<{ Bindings: PracticeBindings }>): void => {
  app.post('/api/questions/:questionId/answer', async (context) => {
    const payload: unknown = await context.req.json().catch(() => null)
    const parsed = v.safeParse(answerRequestSchema, payload)
    if (!parsed.success) return problem(400, 'Bad Request', 'choiceId must be a non-empty string.')
    const database = context.env.DB
    if (!database) return problem(503, 'Service Unavailable', 'The question database is not configured.')
    const db = drizzle(database)
    const question = await db
      .select({ id: questions.id, explanation: questions.explanation })
      .from(questions)
      .where(eq(questions.id, context.req.param('questionId')))
      .get()
    if (!question) return problem(422, 'Unprocessable Content', 'The choice does not belong to the requested question.')
    const choice = await db
      .select({ id: choices.id, questionId: choices.questionId, isCorrect: choices.isCorrect })
      .from(choices)
      .where(and(eq(choices.id, parsed.output.choiceId), eq(choices.questionId, question.id)))
      .get()
    const score = scoreChoice(question.id, choice)
    if (!score.accepted)
      return problem(422, 'Unprocessable Content', 'The choice does not belong to the requested question.')
    const correctChoice = await db
      .select({ id: choices.id })
      .from(choices)
      .where(and(eq(choices.questionId, question.id), eq(choices.isCorrect, true)))
      .get()
    if (!correctChoice) return problem(500, 'Internal Server Error', 'An unexpected error occurred.')
    return context.json(
      v.parse(answerResponseSchema, {
        correct: score.correct,
        explanation: question.explanation,
        correctChoiceId: correctChoice.id,
      }),
    )
  })
}
