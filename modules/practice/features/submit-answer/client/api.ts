import * as v from 'valibot'

import {
  answerRequestSchema,
  answerResponseSchema,
  type AnswerResponse,
} from '#modules/practice/features/submit-answer/contract.ts'

export const submitAnswer = async (questionId: string, choiceId: string): Promise<AnswerResponse> => {
  const request = v.parse(answerRequestSchema, { choiceId })
  const response = await fetch(`/api/questions/${encodeURIComponent(questionId)}/answer`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(request),
  })
  if (!response.ok) throw new Error('回答を確認できませんでした。もう一度お試しください。')
  const parsed = v.safeParse(answerResponseSchema, await response.json())
  if (!parsed.success) throw new Error('回答結果の形式を読み取れませんでした。')
  return parsed.output
}
