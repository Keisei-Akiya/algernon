import { drizzle, type AnyD1Database } from 'drizzle-orm/d1'
import { eq } from 'drizzle-orm'
import { Hono } from 'hono'
import * as v from 'valibot'

import { choices, questions, scoreChoice } from '#modules/practice/server.ts'

type Bindings = { DB?: AnyD1Database }
const app = new Hono<{ Bindings: Bindings }>()
const answerSchema = v.object({ choiceId: v.pipe(v.string(), v.minLength(1)) })
const questionViewSchema = v.object({
  id: v.string(),
  prompt: v.string(),
  choices: v.array(v.object({ id: v.string(), label: v.string() })),
})
const resultSchema = v.object({ correct: v.boolean(), explanation: v.string() })

const isApiPath = (path: string): boolean => path === '/api' || path.startsWith('/api/')

const problem = (status: number, detail: string) => {
  const titles: Record<number, string> = {
    400: 'Bad Request',
    404: 'Not Found',
    422: 'Unprocessable Content',
    500: 'Internal Server Error',
    503: 'Service Unavailable',
  }
  return new Response(JSON.stringify({ type: 'about:blank', title: titles[status], status, detail }), {
    status,
    headers: { 'content-type': 'application/problem+json' },
  })
}

const escapeHtml = (text: string): string =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')

const html = (body: string): Response =>
  new Response(
    `<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>選択問題</title><main>${body}</main></html>`,
    {
      headers: { 'content-type': 'text/html; charset=utf-8' },
    },
  )

app.onError((_error, context) => {
  if (isApiPath(context.req.path)) {
    return problem(500, 'An unexpected error occurred.')
  }
  return html('<h1>エラーが発生しました</h1>')
})

app.notFound((context) =>
  isApiPath(context.req.path)
    ? problem(404, 'The requested API resource was not found.')
    : context.text('404 Not Found', 404),
)

app.get('/api/questions/current', async (context) => {
  const database = context.env.DB
  if (!database) return problem(503, 'The question database is not configured.')
  const db = drizzle(database)
  const question = await db
    .select({ id: questions.id, prompt: questions.prompt })
    .from(questions)
    .orderBy(questions.id)
    .limit(1)
    .get()
  if (!question) return problem(404, 'No question is available.')
  const options = await db
    .select({ id: choices.id, label: choices.label })
    .from(choices)
    .where(eq(choices.questionId, question.id))
    .orderBy(choices.id)
    .all()
  return context.json({ id: question.id, prompt: question.prompt, choices: options })
})

app.post('/api/questions/:questionId/answer', async (context) => {
  const payload: unknown = await context.req.json().catch(() => null)
  const parsed = v.safeParse(answerSchema, payload)
  if (!parsed.success) return problem(400, 'choiceId must be a non-empty string.')
  const database = context.env.DB
  if (!database) return problem(503, 'The question database is not configured.')
  const db = drizzle(database)
  const question = await db
    .select({ id: questions.id, explanation: questions.explanation })
    .from(questions)
    .where(eq(questions.id, context.req.param('questionId')))
    .get()
  if (!question) return problem(422, 'The choice does not belong to the requested question.')
  const choice = await db
    .select({ questionId: choices.questionId, isCorrect: choices.isCorrect })
    .from(choices)
    .where(eq(choices.id, parsed.output.choiceId))
    .get()
  const score = scoreChoice(question.id, choice)
  if (!score.accepted) return problem(422, 'The choice does not belong to the requested question.')
  return context.json({ correct: score.correct, explanation: question.explanation })
})

app.get('/', async (context) => {
  const response = await app.request('/api/questions/current', undefined, context.env)
  if (!response.ok) return html('<h1>問題を表示できません</h1>')
  const question = v.parse(questionViewSchema, await response.json())
  const options = question.choices
    .map(
      (choice) =>
        `<label><input type="radio" name="choiceId" value="${escapeHtml(choice.id)}" required> ${escapeHtml(choice.label)}</label>`,
    )
    .join('')
  return html(
    `<h1>問題</h1><p>${escapeHtml(question.prompt)}</p><form action="/answer" method="post"><input type="hidden" name="questionId" value="${escapeHtml(question.id)}">${options}<button type="submit">回答する</button></form>`,
  )
})

app.post('/answer', async (context) => {
  const form = await context.req.formData()
  const questionId = form.get('questionId')
  const choiceId = form.get('choiceId')
  if (typeof questionId !== 'string' || typeof choiceId !== 'string') return html('<h1>回答を選択してください</h1>')
  const response = await app.request(
    `/api/questions/${encodeURIComponent(questionId)}/answer`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ choiceId }),
    },
    context.env,
  )
  if (!response.ok) return html('<h1>回答を確認できません</h1>')
  const result = v.parse(resultSchema, await response.json())
  return html(`<h1>${result.correct ? '正解' : '不正解'}</h1><p>${escapeHtml(result.explanation)}</p>`)
})

export default { fetch: app.fetch }
